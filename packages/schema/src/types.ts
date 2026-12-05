import type {
  AcceptReasonCode,
  ActionKind,
  CalibrationMode,
  CandidateProvenance,
  CommitOutcome,
  CoordinateKind,
  EvidenceLevel,
  FilterKind,
  NonAcceptReasonCode,
  PolicyKind,
  ReasonCode,
  ScenePatchKind,
  SourceIdentityCategory,
  StudyPartition,
  TraceMode,
  TransformModelKind,
  UncertaintyModel,
  WitnessStatus
} from "./taxonomy";
import type { NumericalPolicyVersion, SupportedSchemaVersion } from "./version";

export interface ViewportSpec {
  width: number;
  height: number;
  dpr: number;
}

/**
 * Half-open 2D rectangle [x0, x1) x [y0, y1).
 */
export interface HalfOpenRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface TimeWindowMs {
  startMs: number;
  endMs: number;
}

/**
 * Explicit object identity = stable id + integer generation (S09).
 */
export interface ObjectIdentity {
  id: string;
  generation: number;
}

export interface TypedObjectIdentity extends ObjectIdentity {
  category: SourceIdentityCategory;
}

/**
 * Column-major 4x4 matrix with 16 finite numbers.
 */
export type Matrix4Tuple = readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number
];

export interface FrameRecord {
  schemaVersion: SupportedSchemaVersion;
  sessionId: string;
  frameId: string;
  sceneEpoch: number;
  taskEpoch: number;
  viewportEpoch: number;
  poseEpoch: number;
  monotonicSubmitMs: number;
  viewport: ViewportSpec;
  projection: Matrix4Tuple;
  view: Matrix4Tuple;
  sourceIdentityMapRef: string;
  depthRef: string;
  geometryRef: string;
  complete: boolean;
  trackingValid?: boolean;
  calibrationMode?: CalibrationMode;
}

export interface TransformModelSpec {
  kind: TransformModelKind;
  dx: number;
  dy: number;
}

export interface FilterSupportSpec {
  kind: FilterKind;
  radiusPx: number;
}

export interface PresentationCandidate {
  candidateId: string;
  sourceFrameIds: string[];
  transformModel: TransformModelSpec;
  filterSupport: FilterSupportSpec;
  clippingRect: HalfOpenRect;
  viewport: ViewportSpec;
  timingWindowMs: TimeWindowMs;
  layerOrder: string[];
  complete: boolean;
  provenance: CandidateProvenance;
}

export interface CandidateSet {
  schemaVersion: SupportedSchemaVersion;
  signature: string;
  sceneEpoch: number;
  taskEpoch: number;
  viewportEpoch: number;
  poseEpoch: number;
  complete: boolean;
  uncertaintyModel: UncertaintyModel;
  candidates: PresentationCandidate[];
}

export interface InputCoordinate {
  kind: CoordinateKind;
  x: number;
  y: number;
}

export interface InputRequest {
  schemaVersion: SupportedSchemaVersion;
  requestId: string;
  linkedRequestId?: string;
  candidateSignature: string;
  frameId?: string;
  coordinate: InputCoordinate;
  action: ActionKind;
  policy: PolicyKind;
  requestedIdentity?: ObjectIdentity;
  sceneEpoch: number;
  taskEpoch: number;
  viewportEpoch: number;
  poseEpoch: number;
  monotonicEventMs: number;
}

export interface WitnessRecord {
  schemaVersion: SupportedSchemaVersion;
  witnessId: string;
  tile: HalfOpenRect;
  status: WitnessStatus;
  identity?: TypedObjectIdentity;
  candidateSignature: string;
  evidenceSignature: string;
  validityWindowMs: TimeWindowMs;
  dependencyKeys: string[];
  numericalPolicy: NumericalPolicyVersion;
  reason?: NonAcceptReasonCode;
}

export interface CommitResult {
  schemaVersion: SupportedSchemaVersion;
  requestId: string;
  outcome: CommitOutcome;
  reason: ReasonCode;
  effectCount: number;
  idempotentReplay: boolean;
  originalOutcome: CommitOutcome;
  appliedIdentity?: ObjectIdentity;
  candidateSignature: string;
  decisionMs: number | null;
  recordedAtMs: number;
}

export interface ManifestObjectEntry {
  id: string;
  generation: number;
  eligible: boolean;
  category: SourceIdentityCategory;
}

export interface TraceManifest {
  schemaVersion: SupportedSchemaVersion;
  sessionId: string;
  mode: TraceMode;
  evidenceLevel: EvidenceLevel;
  exploratoryOrHeldout: StudyPartition;
  createdAtIso: string;
  gitRevision?: string;
  configHash?: string;
  rawImageryIncluded: boolean;
  eventCount: number;
  objects?: ManifestObjectEntry[];
}

export interface ScenePatchPayload {
  sceneEpoch: number;
  kind: ScenePatchKind;
  objectIds: string[];
  monotonicMs: number;
}

export interface TrackingStatePayload {
  poseEpoch: number;
  trackingValid: boolean;
  monotonicMs: number;
  reason?: NonAcceptReasonCode;
}

export interface ViewportResizePayload {
  viewportEpoch: number;
  viewport: ViewportSpec;
  monotonicMs: number;
}

export interface WorkerResultPayload {
  workerJobId: string;
  inputSignature: string;
  status: "COMPLETED" | "DISCARDED_STALE" | "FAILED";
  monotonicMs: number;
  reason?: NonAcceptReasonCode;
}

export interface OracleLabelPayload {
  requestId: string;
  realizedIdentity?: TypedObjectIdentity;
  realizedEligible: boolean;
  candidateAgreementIdentity?: TypedObjectIdentity;
  candidateAgreementEligible: boolean;
  endpointValid?: boolean;
  intervalValid?: boolean;
}

export type TraceEvent =
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "frame_submit"; payload: FrameRecord }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "candidate_set"; payload: CandidateSet }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "scene_patch"; payload: ScenePatchPayload }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "input_request"; payload: InputRequest }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "witness_update"; payload: WitnessRecord }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "commit_result"; payload: CommitResult }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "tracking_state"; payload: TrackingStatePayload }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "viewport_resize"; payload: ViewportResizePayload }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "worker_result"; payload: WorkerResultPayload }
  | { schemaVersion: SupportedSchemaVersion; eventId: string; monotonicMs: number; type: "oracle_label"; payload: OracleLabelPayload };

export type { AcceptReasonCode, NonAcceptReasonCode };
