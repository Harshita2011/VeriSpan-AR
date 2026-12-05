import type {
  CandidateSet,
  CommitOutcome,
  NonAcceptReasonCode,
  ObjectIdentity,
  ReasonCode,
  ViewportSpec
} from "@verispan/schema";
import type { MonotonicMs } from "../geometry/time";
import type { ImmutableFrameStore } from "../presentation/frameStore";
import { evaluateExactConsensusAtPixel } from "../presentation/exact";

export const MAX_EXACT_MAP_PIXELS = 1920 * 1080;
export const MAX_EXACT_MAP_CANDIDATES = 64;

export interface ExactPixelMap {
  readonly viewport: ViewportSpec;
  readonly candidateSignature: string;
  readonly entries: readonly ObjectIdentity[];
  /** 0 = DEFER/REJECT, >= 1 = entries[slot - 1]. */
  readonly acceptedSlots: Int32Array;
  readonly reasonTable: readonly ReasonCode[];
  readonly reasonIndices: Uint8Array;
  readonly memoryBytes: number;
  readonly buildMs: number;
  readonly certifiedPixels: number;
}

export interface PixelMapBuildError {
  readonly ok: false;
  readonly reason: NonAcceptReasonCode;
  readonly detail: string;
}

export type PixelMapBuildResult =
  | { readonly ok: true; readonly map: ExactPixelMap }
  | PixelMapBuildError;

/**
 * Builds an exact pixel-by-pixel consensus map over the full viewport using
 * typed arrays and bounded dimensions/candidate counts (C23).
 */
export function buildExactConsensusPixelMap(
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  viewport: ViewportSpec,
  options?: {
    readonly nowMs?: MonotonicMs;
    readonly maxPixels?: number;
    readonly maxCandidates?: number;
  }
): PixelMapBuildResult {
  const t0 = performance.now();
  const maxPixels = options?.maxPixels ?? MAX_EXACT_MAP_PIXELS;
  const maxCandidates = options?.maxCandidates ?? MAX_EXACT_MAP_CANDIDATES;

  if (!Number.isInteger(viewport.width) || !Number.isInteger(viewport.height) || viewport.width <= 0 || viewport.height <= 0) {
    return { ok: false, reason: "INVALID_COORDINATE", detail: "Invalid viewport dimensions" };
  }
  const totalPixels = viewport.width * viewport.height;
  if (totalPixels > maxPixels) {
    return {
      ok: false,
      reason: "DEADLINE",
      detail: `Viewport pixel count ${totalPixels} exceeds bound ${maxPixels}`
    };
  }
  if (candidateSet.candidates.length > maxCandidates) {
    return {
      ok: false,
      reason: "DEADLINE",
      detail: `Candidate count ${candidateSet.candidates.length} exceeds bound ${maxCandidates}`
    };
  }

  const acceptedSlots = new Int32Array(totalPixels);
  const reasonIndices = new Uint8Array(totalPixels);
  const entries: ObjectIdentity[] = [];
  const entryMap = new Map<string, number>();
  const reasonTable: ReasonCode[] = [];
  const reasonMap = new Map<ReasonCode, number>();

  const getReasonIdx = (reason: ReasonCode): number => {
    const existing = reasonMap.get(reason);
    if (existing !== undefined) return existing;
    const idx = reasonTable.length;
    reasonTable.push(reason);
    reasonMap.set(reason, idx);
    return idx;
  };

  let certifiedPixels = 0;

  for (let y = 0; y < viewport.height; y += 1) {
    for (let x = 0; x < viewport.width; x += 1) {
      const flat = y * viewport.width + x;
      const decision = evaluateExactConsensusAtPixel(store, candidateSet, x, y, {
        ...(options?.nowMs !== undefined ? { nowMs: options.nowMs } : {})
      });
      reasonIndices[flat] = getReasonIdx(decision.reason);
      if (decision.outcome === "ACCEPT" && decision.identity) {
        const key = `${decision.identity.id}#${decision.identity.generation}`;
        let slot = entryMap.get(key);
        if (!slot) {
          entries.push(decision.identity);
          slot = entries.length;
          entryMap.set(key, slot);
        }
        acceptedSlots[flat] = slot;
        certifiedPixels += 1;
      } else {
        acceptedSlots[flat] = 0;
      }
    }
  }

  const buildMs = Math.max(0, performance.now() - t0);
  const memoryBytes = acceptedSlots.byteLength + reasonIndices.byteLength;

  return {
    ok: true,
    map: {
      viewport,
      candidateSignature: candidateSet.signature,
      entries,
      acceptedSlots,
      reasonTable,
      reasonIndices,
      memoryBytes,
      buildMs,
      certifiedPixels
    }
  };
}

export function queryExactConsensusPixelMap(
  map: ExactPixelMap,
  x: number,
  y: number
): {
  readonly outcome: Exclude<CommitOutcome, "REJECT"> | "REJECT";
  readonly reason: ReasonCode;
  readonly identity?: ObjectIdentity;
} {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= map.viewport.width || y < 0 || y >= map.viewport.height) {
    return { outcome: "REJECT", reason: "INVALID_COORDINATE" };
  }
  const flat = y * map.viewport.width + x;
  const slot = map.acceptedSlots[flat]!;
  const reason = map.reasonTable[map.reasonIndices[flat]!] ?? "INTERNAL_ERROR";
  if (slot >= 1) {
    const id = map.entries[slot - 1];
    if (id) {
      return { outcome: "ACCEPT", reason, identity: id };
    }
  }
  return { outcome: "DEFER", reason };
}
