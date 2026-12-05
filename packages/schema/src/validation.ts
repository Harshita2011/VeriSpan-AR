import {
  ACCEPT_REASONS,
  ACTION_KINDS,
  CALIBRATION_MODES,
  CANDIDATE_PROVENANCES,
  COMMIT_OUTCOMES,
  COORDINATE_KINDS,
  EVIDENCE_LEVELS,
  FILTER_KINDS,
  NON_ACCEPT_REASONS,
  POLICY_KINDS,
  SCENE_PATCH_KINDS,
  SOURCE_IDENTITY_CATEGORIES,
  STUDY_PARTITIONS,
  TRACE_MODES,
  TRANSFORM_MODEL_KINDS,
  UNCERTAINTY_MODELS,
  WITNESS_STATUSES
} from "./taxonomy";
import type {
  CandidateSet,
  CommitResult,
  FrameRecord,
  HalfOpenRect,
  InputRequest,
  Matrix4Tuple,
  ObjectIdentity,
  PresentationCandidate,
  TimeWindowMs,
  TraceEvent,
  TraceManifest,
  TypedObjectIdentity,
  ViewportSpec,
  WitnessRecord
} from "./types";
import {
  NUMERICAL_POLICY_VERSION,
  isSupportedSchemaVersion
} from "./version";

export interface ValidationIssue {
  path: string;
  code: string;
  message: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T; issues: [] }
  | { ok: false; issues: ValidationIssue[] };

export class SchemaValidationError extends Error {
  public readonly issues: ValidationIssue[];

  public constructor(message: string, issues: ValidationIssue[]) {
    super(message);
    this.name = "SchemaValidationError";
    this.issues = issues;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonNegInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPosInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function inEnum<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function checkAllowedKeys(
  obj: Record<string, unknown>,
  allowedKeys: readonly string[],
  basePath: string,
  issues: ValidationIssue[]
): void {
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.includes(key)) {
      issues.push({
        path: basePath ? `${basePath}.${key}` : key,
        code: "UNKNOWN_FIELD",
        message: `Unexpected field '${key}'`
      });
    }
  }
}

function checkSchemaVersion(
  obj: Record<string, unknown>,
  basePath: string,
  issues: ValidationIssue[]
): void {
  const path = basePath ? `${basePath}.schemaVersion` : "schemaVersion";
  if (!isSupportedSchemaVersion(obj["schemaVersion"])) {
    issues.push({
      path,
      code: "UNSUPPORTED_VERSION",
      message: `Unsupported or missing schemaVersion: ${String(obj["schemaVersion"])}`
    });
  }
}

function validateViewport(
  raw: unknown,
  path: string,
  issues: ValidationIssue[]
): raw is ViewportSpec {
  if (!isPlainObject(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected viewport object" });
    return false;
  }
  const before = issues.length;
  checkAllowedKeys(raw, ["width", "height", "dpr"], path, issues);
  if (!isPosInt(raw["width"])) {
    issues.push({ path: `${path}.width`, code: "INVALID_NUMBER", message: "width must be a positive integer" });
  }
  if (!isPosInt(raw["height"])) {
    issues.push({ path: `${path}.height`, code: "INVALID_NUMBER", message: "height must be a positive integer" });
  }
  if (!isFiniteNumber(raw["dpr"]) || raw["dpr"] <= 0) {
    issues.push({ path: `${path}.dpr`, code: "INVALID_NUMBER", message: "dpr must be a finite positive number" });
  }
  return issues.length === before;
}

function validateHalfOpenRect(
  raw: unknown,
  path: string,
  requireNonEmpty: boolean,
  issues: ValidationIssue[]
): raw is HalfOpenRect {
  if (!isPlainObject(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected rectangle object" });
    return false;
  }
  const before = issues.length;
  checkAllowedKeys(raw, ["x0", "y0", "x1", "y1"], path, issues);
  const { x0, y0, x1, y1 } = raw;
  for (const [k, v] of [["x0", x0], ["y0", y0], ["x1", x1], ["y1", y1]] as const) {
    if (!isFiniteNumber(v)) {
      issues.push({ path: `${path}.${k}`, code: "INVALID_NUMBER", message: `${k} must be finite` });
    }
  }
  if (isFiniteNumber(x0) && isFiniteNumber(x1)) {
    if (requireNonEmpty ? x1 <= x0 : x1 < x0) {
      issues.push({ path, code: "INVALID_RECT", message: "Expected half-open x0 < x1" });
    }
  }
  if (isFiniteNumber(y0) && isFiniteNumber(y1)) {
    if (requireNonEmpty ? y1 <= y0 : y1 < y0) {
      issues.push({ path, code: "INVALID_RECT", message: "Expected half-open y0 < y1" });
    }
  }
  return issues.length === before;
}

function validateTimeWindow(
  raw: unknown,
  path: string,
  issues: ValidationIssue[]
): raw is TimeWindowMs {
  if (!isPlainObject(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected time window object" });
    return false;
  }
  const before = issues.length;
  checkAllowedKeys(raw, ["startMs", "endMs"], path, issues);
  const startMs = raw["startMs"];
  const endMs = raw["endMs"];
  if (!isFiniteNumber(startMs) || startMs < 0) {
    issues.push({ path: `${path}.startMs`, code: "INVALID_NUMBER", message: "startMs must be finite >= 0" });
  }
  if (!isFiniteNumber(endMs) || endMs < 0) {
    issues.push({ path: `${path}.endMs`, code: "INVALID_NUMBER", message: "endMs must be finite >= 0" });
  }
  if (isFiniteNumber(startMs) && isFiniteNumber(endMs) && endMs < startMs) {
    issues.push({ path, code: "INVALID_WINDOW", message: "endMs must be >= startMs" });
  }
  return issues.length === before;
}

function validateMatrix4(
  raw: unknown,
  path: string,
  issues: ValidationIssue[]
): raw is Matrix4Tuple {
  if (!Array.isArray(raw) || raw.length !== 16) {
    issues.push({ path, code: "INVALID_MATRIX", message: "Expected 16-element finite matrix" });
    return false;
  }
  const before = issues.length;
  for (let i = 0; i < raw.length; i += 1) {
    if (!isFiniteNumber(raw[i])) {
      issues.push({ path: `${path}[${i}]`, code: "INVALID_NUMBER", message: "Matrix entry must be finite" });
    }
  }
  return issues.length === before;
}

function validateObjectIdentity(
  raw: unknown,
  path: string,
  issues: ValidationIssue[]
): raw is ObjectIdentity {
  if (!isPlainObject(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected ObjectIdentity" });
    return false;
  }
  const before = issues.length;
  checkAllowedKeys(raw, ["id", "generation"], path, issues);
  if (!isNonEmptyString(raw["id"])) {
    issues.push({ path: `${path}.id`, code: "MISSING_ID", message: "id must be a non-empty string" });
  }
  if (!isNonNegInt(raw["generation"])) {
    issues.push({ path: `${path}.generation`, code: "INVALID_GENERATION", message: "generation must be a non-negative integer" });
  }
  return issues.length === before;
}

function validateTypedObjectIdentity(
  raw: unknown,
  path: string,
  issues: ValidationIssue[]
): raw is TypedObjectIdentity {
  if (!isPlainObject(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected TypedObjectIdentity" });
    return false;
  }
  const before = issues.length;
  checkAllowedKeys(raw, ["id", "generation", "category"], path, issues);
  if (!isNonEmptyString(raw["id"])) {
    issues.push({ path: `${path}.id`, code: "MISSING_ID", message: "id must be a non-empty string" });
  }
  if (!isNonNegInt(raw["generation"])) {
    issues.push({ path: `${path}.generation`, code: "INVALID_GENERATION", message: "generation must be a non-negative integer" });
  }
  if (!inEnum(raw["category"], SOURCE_IDENTITY_CATEGORIES)) {
    issues.push({ path: `${path}.category`, code: "INVALID_ENUM", message: `Invalid category: ${String(raw["category"])}` });
  }
  return issues.length === before;
}

function validateStringArrayNoDuplicates(
  raw: unknown,
  path: string,
  allowEmpty: boolean,
  issues: ValidationIssue[]
): raw is string[] {
  if (!Array.isArray(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected string array" });
    return false;
  }
  if (!allowEmpty && raw.length === 0) {
    issues.push({ path, code: "EMPTY_ARRAY", message: "Array must not be empty" });
    return false;
  }
  const seen = new Set<string>();
  const before = issues.length;
  for (let i = 0; i < raw.length; i += 1) {
    const val = raw[i];
    if (!isNonEmptyString(val)) {
      issues.push({ path: `${path}[${i}]`, code: "INVALID_STRING", message: "Expected non-empty string" });
      continue;
    }
    if (seen.has(val)) {
      issues.push({ path: `${path}[${i}]`, code: "DUPLICATE_ID", message: `Duplicate identifier '${val}'` });
    }
    seen.add(val);
  }
  return issues.length === before;
}

function collectFrameIssues(raw: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: basePath || "frame", code: "INVALID_TYPE", message: "Expected FrameRecord object" });
    return;
  }
  const p = (f: string) => (basePath ? `${basePath}.${f}` : f);
  checkAllowedKeys(
    raw,
    [
      "schemaVersion",
      "sessionId",
      "frameId",
      "sceneEpoch",
      "taskEpoch",
      "viewportEpoch",
      "poseEpoch",
      "monotonicSubmitMs",
      "viewport",
      "projection",
      "view",
      "sourceIdentityMapRef",
      "depthRef",
      "geometryRef",
      "complete",
      "trackingValid",
      "calibrationMode"
    ],
    basePath,
    issues
  );
  checkSchemaVersion(raw, basePath, issues);
  for (const field of ["sessionId", "frameId", "sourceIdentityMapRef", "depthRef", "geometryRef"] as const) {
    if (!isNonEmptyString(raw[field])) {
      issues.push({ path: p(field), code: "MISSING_FIELD", message: `${field} must be a non-empty string` });
    }
  }
  for (const field of ["sceneEpoch", "taskEpoch", "viewportEpoch", "poseEpoch"] as const) {
    if (!isNonNegInt(raw[field])) {
      issues.push({ path: p(field), code: "INVALID_EPOCH", message: `${field} must be a non-negative integer` });
    }
  }
  if (!isFiniteNumber(raw["monotonicSubmitMs"]) || raw["monotonicSubmitMs"] < 0) {
    issues.push({ path: p("monotonicSubmitMs"), code: "INVALID_NUMBER", message: "monotonicSubmitMs must be finite >= 0" });
  }
  validateViewport(raw["viewport"], p("viewport"), issues);
  validateMatrix4(raw["projection"], p("projection"), issues);
  validateMatrix4(raw["view"], p("view"), issues);
  if (typeof raw["complete"] !== "boolean") {
    issues.push({ path: p("complete"), code: "INVALID_TYPE", message: "complete must be a boolean" });
  }
  if (raw["trackingValid"] !== undefined && typeof raw["trackingValid"] !== "boolean") {
    issues.push({ path: p("trackingValid"), code: "INVALID_TYPE", message: "trackingValid must be a boolean" });
  }
  if (raw["calibrationMode"] !== undefined && !inEnum(raw["calibrationMode"], CALIBRATION_MODES)) {
    issues.push({ path: p("calibrationMode"), code: "INVALID_ENUM", message: `Invalid calibrationMode: ${String(raw["calibrationMode"])}` });
  }
}

function collectCandidateIssues(
  raw: unknown,
  path: string,
  seenCandidateIds: Set<string>,
  issues: ValidationIssue[]
): void {
  if (!isPlainObject(raw)) {
    issues.push({ path, code: "INVALID_TYPE", message: "Expected PresentationCandidate object" });
    return;
  }
  checkAllowedKeys(
    raw,
    [
      "candidateId",
      "sourceFrameIds",
      "transformModel",
      "filterSupport",
      "clippingRect",
      "viewport",
      "timingWindowMs",
      "layerOrder",
      "complete",
      "provenance"
    ],
    path,
    issues
  );
  const candidateId = raw["candidateId"];
  if (!isNonEmptyString(candidateId)) {
    issues.push({ path: `${path}.candidateId`, code: "MISSING_ID", message: "candidateId must be a non-empty string" });
  } else if (seenCandidateIds.has(candidateId)) {
    issues.push({ path: `${path}.candidateId`, code: "DUPLICATE_ID", message: `Duplicate candidateId '${candidateId}'` });
  } else {
    seenCandidateIds.add(candidateId);
  }

  validateStringArrayNoDuplicates(raw["sourceFrameIds"], `${path}.sourceFrameIds`, false, issues);

  const tm = raw["transformModel"];
  if (!isPlainObject(tm)) {
    issues.push({ path: `${path}.transformModel`, code: "INVALID_TYPE", message: "Expected transformModel object" });
  } else {
    checkAllowedKeys(tm, ["kind", "dx", "dy"], `${path}.transformModel`, issues);
    if (!inEnum(tm["kind"], TRANSFORM_MODEL_KINDS)) {
      issues.push({ path: `${path}.transformModel.kind`, code: "INVALID_ENUM", message: `Invalid transformModel.kind: ${String(tm["kind"])}` });
    }
    if (!isFiniteNumber(tm["dx"])) {
      issues.push({ path: `${path}.transformModel.dx`, code: "INVALID_NUMBER", message: "dx must be finite" });
    }
    if (!isFiniteNumber(tm["dy"])) {
      issues.push({ path: `${path}.transformModel.dy`, code: "INVALID_NUMBER", message: "dy must be finite" });
    }
  }

  const fs = raw["filterSupport"];
  if (!isPlainObject(fs)) {
    issues.push({ path: `${path}.filterSupport`, code: "INVALID_TYPE", message: "Expected filterSupport object" });
  } else {
    checkAllowedKeys(fs, ["kind", "radiusPx"], `${path}.filterSupport`, issues);
    if (!inEnum(fs["kind"], FILTER_KINDS)) {
      issues.push({ path: `${path}.filterSupport.kind`, code: "INVALID_ENUM", message: `Invalid filterSupport.kind: ${String(fs["kind"])}` });
    }
    if (!isFiniteNumber(fs["radiusPx"]) || fs["radiusPx"] < 0) {
      issues.push({ path: `${path}.filterSupport.radiusPx`, code: "INVALID_NUMBER", message: "radiusPx must be finite >= 0" });
    }
  }

  validateHalfOpenRect(raw["clippingRect"], `${path}.clippingRect`, false, issues);
  validateViewport(raw["viewport"], `${path}.viewport`, issues);
  validateTimeWindow(raw["timingWindowMs"], `${path}.timingWindowMs`, issues);
  validateStringArrayNoDuplicates(raw["layerOrder"], `${path}.layerOrder`, true, issues);

  if (typeof raw["complete"] !== "boolean") {
    issues.push({ path: `${path}.complete`, code: "INVALID_TYPE", message: "complete must be a boolean" });
  }
  if (!inEnum(raw["provenance"], CANDIDATE_PROVENANCES)) {
    issues.push({ path: `${path}.provenance`, code: "INVALID_ENUM", message: `Invalid provenance: ${String(raw["provenance"])}` });
  }
}

function collectCandidateSetIssues(raw: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: basePath || "candidateSet", code: "INVALID_TYPE", message: "Expected CandidateSet object" });
    return;
  }
  const p = (f: string) => (basePath ? `${basePath}.${f}` : f);
  checkAllowedKeys(
    raw,
    [
      "schemaVersion",
      "signature",
      "sceneEpoch",
      "taskEpoch",
      "viewportEpoch",
      "poseEpoch",
      "complete",
      "uncertaintyModel",
      "candidates"
    ],
    basePath,
    issues
  );
  checkSchemaVersion(raw, basePath, issues);
  if (!isNonEmptyString(raw["signature"])) {
    issues.push({ path: p("signature"), code: "MISSING_SIGNATURE", message: "CandidateSet signature must be non-empty" });
  }
  for (const field of ["sceneEpoch", "taskEpoch", "viewportEpoch", "poseEpoch"] as const) {
    if (!isNonNegInt(raw[field])) {
      issues.push({ path: p(field), code: "INVALID_EPOCH", message: `${field} must be a non-negative integer` });
    }
  }
  if (typeof raw["complete"] !== "boolean") {
    issues.push({ path: p("complete"), code: "INVALID_TYPE", message: "complete must be a boolean" });
  }
  if (!inEnum(raw["uncertaintyModel"], UNCERTAINTY_MODELS)) {
    issues.push({ path: p("uncertaintyModel"), code: "INVALID_ENUM", message: `Invalid uncertaintyModel: ${String(raw["uncertaintyModel"])}` });
  }
  if (!Array.isArray(raw["candidates"])) {
    issues.push({ path: p("candidates"), code: "INVALID_TYPE", message: "candidates must be an array" });
  } else {
    const seen = new Set<string>();
    for (let i = 0; i < raw["candidates"].length; i += 1) {
      collectCandidateIssues(raw["candidates"][i], `${p("candidates")}[${i}]`, seen, issues);
    }
  }
}

function collectInputRequestIssues(raw: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: basePath || "inputRequest", code: "INVALID_TYPE", message: "Expected InputRequest object" });
    return;
  }
  const p = (f: string) => (basePath ? `${basePath}.${f}` : f);
  checkAllowedKeys(
    raw,
    [
      "schemaVersion",
      "requestId",
      "linkedRequestId",
      "candidateSignature",
      "frameId",
      "coordinate",
      "action",
      "policy",
      "requestedIdentity",
      "sceneEpoch",
      "taskEpoch",
      "viewportEpoch",
      "poseEpoch",
      "monotonicEventMs"
    ],
    basePath,
    issues
  );
  checkSchemaVersion(raw, basePath, issues);
  if (!isNonEmptyString(raw["requestId"])) {
    issues.push({ path: p("requestId"), code: "MISSING_ID", message: "requestId must be non-empty" });
  }
  if (raw["linkedRequestId"] !== undefined && !isNonEmptyString(raw["linkedRequestId"])) {
    issues.push({ path: p("linkedRequestId"), code: "INVALID_STRING", message: "linkedRequestId must be non-empty when present" });
  }
  if (!isNonEmptyString(raw["candidateSignature"])) {
    issues.push({ path: p("candidateSignature"), code: "MISSING_SIGNATURE", message: "candidateSignature must be non-empty" });
  }
  if (raw["frameId"] !== undefined && !isNonEmptyString(raw["frameId"])) {
    issues.push({ path: p("frameId"), code: "INVALID_STRING", message: "frameId must be non-empty when present" });
  }

  const coord = raw["coordinate"];
  if (!isPlainObject(coord)) {
    issues.push({ path: p("coordinate"), code: "INVALID_TYPE", message: "Expected coordinate object" });
  } else {
    checkAllowedKeys(coord, ["kind", "x", "y"], p("coordinate"), issues);
    if (!inEnum(coord["kind"], COORDINATE_KINDS)) {
      issues.push({ path: p("coordinate.kind"), code: "INVALID_ENUM", message: `Invalid coordinate.kind: ${String(coord["kind"])}` });
    }
    if (!isFiniteNumber(coord["x"])) {
      issues.push({ path: p("coordinate.x"), code: "INVALID_NUMBER", message: "coordinate.x must be finite" });
    }
    if (!isFiniteNumber(coord["y"])) {
      issues.push({ path: p("coordinate.y"), code: "INVALID_NUMBER", message: "coordinate.y must be finite" });
    }
  }

  if (!inEnum(raw["action"], ACTION_KINDS)) {
    issues.push({ path: p("action"), code: "INVALID_ENUM", message: `Invalid action: ${String(raw["action"])}` });
  }
  if (!inEnum(raw["policy"], POLICY_KINDS)) {
    issues.push({ path: p("policy"), code: "INVALID_ENUM", message: `Invalid policy: ${String(raw["policy"])}` });
  }
  if (raw["requestedIdentity"] !== undefined) {
    validateObjectIdentity(raw["requestedIdentity"], p("requestedIdentity"), issues);
  }
  for (const field of ["sceneEpoch", "taskEpoch", "viewportEpoch", "poseEpoch"] as const) {
    if (!isNonNegInt(raw[field])) {
      issues.push({ path: p(field), code: "INVALID_EPOCH", message: `${field} must be a non-negative integer` });
    }
  }
  if (!isFiniteNumber(raw["monotonicEventMs"]) || raw["monotonicEventMs"] < 0) {
    issues.push({ path: p("monotonicEventMs"), code: "INVALID_NUMBER", message: "monotonicEventMs must be finite >= 0" });
  }
}

function collectWitnessIssues(raw: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: basePath || "witness", code: "INVALID_TYPE", message: "Expected WitnessRecord object" });
    return;
  }
  const p = (f: string) => (basePath ? `${basePath}.${f}` : f);
  checkAllowedKeys(
    raw,
    [
      "schemaVersion",
      "witnessId",
      "tile",
      "status",
      "identity",
      "candidateSignature",
      "evidenceSignature",
      "validityWindowMs",
      "dependencyKeys",
      "numericalPolicy",
      "reason"
    ],
    basePath,
    issues
  );
  checkSchemaVersion(raw, basePath, issues);
  if (!isNonEmptyString(raw["witnessId"])) {
    issues.push({ path: p("witnessId"), code: "MISSING_ID", message: "witnessId must be non-empty" });
  }
  validateHalfOpenRect(raw["tile"], p("tile"), true, issues);
  if (!inEnum(raw["status"], WITNESS_STATUSES)) {
    issues.push({ path: p("status"), code: "INVALID_ENUM", message: `Invalid witness status: ${String(raw["status"])}` });
  }
  if (!isNonEmptyString(raw["candidateSignature"])) {
    issues.push({ path: p("candidateSignature"), code: "MISSING_SIGNATURE", message: "candidateSignature must be non-empty" });
  }
  if (!isNonEmptyString(raw["evidenceSignature"])) {
    issues.push({ path: p("evidenceSignature"), code: "MISSING_SIGNATURE", message: "evidenceSignature must be non-empty" });
  }
  validateTimeWindow(raw["validityWindowMs"], p("validityWindowMs"), issues);
  validateStringArrayNoDuplicates(raw["dependencyKeys"], p("dependencyKeys"), true, issues);

  if (raw["numericalPolicy"] !== NUMERICAL_POLICY_VERSION) {
    issues.push({
      path: p("numericalPolicy"),
      code: "INVALID_ENUM",
      message: `Invalid numericalPolicy: ${String(raw["numericalPolicy"])}`
    });
  }
  if (raw["reason"] !== undefined && !inEnum(raw["reason"], NON_ACCEPT_REASONS)) {
    issues.push({ path: p("reason"), code: "INVALID_ENUM", message: `Invalid witness reason: ${String(raw["reason"])}` });
  }
  if (raw["identity"] !== undefined) {
    validateTypedObjectIdentity(raw["identity"], p("identity"), issues);
  }

  // Enforce separation between CERTIFIED, AMBIGUOUS, UNKNOWN, and INVALIDATED.
  if (raw["status"] === "CERTIFIED") {
    if (!isPlainObject(raw["identity"])) {
      issues.push({ path: p("identity"), code: "MISSING_IDENTITY", message: "CERTIFIED witness requires a SELECTABLE identity" });
    } else if (raw["identity"]["category"] !== "SELECTABLE") {
      issues.push({ path: p("identity.category"), code: "INVALID_WITNESS_CATEGORY", message: "CERTIFIED witness identity must have category SELECTABLE" });
    }
    if (raw["reason"] !== undefined) {
      issues.push({ path: p("reason"), code: "INVALID_WITNESS_REASON", message: "CERTIFIED witness must not carry a failure reason" });
    }
  } else if (raw["status"] === "UNKNOWN" && raw["identity"] !== undefined) {
    issues.push({ path: p("identity"), code: "INVALID_WITNESS_IDENTITY", message: "UNKNOWN witness must not claim a certified identity" });
  }
}

function collectCommitResultIssues(raw: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: basePath || "commitResult", code: "INVALID_TYPE", message: "Expected CommitResult object" });
    return;
  }
  const p = (f: string) => (basePath ? `${basePath}.${f}` : f);
  checkAllowedKeys(
    raw,
    [
      "schemaVersion",
      "requestId",
      "outcome",
      "reason",
      "effectCount",
      "idempotentReplay",
      "originalOutcome",
      "appliedIdentity",
      "candidateSignature",
      "decisionMs",
      "recordedAtMs"
    ],
    basePath,
    issues
  );
  checkSchemaVersion(raw, basePath, issues);
  if (!isNonEmptyString(raw["requestId"])) {
    issues.push({ path: p("requestId"), code: "MISSING_ID", message: "requestId must be non-empty" });
  }
  if (!inEnum(raw["outcome"], COMMIT_OUTCOMES)) {
    issues.push({ path: p("outcome"), code: "INVALID_ENUM", message: `Invalid commit outcome: ${String(raw["outcome"])}` });
  }
  if (!inEnum(raw["originalOutcome"], COMMIT_OUTCOMES)) {
    issues.push({ path: p("originalOutcome"), code: "INVALID_ENUM", message: `Invalid originalOutcome: ${String(raw["originalOutcome"])}` });
  }
  if (typeof raw["idempotentReplay"] !== "boolean") {
    issues.push({ path: p("idempotentReplay"), code: "INVALID_TYPE", message: "idempotentReplay must be a boolean" });
  }
  if (!isNonNegInt(raw["effectCount"]) || raw["effectCount"] > 1) {
    issues.push({ path: p("effectCount"), code: "INVALID_EFFECT_COUNT", message: "effectCount must be 0 or 1" });
  }
  if (!isNonEmptyString(raw["candidateSignature"])) {
    issues.push({ path: p("candidateSignature"), code: "MISSING_SIGNATURE", message: "candidateSignature must be non-empty" });
  }
  if (raw["decisionMs"] !== null && (!isFiniteNumber(raw["decisionMs"]) || raw["decisionMs"] < 0)) {
    issues.push({ path: p("decisionMs"), code: "INVALID_NUMBER", message: "decisionMs must be finite >= 0 or null" });
  }
  if (!isFiniteNumber(raw["recordedAtMs"]) || raw["recordedAtMs"] < 0) {
    issues.push({ path: p("recordedAtMs"), code: "INVALID_NUMBER", message: "recordedAtMs must be finite >= 0" });
  }
  if (raw["appliedIdentity"] !== undefined) {
    validateObjectIdentity(raw["appliedIdentity"], p("appliedIdentity"), issues);
  }

  const outcome = raw["outcome"];
  const reason = raw["reason"];
  const isAcceptReason = inEnum(reason, ACCEPT_REASONS);
  const isNonAcceptReason = inEnum(reason, NON_ACCEPT_REASONS);
  if (!isAcceptReason && !isNonAcceptReason) {
    issues.push({ path: p("reason"), code: "INVALID_ENUM", message: `Invalid reason code: ${String(reason)}` });
  } else if (outcome === "ACCEPT") {
    if (raw["idempotentReplay"] === false && !isAcceptReason) {
      issues.push({ path: p("reason"), code: "OUTCOME_REASON_MISMATCH", message: "Fresh ACCEPT must use an AcceptReasonCode" });
    }
    if (raw["idempotentReplay"] === false && raw["effectCount"] !== 1) {
      issues.push({ path: p("effectCount"), code: "INVALID_EFFECT_COUNT", message: "Fresh ACCEPT must have effectCount = 1" });
    }
    if (raw["idempotentReplay"] === true && raw["effectCount"] !== 0) {
      issues.push({ path: p("effectCount"), code: "INVALID_EFFECT_COUNT", message: "Idempotent replay must have effectCount = 0" });
    }
    if (raw["appliedIdentity"] === undefined) {
      issues.push({ path: p("appliedIdentity"), code: "MISSING_IDENTITY", message: "ACCEPT requires appliedIdentity" });
    }
  } else if (outcome === "DEFER" || outcome === "REJECT") {
    if (!isNonAcceptReason) {
      issues.push({ path: p("reason"), code: "OUTCOME_REASON_MISMATCH", message: `${outcome} must use a NonAcceptReasonCode` });
    }
    if (raw["effectCount"] !== 0) {
      issues.push({ path: p("effectCount"), code: "INVALID_EFFECT_COUNT", message: `${outcome} must have effectCount = 0` });
    }
    if (raw["appliedIdentity"] !== undefined) {
      issues.push({ path: p("appliedIdentity"), code: "INVALID_IDENTITY", message: `${outcome} must not carry appliedIdentity` });
    }
  }
}

function collectTraceManifestIssues(raw: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: basePath || "manifest", code: "INVALID_TYPE", message: "Expected TraceManifest object" });
    return;
  }
  const p = (f: string) => (basePath ? `${basePath}.${f}` : f);
  checkAllowedKeys(
    raw,
    [
      "schemaVersion",
      "sessionId",
      "mode",
      "evidenceLevel",
      "exploratoryOrHeldout",
      "createdAtIso",
      "gitRevision",
      "configHash",
      "rawImageryIncluded",
      "eventCount",
      "objects"
    ],
    basePath,
    issues
  );
  checkSchemaVersion(raw, basePath, issues);
  if (!isNonEmptyString(raw["sessionId"])) {
    issues.push({ path: p("sessionId"), code: "MISSING_ID", message: "sessionId must be non-empty" });
  }
  if (!inEnum(raw["mode"], TRACE_MODES)) {
    issues.push({ path: p("mode"), code: "INVALID_ENUM", message: `Invalid mode: ${String(raw["mode"])}` });
  }
  if (!inEnum(raw["evidenceLevel"], EVIDENCE_LEVELS)) {
    issues.push({ path: p("evidenceLevel"), code: "INVALID_ENUM", message: `Invalid evidenceLevel: ${String(raw["evidenceLevel"])}` });
  }
  if (!inEnum(raw["exploratoryOrHeldout"], STUDY_PARTITIONS)) {
    issues.push({ path: p("exploratoryOrHeldout"), code: "INVALID_ENUM", message: `Invalid exploratoryOrHeldout: ${String(raw["exploratoryOrHeldout"])}` });
  }
  if (!isNonEmptyString(raw["createdAtIso"]) || Number.isNaN(Date.parse(raw["createdAtIso"]))) {
    issues.push({ path: p("createdAtIso"), code: "INVALID_TIMESTAMP", message: "createdAtIso must be a valid ISO-8601 string" });
  }
  if (raw["gitRevision"] !== undefined && !isNonEmptyString(raw["gitRevision"])) {
    issues.push({ path: p("gitRevision"), code: "INVALID_STRING", message: "gitRevision must be non-empty when present" });
  }
  if (raw["configHash"] !== undefined && !isNonEmptyString(raw["configHash"])) {
    issues.push({ path: p("configHash"), code: "INVALID_STRING", message: "configHash must be non-empty when present" });
  }
  if (typeof raw["rawImageryIncluded"] !== "boolean") {
    issues.push({ path: p("rawImageryIncluded"), code: "INVALID_TYPE", message: "rawImageryIncluded must be a boolean" });
  }
  if (!isNonNegInt(raw["eventCount"])) {
    issues.push({ path: p("eventCount"), code: "INVALID_NUMBER", message: "eventCount must be a non-negative integer" });
  }
  if (raw["objects"] !== undefined) {
    if (!Array.isArray(raw["objects"])) {
      issues.push({ path: p("objects"), code: "INVALID_TYPE", message: "objects must be an array" });
    } else {
      const seenKeys = new Set<string>();
      for (let i = 0; i < raw["objects"].length; i += 1) {
        const entry = raw["objects"][i];
        const ep = `${p("objects")}[${i}]`;
        if (!isPlainObject(entry)) {
          issues.push({ path: ep, code: "INVALID_TYPE", message: "Expected ManifestObjectEntry object" });
          continue;
        }
        checkAllowedKeys(entry, ["id", "generation", "eligible", "category"], ep, issues);
        if (!isNonEmptyString(entry["id"])) {
          issues.push({ path: `${ep}.id`, code: "MISSING_ID", message: "id must be non-empty" });
        }
        if (!isNonNegInt(entry["generation"])) {
          issues.push({ path: `${ep}.generation`, code: "INVALID_GENERATION", message: "generation must be non-negative integer" });
        }
        if (typeof entry["eligible"] !== "boolean") {
          issues.push({ path: `${ep}.eligible`, code: "INVALID_TYPE", message: "eligible must be boolean" });
        }
        if (!inEnum(entry["category"], SOURCE_IDENTITY_CATEGORIES)) {
          issues.push({ path: `${ep}.category`, code: "INVALID_ENUM", message: `Invalid category: ${String(entry["category"])}` });
        }
        if (isNonEmptyString(entry["id"]) && isNonNegInt(entry["generation"])) {
          const key = `${entry["id"]}#${entry["generation"]}`;
          if (seenKeys.has(key)) {
            issues.push({ path: ep, code: "DUPLICATE_ID", message: `Duplicate object identity '${key}'` });
          }
          seenKeys.add(key);
        }
      }
    }
  }
}

function collectTraceEventIssues(raw: unknown, issues: ValidationIssue[]): void {
  if (!isPlainObject(raw)) {
    issues.push({ path: "event", code: "INVALID_TYPE", message: "Expected TraceEvent object" });
    return;
  }
  checkAllowedKeys(raw, ["schemaVersion", "eventId", "monotonicMs", "type", "payload"], "", issues);
  checkSchemaVersion(raw, "", issues);
  if (!isNonEmptyString(raw["eventId"])) {
    issues.push({ path: "eventId", code: "MISSING_ID", message: "eventId must be non-empty" });
  }
  if (!isFiniteNumber(raw["monotonicMs"]) || raw["monotonicMs"] < 0) {
    issues.push({ path: "monotonicMs", code: "INVALID_NUMBER", message: "monotonicMs must be finite >= 0" });
  }

  const eventType = raw["type"];
  const payload = raw["payload"];

  switch (eventType) {
    case "frame_submit":
      collectFrameIssues(payload, "payload", issues);
      break;
    case "candidate_set":
      collectCandidateSetIssues(payload, "payload", issues);
      break;
    case "input_request":
      collectInputRequestIssues(payload, "payload", issues);
      break;
    case "witness_update":
      collectWitnessIssues(payload, "payload", issues);
      break;
    case "commit_result":
      collectCommitResultIssues(payload, "payload", issues);
      break;
    case "scene_patch":
      if (!isPlainObject(payload)) {
        issues.push({ path: "payload", code: "INVALID_TYPE", message: "Expected ScenePatchPayload" });
      } else {
        checkAllowedKeys(payload, ["sceneEpoch", "kind", "objectIds", "monotonicMs"], "payload", issues);
        if (!isNonNegInt(payload["sceneEpoch"])) {
          issues.push({ path: "payload.sceneEpoch", code: "INVALID_EPOCH", message: "sceneEpoch must be non-negative integer" });
        }
        if (!inEnum(payload["kind"], SCENE_PATCH_KINDS)) {
          issues.push({ path: "payload.kind", code: "INVALID_ENUM", message: `Invalid scene_patch kind: ${String(payload["kind"])}` });
        }
        validateStringArrayNoDuplicates(payload["objectIds"], "payload.objectIds", false, issues);
        if (!isFiniteNumber(payload["monotonicMs"]) || payload["monotonicMs"] < 0) {
          issues.push({ path: "payload.monotonicMs", code: "INVALID_NUMBER", message: "monotonicMs must be finite >= 0" });
        }
      }
      break;
    case "tracking_state":
      if (!isPlainObject(payload)) {
        issues.push({ path: "payload", code: "INVALID_TYPE", message: "Expected TrackingStatePayload" });
      } else {
        checkAllowedKeys(payload, ["poseEpoch", "trackingValid", "monotonicMs", "reason"], "payload", issues);
        if (!isNonNegInt(payload["poseEpoch"])) {
          issues.push({ path: "payload.poseEpoch", code: "INVALID_EPOCH", message: "poseEpoch must be non-negative integer" });
        }
        if (typeof payload["trackingValid"] !== "boolean") {
          issues.push({ path: "payload.trackingValid", code: "INVALID_TYPE", message: "trackingValid must be boolean" });
        }
        if (!isFiniteNumber(payload["monotonicMs"]) || payload["monotonicMs"] < 0) {
          issues.push({ path: "payload.monotonicMs", code: "INVALID_NUMBER", message: "monotonicMs must be finite >= 0" });
        }
        if (payload["reason"] !== undefined && !inEnum(payload["reason"], NON_ACCEPT_REASONS)) {
          issues.push({ path: "payload.reason", code: "INVALID_ENUM", message: `Invalid tracking reason: ${String(payload["reason"])}` });
        }
      }
      break;
    case "viewport_resize":
      if (!isPlainObject(payload)) {
        issues.push({ path: "payload", code: "INVALID_TYPE", message: "Expected ViewportResizePayload" });
      } else {
        checkAllowedKeys(payload, ["viewportEpoch", "viewport", "monotonicMs"], "payload", issues);
        if (!isNonNegInt(payload["viewportEpoch"])) {
          issues.push({ path: "payload.viewportEpoch", code: "INVALID_EPOCH", message: "viewportEpoch must be non-negative integer" });
        }
        validateViewport(payload["viewport"], "payload.viewport", issues);
        if (!isFiniteNumber(payload["monotonicMs"]) || payload["monotonicMs"] < 0) {
          issues.push({ path: "payload.monotonicMs", code: "INVALID_NUMBER", message: "monotonicMs must be finite >= 0" });
        }
      }
      break;
    case "worker_result":
      if (!isPlainObject(payload)) {
        issues.push({ path: "payload", code: "INVALID_TYPE", message: "Expected WorkerResultPayload" });
      } else {
        checkAllowedKeys(payload, ["workerJobId", "inputSignature", "status", "monotonicMs", "reason"], "payload", issues);
        if (!isNonEmptyString(payload["workerJobId"])) {
          issues.push({ path: "payload.workerJobId", code: "MISSING_ID", message: "workerJobId must be non-empty" });
        }
        if (!isNonEmptyString(payload["inputSignature"])) {
          issues.push({ path: "payload.inputSignature", code: "MISSING_SIGNATURE", message: "inputSignature must be non-empty" });
        }
        if (!inEnum(payload["status"], ["COMPLETED", "DISCARDED_STALE", "FAILED"])) {
          issues.push({ path: "payload.status", code: "INVALID_ENUM", message: `Invalid worker status: ${String(payload["status"])}` });
        }
        if (!isFiniteNumber(payload["monotonicMs"]) || payload["monotonicMs"] < 0) {
          issues.push({ path: "payload.monotonicMs", code: "INVALID_NUMBER", message: "monotonicMs must be finite >= 0" });
        }
        if (payload["reason"] !== undefined && !inEnum(payload["reason"], NON_ACCEPT_REASONS)) {
          issues.push({ path: "payload.reason", code: "INVALID_ENUM", message: `Invalid worker reason: ${String(payload["reason"])}` });
        }
      }
      break;
    case "oracle_label":
      if (!isPlainObject(payload)) {
        issues.push({ path: "payload", code: "INVALID_TYPE", message: "Expected OracleLabelPayload" });
      } else {
        checkAllowedKeys(
          payload,
          [
            "requestId",
            "realizedIdentity",
            "realizedEligible",
            "candidateAgreementIdentity",
            "candidateAgreementEligible",
            "endpointValid",
            "intervalValid"
          ],
          "payload",
          issues
        );
        if (!isNonEmptyString(payload["requestId"])) {
          issues.push({ path: "payload.requestId", code: "MISSING_ID", message: "requestId must be non-empty" });
        }
        if (payload["realizedIdentity"] !== undefined) {
          validateTypedObjectIdentity(payload["realizedIdentity"], "payload.realizedIdentity", issues);
        }
        if (typeof payload["realizedEligible"] !== "boolean") {
          issues.push({ path: "payload.realizedEligible", code: "INVALID_TYPE", message: "realizedEligible must be boolean" });
        }
        if (payload["candidateAgreementIdentity"] !== undefined) {
          validateTypedObjectIdentity(payload["candidateAgreementIdentity"], "payload.candidateAgreementIdentity", issues);
        }
        if (typeof payload["candidateAgreementEligible"] !== "boolean") {
          issues.push({ path: "payload.candidateAgreementEligible", code: "INVALID_TYPE", message: "candidateAgreementEligible must be boolean" });
        }
        if (payload["endpointValid"] !== undefined && typeof payload["endpointValid"] !== "boolean") {
          issues.push({ path: "payload.endpointValid", code: "INVALID_TYPE", message: "endpointValid must be boolean" });
        }
        if (payload["intervalValid"] !== undefined && typeof payload["intervalValid"] !== "boolean") {
          issues.push({ path: "payload.intervalValid", code: "INVALID_TYPE", message: "intervalValid must be boolean" });
        }
      }
      break;
    default:
      issues.push({ path: "type", code: "INVALID_ENUM", message: `Invalid TraceEvent type: ${String(eventType)}` });
  }
}

function finalize<T>(raw: unknown, issues: ValidationIssue[]): ValidationResult<T> {
  return issues.length === 0
    ? { ok: true, value: raw as T, issues: [] }
    : { ok: false, issues };
}

export function validateFrameRecord(raw: unknown): ValidationResult<FrameRecord> {
  const issues: ValidationIssue[] = [];
  collectFrameIssues(raw, "", issues);
  return finalize<FrameRecord>(raw, issues);
}

export function validateCandidateSet(raw: unknown): ValidationResult<CandidateSet> {
  const issues: ValidationIssue[] = [];
  collectCandidateSetIssues(raw, "", issues);
  return finalize<CandidateSet>(raw, issues);
}

export function validateInputRequest(raw: unknown): ValidationResult<InputRequest> {
  const issues: ValidationIssue[] = [];
  collectInputRequestIssues(raw, "", issues);
  return finalize<InputRequest>(raw, issues);
}

export function validateWitnessRecord(raw: unknown): ValidationResult<WitnessRecord> {
  const issues: ValidationIssue[] = [];
  collectWitnessIssues(raw, "", issues);
  return finalize<WitnessRecord>(raw, issues);
}

export function validateCommitResult(raw: unknown): ValidationResult<CommitResult> {
  const issues: ValidationIssue[] = [];
  collectCommitResultIssues(raw, "", issues);
  return finalize<CommitResult>(raw, issues);
}

export function validateTraceManifest(raw: unknown): ValidationResult<TraceManifest> {
  const issues: ValidationIssue[] = [];
  collectTraceManifestIssues(raw, "", issues);
  return finalize<TraceManifest>(raw, issues);
}

export function validateTraceEvent(raw: unknown): ValidationResult<TraceEvent> {
  const issues: ValidationIssue[] = [];
  collectTraceEventIssues(raw, issues);
  return finalize<TraceEvent>(raw, issues);
}

/**
 * Validates an ordered sequence of TraceEvents and rejects duplicate eventIds
 * or duplicate InputRequest.requestIds when distinct attempts are required.
 */
export function validateTraceStream(raw: unknown): ValidationResult<TraceEvent[]> {
  if (!Array.isArray(raw)) {
    return {
      ok: false,
      issues: [{ path: "", code: "INVALID_TYPE", message: "Expected TraceEvent array" }]
    };
  }
  const issues: ValidationIssue[] = [];
  const seenEventIds = new Set<string>();
  const seenRequestIds = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    const itemIssues: ValidationIssue[] = [];
    collectTraceEventIssues(item, itemIssues);
    for (const issue of itemIssues) {
      issues.push({
        path: issue.path ? `[${i}].${issue.path}` : `[${i}]`,
        code: issue.code,
        message: issue.message
      });
    }
    if (isPlainObject(item) && isNonEmptyString(item["eventId"])) {
      const eid = item["eventId"];
      if (seenEventIds.has(eid)) {
        issues.push({ path: `[${i}].eventId`, code: "DUPLICATE_ID", message: `Duplicate eventId '${eid}'` });
      }
      seenEventIds.add(eid);
    }
    if (
      isPlainObject(item) &&
      item["type"] === "input_request" &&
      isPlainObject(item["payload"]) &&
      isNonEmptyString(item["payload"]["requestId"])
    ) {
      const rid = item["payload"]["requestId"];
      if (seenRequestIds.has(rid)) {
        issues.push({ path: `[${i}].payload.requestId`, code: "DUPLICATE_ID", message: `Duplicate requestId '${rid}'` });
      }
      seenRequestIds.add(rid);
    }
  }
  return finalize<TraceEvent[]>(raw, issues);
}

/**
 * Safe JSON parser + validator adapter. Rejects malformed JSON, NaN/Infinity literals,
 * and schema violations without using eval or throwing uncaught errors.
 */
export function parseAndValidateJson<T>(
  jsonText: string,
  validator: (raw: unknown) => ValidationResult<T>
): ValidationResult<T> {
  if (typeof jsonText !== "string" || jsonText.trim().length === 0) {
    return {
      ok: false,
      issues: [{ path: "", code: "EMPTY_JSON", message: "Input JSON text must be non-empty" }]
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      issues: [
        {
          path: "",
          code: "MALFORMED_JSON",
          message: err instanceof Error ? err.message : "Invalid JSON"
        }
      ]
    };
  }
  return validator(parsed);
}

/**
 * Serializes a validated value to JSON after verifying no non-finite numbers exist.
 */
export function serializeValidatedJson<T>(
  value: T,
  validator: (raw: unknown) => ValidationResult<T>
): string {
  const check = validator(value);
  if (!check.ok) {
    throw new SchemaValidationError("Cannot serialize invalid schema value", check.issues);
  }
  return JSON.stringify(check.value);
}
