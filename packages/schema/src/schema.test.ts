import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCEPT_REASONS,
  ACTION_KINDS,
  COMMIT_OUTCOMES,
  COORDINATE_KINDS,
  EVIDENCE_LEVELS,
  NON_ACCEPT_REASONS,
  NUMERICAL_POLICY_VERSION,
  POLICY_KINDS,
  SCHEMA_VERSION,
  SOURCE_IDENTITY_CATEGORIES,
  STUDY_PARTITIONS,
  TRACE_MODES,
  WITNESS_STATUSES,
  parseAndValidateJson,
  serializeValidatedJson,
  validateCandidateSet,
  validateCommitResult,
  validateFrameRecord,
  validateInputRequest,
  validateTraceEvent,
  validateTraceManifest,
  validateTraceStream,
  validateWitnessRecord,
  type CandidateSet,
  type CommitResult,
  type FrameRecord,
  type InputRequest,
  type TraceEvent,
  type TraceManifest,
  type WitnessRecord
} from "./index";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeFrame(): FrameRecord {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "sess-001",
    frameId: "f31",
    sceneEpoch: 12,
    taskEpoch: 4,
    viewportEpoch: 2,
    poseEpoch: 9,
    monotonicSubmitMs: 1234.5,
    viewport: { width: 640, height: 480, dpr: 1 },
    projection: IDENTITY_MATRIX,
    view: IDENTITY_MATRIX,
    sourceIdentityMapRef: "sha256:abc123",
    depthRef: "sha256:def456",
    geometryRef: "sha256:ghi789",
    complete: true,
    trackingValid: true,
    calibrationMode: "calibrated"
  };
}

function makeCandidateSet(): CandidateSet {
  return {
    schemaVersion: SCHEMA_VERSION,
    signature: "sig-cand-123",
    sceneEpoch: 12,
    taskEpoch: 4,
    viewportEpoch: 2,
    poseEpoch: 9,
    complete: true,
    uncertaintyModel: "controlled_discrete",
    candidates: [
      {
        candidateId: "c1",
        sourceFrameIds: ["f30", "f31"],
        transformModel: { kind: "integer_shift", dx: 0, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: 640, y1: 480 },
        viewport: { width: 640, height: 480, dpr: 1 },
        timingWindowMs: { startMs: 1230, endMs: 1246 },
        layerOrder: ["panel-main", "part-a", "part-b"],
        complete: true,
        provenance: "simulated"
      },
      {
        candidateId: "c2",
        sourceFrameIds: ["f31"],
        transformModel: { kind: "integer_shift", dx: 1, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: 640, y1: 480 },
        viewport: { width: 640, height: 480, dpr: 1 },
        timingWindowMs: { startMs: 1234.5, endMs: 1250 },
        layerOrder: ["panel-main", "part-a", "part-b"],
        complete: true,
        provenance: "simulated"
      }
    ]
  };
}

function makeInputRequest(): InputRequest {
  return {
    schemaVersion: SCHEMA_VERSION,
    requestId: "req-9",
    candidateSignature: "sig-cand-123",
    frameId: "f31",
    coordinate: { kind: "normalized", x: 0.5, y: 0.4 },
    action: "select",
    policy: "witness",
    requestedIdentity: { id: "part-a", generation: 1 },
    sceneEpoch: 12,
    taskEpoch: 4,
    viewportEpoch: 2,
    poseEpoch: 9,
    monotonicEventMs: 1240
  };
}

function makeWitness(): WitnessRecord {
  return {
    schemaVersion: SCHEMA_VERSION,
    witnessId: "w5",
    tile: { x0: 16, y0: 24, x1: 24, y1: 32 },
    status: "CERTIFIED",
    identity: { id: "part-a", generation: 1, category: "SELECTABLE" },
    candidateSignature: "sig-cand-123",
    evidenceSignature: "sig-ev-005",
    validityWindowMs: { startMs: 1234.5, endMs: 1250 },
    dependencyKeys: ["src:f31:tile:16:24", "obj:part-a#1"],
    numericalPolicy: NUMERICAL_POLICY_VERSION
  };
}

function makeCommitResult(): CommitResult {
  return {
    schemaVersion: SCHEMA_VERSION,
    requestId: "req-9",
    outcome: "DEFER",
    reason: "CANDIDATE_CONFLICT",
    effectCount: 0,
    idempotentReplay: false,
    originalOutcome: "DEFER",
    candidateSignature: "sig-cand-123",
    decisionMs: 1.4,
    recordedAtMs: 1242
  };
}

function makeManifest(): TraceManifest {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "sess-001",
    mode: "simulated_lab",
    evidenceLevel: "tested_synthetic",
    exploratoryOrHeldout: "exploratory",
    createdAtIso: "2026-12-05T10:00:00.000Z",
    gitRevision: "0000000",
    configHash: "sha256:cfg1",
    rawImageryIncluded: false,
    eventCount: 10,
    objects: [
      { id: "part-a", generation: 1, eligible: true, category: "SELECTABLE" },
      { id: "blocker-1", generation: 1, eligible: false, category: "BLOCKER" }
    ]
  };
}

describe("C03 Shared Schema Round-Trip & Rejection Suite", () => {
  it("round-trips all core schema entities via JSON serialization", () => {
    const frameJson = serializeValidatedJson(makeFrame(), validateFrameRecord);
    expect(parseAndValidateJson(frameJson, validateFrameRecord).ok).toBe(true);

    const candJson = serializeValidatedJson(makeCandidateSet(), validateCandidateSet);
    expect(parseAndValidateJson(candJson, validateCandidateSet).ok).toBe(true);

    const reqJson = serializeValidatedJson(makeInputRequest(), validateInputRequest);
    expect(parseAndValidateJson(reqJson, validateInputRequest).ok).toBe(true);

    const witJson = serializeValidatedJson(makeWitness(), validateWitnessRecord);
    expect(parseAndValidateJson(witJson, validateWitnessRecord).ok).toBe(true);

    const commitJson = serializeValidatedJson(makeCommitResult(), validateCommitResult);
    expect(parseAndValidateJson(commitJson, validateCommitResult).ok).toBe(true);

    const manJson = serializeValidatedJson(makeManifest(), validateTraceManifest);
    expect(parseAndValidateJson(manJson, validateTraceManifest).ok).toBe(true);
  });

  it("validates and round-trips all 10 TraceEvent variants in a stream", () => {
    const stream: TraceEvent[] = [
      { schemaVersion: SCHEMA_VERSION, eventId: "e1", monotonicMs: 10, type: "frame_submit", payload: makeFrame() },
      { schemaVersion: SCHEMA_VERSION, eventId: "e2", monotonicMs: 11, type: "candidate_set", payload: makeCandidateSet() },
      {
        schemaVersion: SCHEMA_VERSION,
        eventId: "e3",
        monotonicMs: 12,
        type: "scene_patch",
        payload: { sceneEpoch: 13, kind: "update", objectIds: ["part-a"], monotonicMs: 12 }
      },
      { schemaVersion: SCHEMA_VERSION, eventId: "e4", monotonicMs: 13, type: "input_request", payload: makeInputRequest() },
      { schemaVersion: SCHEMA_VERSION, eventId: "e5", monotonicMs: 14, type: "witness_update", payload: makeWitness() },
      { schemaVersion: SCHEMA_VERSION, eventId: "e6", monotonicMs: 15, type: "commit_result", payload: makeCommitResult() },
      {
        schemaVersion: SCHEMA_VERSION,
        eventId: "e7",
        monotonicMs: 16,
        type: "tracking_state",
        payload: { poseEpoch: 10, trackingValid: false, monotonicMs: 16, reason: "NO_TRACKING" }
      },
      {
        schemaVersion: SCHEMA_VERSION,
        eventId: "e8",
        monotonicMs: 17,
        type: "viewport_resize",
        payload: { viewportEpoch: 3, viewport: { width: 800, height: 600, dpr: 2 }, monotonicMs: 17 }
      },
      {
        schemaVersion: SCHEMA_VERSION,
        eventId: "e9",
        monotonicMs: 18,
        type: "worker_result",
        payload: { workerJobId: "wj1", inputSignature: "sig-cand-123", status: "DISCARDED_STALE", monotonicMs: 18, reason: "STALE_EPOCH" }
      },
      {
        schemaVersion: SCHEMA_VERSION,
        eventId: "e10",
        monotonicMs: 19,
        type: "oracle_label",
        payload: {
          requestId: "req-9",
          realizedIdentity: { id: "part-a", generation: 1, category: "SELECTABLE" },
          realizedEligible: true,
          candidateAgreementEligible: false,
          endpointValid: true,
          intervalValid: false
        }
      }
    ];

    const serialized = serializeValidatedJson(stream, validateTraceStream);
    const reparsed = parseAndValidateJson(serialized, validateTraceStream);
    expect(reparsed.ok).toBe(true);
    if (reparsed.ok) {
      expect(reparsed.value).toHaveLength(10);
    }
  });

  it("rejects NaN, Infinity, -Infinity, and malformed JSON", () => {
    const nanReq = makeInputRequest();
    nanReq.coordinate.x = Number.NaN;
    expect(validateInputRequest(nanReq).ok).toBe(false);

    const infFrame = makeFrame();
    infFrame.monotonicSubmitMs = Number.POSITIVE_INFINITY;
    expect(validateFrameRecord(infFrame).ok).toBe(false);

    const negInfMat = makeFrame();
    const badProj = [...IDENTITY_MATRIX] as number[];
    badProj[5] = Number.NEGATIVE_INFINITY;
    (negInfMat as { projection: readonly number[] }).projection = badProj;
    expect(validateFrameRecord(negInfMat).ok).toBe(false);

    expect(parseAndValidateJson("{bad json", validateFrameRecord).ok).toBe(false);
    expect(parseAndValidateJson('{"monotonicEventMs": NaN}', validateInputRequest).ok).toBe(false);
  });

  it("rejects duplicate IDs across candidates, dependencies, manifest objects, and trace streams", () => {
    const dupCands = makeCandidateSet();
    dupCands.candidates[1]!.candidateId = "c1";
    const candRes = validateCandidateSet(dupCands);
    expect(candRes.ok).toBe(false);
    if (!candRes.ok) {
      expect(candRes.issues.some((i) => i.code === "DUPLICATE_ID")).toBe(true);
    }

    const dupFrames = makeCandidateSet();
    dupFrames.candidates[0]!.sourceFrameIds = ["f31", "f31"];
    expect(validateCandidateSet(dupFrames).ok).toBe(false);

    const dupDeps = makeWitness();
    dupDeps.dependencyKeys = ["k1", "k1"];
    expect(validateWitnessRecord(dupDeps).ok).toBe(false);

    const dupManifest = makeManifest();
    dupManifest.objects = [
      { id: "part-a", generation: 1, eligible: true, category: "SELECTABLE" },
      { id: "part-a", generation: 1, eligible: false, category: "SELECTABLE" }
    ];
    expect(validateTraceManifest(dupManifest).ok).toBe(false);

    const dupEventStream: TraceEvent[] = [
      { schemaVersion: SCHEMA_VERSION, eventId: "e1", monotonicMs: 1, type: "input_request", payload: makeInputRequest() },
      { schemaVersion: SCHEMA_VERSION, eventId: "e1", monotonicMs: 2, type: "input_request", payload: makeInputRequest() }
    ];
    expect(validateTraceStream(dupEventStream).ok).toBe(false);
  });

  it("rejects missing signatures", () => {
    const noCandSig = makeCandidateSet();
    noCandSig.signature = "   ";
    expect(validateCandidateSet(noCandSig).ok).toBe(false);

    const noReqSig = makeInputRequest();
    noReqSig.candidateSignature = "";
    expect(validateInputRequest(noReqSig).ok).toBe(false);

    const noWitCandSig = makeWitness();
    noWitCandSig.candidateSignature = "";
    expect(validateWitnessRecord(noWitCandSig).ok).toBe(false);

    const noWitEvSig = makeWitness();
    noWitEvSig.evidenceSignature = "";
    expect(validateWitnessRecord(noWitEvSig).ok).toBe(false);

    const noCommitSig = makeCommitResult();
    noCommitSig.candidateSignature = "";
    expect(validateCommitResult(noCommitSig).ok).toBe(false);

    const noWorkerSig: TraceEvent = {
      schemaVersion: SCHEMA_VERSION,
      eventId: "ew",
      monotonicMs: 10,
      type: "worker_result",
      payload: { workerJobId: "w1", inputSignature: "", status: "COMPLETED", monotonicMs: 10 }
    };
    expect(validateTraceEvent(noWorkerSig).ok).toBe(false);
  });

  it("rejects invalid enums and unsupported schemaVersion", () => {
    const badVersion = { ...makeFrame(), schemaVersion: "2.0.0" };
    const verRes = validateFrameRecord(badVersion);
    expect(verRes.ok).toBe(false);
    if (!verRes.ok) {
      expect(verRes.issues.some((i) => i.code === "UNSUPPORTED_VERSION")).toBe(true);
    }

    const badOutcome = { ...makeCommitResult(), outcome: "MAYBE" };
    expect(validateCommitResult(badOutcome).ok).toBe(false);

    const badReason = { ...makeCommitResult(), reason: "MADE_UP_REASON" };
    expect(validateCommitResult(badReason).ok).toBe(false);

    const badPolicy = { ...makeInputRequest(), policy: "magic" };
    expect(validateInputRequest(badPolicy).ok).toBe(false);

    const badWitnessStatus = { ...makeWitness(), status: "GUESS" };
    expect(validateWitnessRecord(badWitnessStatus).ok).toBe(false);
  });

  it("distinguishes UNKNOWN, AMBIGUOUS, CERTIFIED, ACCEPT, DEFER, and REJECT semantics", () => {
    // CERTIFIED requires SELECTABLE identity and no failure reason
    const certifiedBlocker: WitnessRecord = {
      ...makeWitness(),
      identity: { id: "b1", generation: 1, category: "BLOCKER" }
    };
    expect(validateWitnessRecord(certifiedBlocker).ok).toBe(false);

    // UNKNOWN witness cannot carry a certified identity
    const unknownWithId: WitnessRecord = {
      ...makeWitness(),
      status: "UNKNOWN",
      reason: "UNKNOWN_PRESENTATION"
    };
    expect(validateWitnessRecord(unknownWithId).ok).toBe(false);

    // Valid UNKNOWN vs AMBIGUOUS witnesses
    const validUnknown: WitnessRecord = {
      ...makeWitness(),
      status: "UNKNOWN",
      reason: "UNKNOWN_PRESENTATION"
    };
    delete validUnknown.identity;
    expect(validateWitnessRecord(validUnknown).ok).toBe(true);

    const validAmbiguous: WitnessRecord = {
      ...makeWitness(),
      status: "AMBIGUOUS",
      reason: "CANDIDATE_CONFLICT"
    };
    delete validAmbiguous.identity;
    expect(validateWitnessRecord(validAmbiguous).ok).toBe(true);

    // Fresh ACCEPT must have effectCount = 1, AcceptReasonCode, appliedIdentity
    const validAccept: CommitResult = {
      schemaVersion: SCHEMA_VERSION,
      requestId: "req-10",
      outcome: "ACCEPT",
      reason: "WITNESS_CERTIFIED",
      effectCount: 1,
      idempotentReplay: false,
      originalOutcome: "ACCEPT",
      appliedIdentity: { id: "part-a", generation: 1 },
      candidateSignature: "sig-cand-123",
      decisionMs: 0.9,
      recordedAtMs: 1300
    };
    expect(validateCommitResult(validAccept).ok).toBe(true);

    // ACCEPT with effectCount = 0 and idempotentReplay = false is rejected
    expect(validateCommitResult({ ...validAccept, effectCount: 0 }).ok).toBe(false);

    // DEFER/REJECT cannot claim AcceptReasonCode or effectCount = 1
    expect(
      validateCommitResult({
        ...makeCommitResult(),
        outcome: "REJECT",
        reason: "VERIFIED"
      }).ok
    ).toBe(false);
    expect(
      validateCommitResult({
        ...makeCommitResult(),
        outcome: "DEFER",
        effectCount: 1
      }).ok
    ).toBe(false);
  });

  it("keeps JSON Schema files in schemas/ synchronized with TypeScript taxonomies", () => {
    const schemasDir = path.resolve(import.meta.dirname, "../../../schemas");
    const common = JSON.parse(readFileSync(path.join(schemasDir, "common.schema.json"), "utf8"));
    const inputSchema = JSON.parse(readFileSync(path.join(schemasDir, "input-request.schema.json"), "utf8"));
    const witnessSchema = JSON.parse(readFileSync(path.join(schemasDir, "witness.schema.json"), "utf8"));
    const commitSchema = JSON.parse(readFileSync(path.join(schemasDir, "commit-result.schema.json"), "utf8"));
    const manifestSchema = JSON.parse(readFileSync(path.join(schemasDir, "trace-manifest.schema.json"), "utf8"));

    expect(common.$defs.schemaVersion.const).toBe(SCHEMA_VERSION);
    expect(common.$defs.acceptReason.enum).toEqual([...ACCEPT_REASONS]);
    expect(common.$defs.nonAcceptReason.enum).toEqual([...NON_ACCEPT_REASONS]);
    expect(common.$defs.sourceIdentityCategory.enum).toEqual([...SOURCE_IDENTITY_CATEGORIES]);
    expect(inputSchema.properties.coordinate.properties.kind.enum).toEqual([...COORDINATE_KINDS]);
    expect(inputSchema.properties.action.enum).toEqual([...ACTION_KINDS]);
    expect(inputSchema.properties.policy.enum).toEqual([...POLICY_KINDS]);
    expect(witnessSchema.properties.status.enum).toEqual([...WITNESS_STATUSES]);
    expect(witnessSchema.properties.numericalPolicy.const).toBe(NUMERICAL_POLICY_VERSION);
    expect(commitSchema.properties.outcome.enum).toEqual([...COMMIT_OUTCOMES]);
    expect(manifestSchema.properties.mode.enum).toEqual([...TRACE_MODES]);
    expect(manifestSchema.properties.evidenceLevel.enum).toEqual([...EVIDENCE_LEVELS]);
    expect(manifestSchema.properties.exploratoryOrHeldout.enum).toEqual([...STUDY_PARTITIONS]);
  });
});
