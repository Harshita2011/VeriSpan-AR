import {
  validateCandidateSet,
  type CandidateSet,
  type CommitOutcome,
  type NonAcceptReasonCode,
  type ObjectIdentity,
  type ReasonCode
} from "@verispan/schema";
import { enumeratePixelCandidateSupport } from "../geometry/footprint";
import { evaluateSourceCellEligibility, type SourceSampleDescriptor } from "../geometry/identity";
import type { MonotonicMs } from "../geometry/time";
import type { ImmutableFrameSnapshot, ImmutableFrameStore } from "./frameStore";

export interface ExactConsensusDecision {
  readonly outcome: Exclude<CommitOutcome, "REJECT"> | "REJECT";
  readonly reason: ReasonCode;
  readonly identity?: ObjectIdentity;
  readonly candidateSignature: string;
  readonly evaluatedCandidates: number;
  readonly evaluatedSamples: number;
}

function readSnapshotSample(
  snapshot: ImmutableFrameSnapshot,
  sx: number,
  sy: number
): SourceSampleDescriptor {
  const w = snapshot.frame.viewport.width;
  const h = snapshot.frame.viewport.height;
  if (sx < 0 || sx >= w || sy < 0 || sy >= h) {
    return { category: "HOLE" };
  }
  const slot = snapshot.identitySlots[sy * w + sx]!;
  if (slot === -1) return { category: "UNKNOWN" };
  if (slot === 0) return { category: "BACKGROUND" };
  const entry = snapshot.entries[slot - 1];
  if (!entry) return { category: "UNKNOWN" };
  return {
    category: entry.category,
    id: entry.id,
    generation: entry.generation,
    eligible: entry.eligible
  };
}

/**
 * Exact TypeScript candidate consensus baseline (C20, S10, S11).
 * Evaluates every candidate and every permitted source sample at integer display pixel (queryX, queryY),
 * handling holes, mixed support, clipping, fractional support footprints, and incomplete sets.
 */
export function evaluateExactConsensusAtPixel(
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  queryX: number,
  queryY: number,
  options?: {
    readonly nowMs?: MonotonicMs;
    readonly expectedIdentity?: ObjectIdentity;
  }
): ExactConsensusDecision {
  const sig = candidateSet?.signature ?? "";
  const validCset = validateCandidateSet(candidateSet);
  if (!validCset.ok) {
    return {
      outcome: "REJECT",
      reason: "UNKNOWN_PRESENTATION",
      candidateSignature: sig,
      evaluatedCandidates: 0,
      evaluatedSamples: 0
    };
  }

  if (!candidateSet.complete || candidateSet.candidates.length === 0) {
    return {
      outcome: "DEFER",
      reason: "UNKNOWN_PRESENTATION",
      candidateSignature: sig,
      evaluatedCandidates: 0,
      evaluatedSamples: 0
    };
  }

  let agreedIdentity: ObjectIdentity | null = null;
  let evaluatedCandidates = 0;
  let evaluatedSamples = 0;

  for (const cand of candidateSet.candidates) {
    evaluatedCandidates += 1;
    if (!cand.complete || cand.sourceFrameIds.length !== 1) {
      return {
        outcome: "DEFER",
        reason: "UNKNOWN_PRESENTATION",
        candidateSignature: sig,
        evaluatedCandidates,
        evaluatedSamples
      };
    }

    const snapRes = store.get(cand.sourceFrameIds[0]!, options?.nowMs);
    if (!snapRes.ok) {
      return {
        outcome: "DEFER",
        reason: snapRes.reason,
        candidateSignature: sig,
        evaluatedCandidates,
        evaluatedSamples
      };
    }

    if (snapRes.snapshot.frame.trackingValid === false) {
      return {
        outcome: "DEFER",
        reason: "NO_TRACKING",
        candidateSignature: sig,
        evaluatedCandidates,
        evaluatedSamples
      };
    }

    const support = enumeratePixelCandidateSupport(queryX, queryY, cand);
    if (!support.ok) {
      return {
        outcome: "DEFER",
        reason: support.reason,
        candidateSignature: sig,
        evaluatedCandidates,
        evaluatedSamples
      };
    }

    for (const [sx, sy] of support.coords) {
      evaluatedSamples += 1;
      const descriptor = readSnapshotSample(snapRes.snapshot, sx, sy);
      const elig = evaluateSourceCellEligibility(
        descriptor,
        snapRes.snapshot.taskPermissions,
        options?.expectedIdentity
      );
      if (!elig.eligible) {
        return {
          outcome: "DEFER",
          reason: elig.reason,
          candidateSignature: sig,
          evaluatedCandidates,
          evaluatedSamples
        };
      }

      if (agreedIdentity === null) {
        agreedIdentity = elig.identity;
      } else if (
        agreedIdentity.id !== elig.identity.id ||
        agreedIdentity.generation !== elig.identity.generation
      ) {
        return {
          outcome: "DEFER",
          reason: "CANDIDATE_CONFLICT",
          candidateSignature: sig,
          evaluatedCandidates,
          evaluatedSamples
        };
      }
    }
  }

  if (!agreedIdentity) {
    return {
      outcome: "DEFER",
      reason: "UNKNOWN_PRESENTATION" as NonAcceptReasonCode,
      candidateSignature: sig,
      evaluatedCandidates,
      evaluatedSamples
    };
  }

  return {
    outcome: "ACCEPT",
    reason: "EXACT_AGREEMENT",
    identity: agreedIdentity,
    candidateSignature: sig,
    evaluatedCandidates,
    evaluatedSamples
  };
}
