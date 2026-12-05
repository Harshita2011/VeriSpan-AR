import type {
  NonAcceptReasonCode,
  ObjectIdentity,
  SourceIdentityCategory,
  TypedObjectIdentity
} from "@verispan/schema";

export interface SourceSampleDescriptor {
  readonly category: SourceIdentityCategory;
  readonly id?: string;
  readonly generation?: number;
  readonly eligible?: boolean;
}

export type EligibilityEvaluation =
  | {
      readonly eligible: true;
      readonly category: "SELECTABLE";
      readonly identity: ObjectIdentity;
    }
  | {
      readonly eligible: false;
      readonly category: SourceIdentityCategory;
      readonly reason: NonAcceptReasonCode;
    };

/**
 * Evaluates source-map cell eligibility independently of visibility (C22, S10).
 * - Never maps BLOCKER to BACKGROUND.
 * - Never grants MIXED majority vote.
 * - Distinguishes UNKNOWN/HOLE/MIXED (unknown presentation) vs BLOCKER/BACKGROUND/PERMISSION_DENIED.
 */
export function evaluateSourceCellEligibility(
  sample: SourceSampleDescriptor,
  taskPermissions?: Readonly<Record<string, boolean>>,
  expectedIdentity?: ObjectIdentity
): EligibilityEvaluation {
  switch (sample.category) {
    case "HOLE":
    case "MIXED":
    case "UNKNOWN":
      return {
        eligible: false,
        category: sample.category,
        reason: "UNKNOWN_PRESENTATION"
      };
    case "BACKGROUND":
    case "BLOCKER":
      return {
        eligible: false,
        category: sample.category,
        reason: "CANDIDATE_CONFLICT"
      };
    case "SELECTABLE": {
      if (
        typeof sample.id !== "string" ||
        sample.id.length === 0 ||
        typeof sample.generation !== "number" ||
        !Number.isInteger(sample.generation) ||
        sample.generation < 0
      ) {
        return {
          eligible: false,
          category: "UNKNOWN",
          reason: "UNKNOWN_PRESENTATION"
        };
      }
      if (!sample.eligible) {
        return {
          eligible: false,
          category: "SELECTABLE",
          reason: "PERMISSION_DENIED"
        };
      }
      if (taskPermissions && taskPermissions[sample.id] === false) {
        return {
          eligible: false,
          category: "SELECTABLE",
          reason: "PERMISSION_DENIED"
        };
      }
      if (expectedIdentity) {
        if (
          expectedIdentity.id !== sample.id ||
          expectedIdentity.generation !== sample.generation
        ) {
          return {
            eligible: false,
            category: "SELECTABLE",
            reason: "GENERATION_MISMATCH"
          };
        }
      }
      return {
        eligible: true,
        category: "SELECTABLE",
        identity: { id: sample.id, generation: sample.generation }
      };
    }
    default:
      return {
        eligible: false,
        category: "UNKNOWN",
        reason: "UNKNOWN_PRESENTATION"
      };
  }
}

/**
 * Combines two source samples conservatively: two distinct selectable identities
 * or generations collapse to MIXED (never majority vote).
 */
export function combineSourceIdentities(
  a: TypedObjectIdentity | null,
  b: TypedObjectIdentity | null
): { readonly status: "SAME"; readonly identity: TypedObjectIdentity } | { readonly status: "CONFLICT"; readonly category: SourceIdentityCategory } {
  if (!a || !b) {
    return { status: "CONFLICT", category: "UNKNOWN" };
  }
  if (a.category !== "SELECTABLE" || b.category !== "SELECTABLE") {
    return {
      status: "CONFLICT",
      category: a.category === "BLOCKER" || b.category === "BLOCKER" ? "BLOCKER" : "MIXED"
    };
  }
  if (a.id !== b.id || a.generation !== b.generation) {
    return { status: "CONFLICT", category: "MIXED" };
  }
  return { status: "SAME", identity: a };
}
