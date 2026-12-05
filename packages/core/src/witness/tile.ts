import {
  NUMERICAL_POLICY_VERSION,
  SCHEMA_VERSION,
  validateCandidateSet,
  type CandidateSet,
  type HalfOpenRect,
  type NonAcceptReasonCode,
  type TypedObjectIdentity,
  type WitnessRecord
} from "@verispan/schema";
import { computeInverseSourceFootprint } from "../geometry/footprint";
import { evaluateSourceCellEligibility } from "../geometry/identity";
import type { MonotonicMs } from "../geometry/time";
import type { ImmutableFrameStore } from "../presentation/frameStore";

export interface TileWitnessEvaluationOptions {
  readonly nowMs?: MonotonicMs;
  readonly witnessId?: string;
  readonly validityWindowMs?: { readonly startMs: number; readonly endMs: number };
}

function makeWitnessId(tile: HalfOpenRect, custom?: string): string {
  return custom ?? `w:${tile.x0}:${tile.y0}:${tile.x1}:${tile.y1}`;
}

/**
 * Evaluates a conservative tile witness over half-open display tile Q (C24, S11).
 * A tile is CERTIFIED iff the candidate set is complete, all candidate footprints
 * are enclosed inside valid source frames (without clipping out of bounds), and every
 * sample in every footprint is the identical eligible SELECTABLE (id, generation).
 */
function deriveDefaultValidityWindow(candidateSet?: CandidateSet): {
  readonly startMs: number;
  readonly endMs: number;
  readonly disjoint: boolean;
} {
  const candidates = candidateSet?.candidates;
  if (!candidates || candidates.length === 0) {
    return { startMs: 0, endMs: 16, disjoint: false };
  }
  let startMs = -Infinity;
  let endMs = Infinity;
  for (const cand of candidates) {
    const win = cand?.timingWindowMs;
    if (!win || !Number.isFinite(win.startMs) || !Number.isFinite(win.endMs)) {
      return { startMs: 0, endMs: 0, disjoint: true };
    }
    if (win.startMs > startMs) startMs = win.startMs;
    if (win.endMs < endMs) endMs = win.endMs;
  }
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs > endMs) {
    return { startMs: 0, endMs: 0, disjoint: true };
  }
  return { startMs, endMs, disjoint: false };
}

export function evaluateTileWitness(
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  tile: HalfOpenRect,
  options?: TileWitnessEvaluationOptions
): WitnessRecord {
  const witnessId = makeWitnessId(tile, options?.witnessId);
  const derivedWindow = options?.validityWindowMs
    ? { startMs: options.validityWindowMs.startMs, endMs: options.validityWindowMs.endMs, disjoint: false }
    : deriveDefaultValidityWindow(candidateSet);
  const windowMs = { startMs: derivedWindow.startMs, endMs: derivedWindow.endMs };
  const sig = candidateSet?.signature ?? "invalid-signature";

  const validCset = validateCandidateSet(candidateSet);
  if (!validCset.ok || !candidateSet.complete || candidateSet.candidates.length === 0 || derivedWindow.disjoint) {
    return {
      schemaVersion: SCHEMA_VERSION,
      witnessId,
      tile,
      status: "UNKNOWN",
      candidateSignature: sig || "missing",
      evidenceSignature: `ev:${sig}:unknown`,
      validityWindowMs: windowMs,
      dependencyKeys: [`epochs:${candidateSet?.sceneEpoch ?? 0}:${candidateSet?.taskEpoch ?? 0}:${candidateSet?.viewportEpoch ?? 0}:${candidateSet?.poseEpoch ?? 0}`],
      numericalPolicy: NUMERICAL_POLICY_VERSION,
      reason: derivedWindow.disjoint ? "EXPIRED" : "UNKNOWN_PRESENTATION"
    };
  }

  const dependencyKeys = new Set<string>([
    `epochs:${candidateSet.sceneEpoch}:${candidateSet.taskEpoch}:${candidateSet.viewportEpoch}:${candidateSet.poseEpoch}`
  ]);

  let agreedIdentity: TypedObjectIdentity | null = null;
  let failureStatus: "AMBIGUOUS" | "UNKNOWN" | null = null;
  let failureReason: NonAcceptReasonCode = "CANDIDATE_CONFLICT";

  for (const cand of candidateSet.candidates) {
    if (!cand.complete || cand.sourceFrameIds.length !== 1) {
      failureStatus = "UNKNOWN";
      failureReason = "UNKNOWN_PRESENTATION";
      break;
    }

    const frameId = cand.sourceFrameIds[0]!;
    const snapRes = store.get(frameId, options?.nowMs);
    if (!snapRes.ok) {
      failureStatus = "UNKNOWN";
      failureReason = snapRes.reason;
      break;
    }

    const snap = snapRes.snapshot;
    if (snap.frame.trackingValid === false) {
      failureStatus = "UNKNOWN";
      failureReason = "NO_TRACKING";
      break;
    }

    const fp = computeInverseSourceFootprint(tile, cand);
    if (!fp.ok) {
      failureStatus = "UNKNOWN";
      failureReason = fp.reason;
      break;
    }

    if (fp.clippedDisplayOutOfBounds) {
      failureStatus = "AMBIGUOUS";
      failureReason = "INVALID_COORDINATE";
      break;
    }

    const sr = fp.sourceRect;
    dependencyKeys.add(`src:${frameId}:${sr.x0}:${sr.y0}:${sr.x1}:${sr.y1}`);

    const w = snap.frame.viewport.width;
    const h = snap.frame.viewport.height;

    for (let sy = sr.y0; sy < sr.y1; sy += 1) {
      for (let sx = sr.x0; sx < sr.x1; sx += 1) {
        if (sx < 0 || sx >= w || sy < 0 || sy >= h) {
          // Tile straddles source viewport boundary; subdividing or exact fallback can resolve interior pixels.
          failureStatus = "AMBIGUOUS";
          failureReason = "UNKNOWN_PRESENTATION";
          break;
        }
        const slot = snap.identitySlots[sy * w + sx]!;
        if (slot === -1) {
          failureStatus = "UNKNOWN";
          failureReason = "UNKNOWN_PRESENTATION";
          break;
        }
        if (slot === 0) {
          failureStatus = "AMBIGUOUS";
          failureReason = "CANDIDATE_CONFLICT";
          break;
        }
        const entry = snap.entries[slot - 1];
        if (!entry) {
          failureStatus = "UNKNOWN";
          failureReason = "UNKNOWN_PRESENTATION";
          break;
        }

        const elig = evaluateSourceCellEligibility(
          {
            category: entry.category,
            id: entry.id,
            generation: entry.generation,
            eligible: entry.eligible
          },
          snap.taskPermissions
        );
        if (!elig.eligible) {
          failureStatus = elig.category === "UNKNOWN" || elig.category === "MIXED" || elig.category === "HOLE"
            ? "UNKNOWN"
            : "AMBIGUOUS";
          failureReason = elig.reason;
          break;
        }

        const typed: TypedObjectIdentity = {
          id: elig.identity.id,
          generation: elig.identity.generation,
          category: "SELECTABLE"
        };
        dependencyKeys.add(`obj:${typed.id}#${typed.generation}`);

        if (agreedIdentity === null) {
          agreedIdentity = typed;
        } else if (
          agreedIdentity.id !== typed.id ||
          agreedIdentity.generation !== typed.generation
        ) {
          failureStatus = "AMBIGUOUS";
          failureReason = "CANDIDATE_CONFLICT";
          break;
        }
      }
      if (failureStatus !== null) break;
    }
    if (failureStatus !== null) break;
  }

  const deps = [...dependencyKeys].sort();

  if (failureStatus !== null || !agreedIdentity) {
    return {
      schemaVersion: SCHEMA_VERSION,
      witnessId,
      tile,
      status: failureStatus ?? "UNKNOWN",
      candidateSignature: candidateSet.signature,
      evidenceSignature: `ev:${candidateSet.signature}:${failureStatus ?? "UNKNOWN"}:${tile.x0}:${tile.y0}`,
      validityWindowMs: windowMs,
      dependencyKeys: deps,
      numericalPolicy: NUMERICAL_POLICY_VERSION,
      reason: failureReason
    };
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    witnessId,
    tile,
    status: "CERTIFIED",
    identity: agreedIdentity,
    candidateSignature: candidateSet.signature,
    evidenceSignature: `ev:${candidateSet.signature}:${agreedIdentity.id}#${agreedIdentity.generation}`,
    validityWindowMs: windowMs,
    dependencyKeys: deps,
    numericalPolicy: NUMERICAL_POLICY_VERSION
  };
}
