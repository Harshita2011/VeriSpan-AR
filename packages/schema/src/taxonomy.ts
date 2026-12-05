/**
 * Shared error, reason, status, and identity taxonomies (C03, S10, S11, S14, Appendix D).
 * Explicitly separates:
 * - Spatial/witness states: CERTIFIED, AMBIGUOUS, UNKNOWN, INVALIDATED
 * - Commit authorization outcomes: ACCEPT, DEFER, REJECT
 * - Source identity categories: SELECTABLE, BACKGROUND, BLOCKER, HOLE, MIXED, UNKNOWN
 */

export const WITNESS_STATUSES = [
  "CERTIFIED",
  "AMBIGUOUS",
  "UNKNOWN",
  "INVALIDATED"
] as const;
export type WitnessStatus = (typeof WITNESS_STATUSES)[number];

export const COMMIT_OUTCOMES = ["ACCEPT", "DEFER", "REJECT"] as const;
export type CommitOutcome = (typeof COMMIT_OUTCOMES)[number];

export const ACCEPT_REASONS = [
  "VERIFIED",
  "BASELINE_LATEST",
  "BASELINE_HISTORICAL",
  "EXACT_AGREEMENT",
  "WITNESS_CERTIFIED",
  "INTERVAL_CERTIFIED"
] as const;
export type AcceptReasonCode = (typeof ACCEPT_REASONS)[number];

/**
 * Non-accept deferral and rejection reasons from Appendix D.
 */
export const NON_ACCEPT_REASONS = [
  "NO_TRACKING",
  "UNKNOWN_PRESENTATION",
  "INVALID_COORDINATE",
  "CANDIDATE_CONFLICT",
  "UNSUPPORTED_GEOMETRY",
  "EXPIRED",
  "STALE_EPOCH",
  "GENERATION_MISMATCH",
  "PERMISSION_DENIED",
  "EVENT_GAP",
  "DEADLINE",
  "DUPLICATE",
  "INTERNAL_ERROR"
] as const;
export type NonAcceptReasonCode = (typeof NON_ACCEPT_REASONS)[number];

export const ALL_REASON_CODES = [...ACCEPT_REASONS, ...NON_ACCEPT_REASONS] as const;
export type ReasonCode = AcceptReasonCode | NonAcceptReasonCode;

/**
 * Reasons that reflect unknown/incomplete/deferral semantics versus deterministic rejection.
 */
export const DEFER_REASON_CODES = [
  "NO_TRACKING",
  "UNKNOWN_PRESENTATION",
  "CANDIDATE_CONFLICT",
  "UNSUPPORTED_GEOMETRY",
  "EXPIRED",
  "STALE_EPOCH",
  "EVENT_GAP",
  "DEADLINE"
] as const;
export type DeferReasonCode = (typeof DEFER_REASON_CODES)[number];

export const REJECT_REASON_CODES = [
  "INVALID_COORDINATE",
  "GENERATION_MISMATCH",
  "PERMISSION_DENIED",
  "UNSUPPORTED_GEOMETRY",
  "DUPLICATE",
  "INTERNAL_ERROR"
] as const;
export type RejectReasonCode = (typeof REJECT_REASON_CODES)[number];

export const SOURCE_IDENTITY_CATEGORIES = [
  "SELECTABLE",
  "BACKGROUND",
  "BLOCKER",
  "HOLE",
  "MIXED",
  "UNKNOWN"
] as const;
export type SourceIdentityCategory = (typeof SOURCE_IDENTITY_CATEGORIES)[number];

export const COORDINATE_KINDS = ["normalized", "css", "pixel"] as const;
export type CoordinateKind = (typeof COORDINATE_KINDS)[number];

export const ACTION_KINDS = ["select", "hover", "activate", "confirm"] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

export const POLICY_KINDS = ["latest", "historical", "exact", "witness", "interval"] as const;
export type PolicyKind = (typeof POLICY_KINDS)[number];

export const CALIBRATION_MODES = ["calibrated", "approximate", "simulated"] as const;
export type CalibrationMode = (typeof CALIBRATION_MODES)[number];

export const TRANSFORM_MODEL_KINDS = [
  "integer_shift",
  "fractional_translation",
  "affine_unsupported"
] as const;
export type TransformModelKind = (typeof TRANSFORM_MODEL_KINDS)[number];

export const FILTER_KINDS = ["nearest", "bilinear", "custom"] as const;
export type FilterKind = (typeof FILTER_KINDS)[number];

export const CANDIDATE_PROVENANCES = ["simulated", "live_adapter", "replay"] as const;
export type CandidateProvenance = (typeof CANDIDATE_PROVENANCES)[number];

export const UNCERTAINTY_MODELS = [
  "controlled_discrete",
  "controlled_fractional",
  "experimental_live"
] as const;
export type UncertaintyModel = (typeof UNCERTAINTY_MODELS)[number];

export const TRACE_MODES = [
  "live_camera",
  "simulated_lab",
  "deterministic_replay",
  "benchmark"
] as const;
export type TraceMode = (typeof TRACE_MODES)[number];

export const EVIDENCE_LEVELS = [
  "proposed",
  "implemented",
  "tested_synthetic",
  "tested_browser",
  "tested_live_camera",
  "heldout_validated"
] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const STUDY_PARTITIONS = ["exploratory", "pilot", "heldout"] as const;
export type StudyPartition = (typeof STUDY_PARTITIONS)[number];

export const SCENE_PATCH_KINDS = [
  "insert",
  "update",
  "delete",
  "permission_change"
] as const;
export type ScenePatchKind = (typeof SCENE_PATCH_KINDS)[number];
