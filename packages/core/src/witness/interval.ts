import type { HalfOpenRect, NonAcceptReasonCode } from "@verispan/schema";
import { intersectHalfOpenRects } from "../geometry/coordinates";

export interface ContinuousBoxSegment {
  readonly boxId: string;
  readonly generation: number;
  readonly category: "SELECTABLE" | "BLOCKER";
  readonly eligible: boolean;
  readonly permitted: boolean;
  readonly tStartMs: number;
  readonly tEndMs: number;
  readonly x0Start: number;
  readonly y0Start: number;
  readonly width: number;
  readonly height: number;
  readonly vx: number;
  readonly vy: number;
  readonly depthMeters: number;
}

export interface IntervalCertificateResult {
  readonly certified: boolean;
  readonly reason: NonAcceptReasonCode | "INTERVAL_CERTIFIED";
  readonly targetId?: string;
  readonly generation?: number;
  readonly guaranteedInnerRect?: HalfOpenRect;
}

function boxAt(seg: ContinuousBoxSegment, t: number): HalfOpenRect {
  const dt = t - seg.tStartMs;
  const x0 = seg.x0Start + seg.vx * dt;
  const y0 = seg.y0Start + seg.vy * dt;
  return { x0, y0, x1: x0 + seg.width, y1: y0 + seg.height };
}

function unionRects(a: HalfOpenRect, b: HalfOpenRect): HalfOpenRect {
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1)
  };
}

function tileInsideRect(tile: HalfOpenRect, container: HalfOpenRect): boolean {
  return (
    tile.x0 >= container.x0 &&
    tile.y0 >= container.y0 &&
    tile.x1 <= container.x1 &&
    tile.y1 <= container.y1
  );
}

/**
 * Computes a restricted continuous tile certificate over [t0Ms, t1Ms] for fixed
 * orthographic opaque boxes (C30, S12).
 * - Intersects target projections over each elementary segment.
 * - Encloses each blocker's swept hull and enforces strict depth separation.
 * - Rejects uncovered time gaps or permission revocations.
 */
export function evaluateContinuousTileCertificate(
  segments: readonly ContinuousBoxSegment[],
  tile: HalfOpenRect,
  targetId: string,
  expectedGeneration: number,
  t0Ms: number,
  t1Ms: number,
  depthToleranceMeters = 1e-6
): IntervalCertificateResult {
  if (
    !Number.isFinite(t0Ms) ||
    !Number.isFinite(t1Ms) ||
    t1Ms < t0Ms ||
    tile.x1 <= tile.x0 ||
    tile.y1 <= tile.y0
  ) {
    return { certified: false, reason: "INVALID_COORDINATE" };
  }

  const bps = new Set<number>([t0Ms, t1Ms]);
  for (const s of segments) {
    if (s.tStartMs >= t0Ms && s.tStartMs <= t1Ms) bps.add(s.tStartMs);
    if (s.tEndMs >= t0Ms && s.tEndMs <= t1Ms) bps.add(s.tEndMs);
  }
  const sorted = [...bps].sort((a, b) => a - b);

  if (sorted.length === 1) {
    sorted.push(sorted[0]!);
  }

  let innerAccum: HalfOpenRect | null = null;

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;

    const activeTargets = segments.filter(
      (s) => s.boxId === targetId && s.tStartMs <= a && b <= s.tEndMs
    );
    if (activeTargets.length !== 1) {
      return { certified: false, reason: "EVENT_GAP" };
    }
    const target = activeTargets[0]!;
    if (target.generation !== expectedGeneration) {
      return { certified: false, reason: "GENERATION_MISMATCH" };
    }
    if (!target.eligible || !target.permitted || target.category !== "SELECTABLE") {
      return { certified: false, reason: "PERMISSION_DENIED" };
    }

    // Inner projection across linear segment [a, b] = intersection of endpoint boxes.
    const innerSeg = intersectHalfOpenRects(boxAt(target, a), boxAt(target, b));
    if (!innerSeg || !tileInsideRect(tile, innerSeg)) {
      return { certified: false, reason: "CANDIDATE_CONFLICT" };
    }
    innerAccum = innerAccum ? intersectHalfOpenRects(innerAccum, innerSeg) : innerSeg;
    if (!innerAccum) {
      return { certified: false, reason: "CANDIDATE_CONFLICT" };
    }

    // Check blocker swept bounding hulls over [a, b].
    for (const blk of segments) {
      if (blk.boxId === targetId) continue;
      if (blk.tStartMs <= a && b <= blk.tEndMs) {
        const sweptHull = unionRects(boxAt(blk, a), boxAt(blk, b));
        if (intersectHalfOpenRects(tile, sweptHull) !== null) {
          if (blk.depthMeters <= target.depthMeters + depthToleranceMeters) {
            return { certified: false, reason: "CANDIDATE_CONFLICT" };
          }
        }
      }
    }
  }

  return {
    certified: true,
    reason: "INTERVAL_CERTIFIED",
    targetId,
    generation: expectedGeneration,
    ...(innerAccum ? { guaranteedInnerRect: innerAccum } : {})
  };
}

/**
 * Whole-object invalidation baseline comparator: rejects the entire target if any
 * swept blocker overlaps the target's swept bounding box at equal or nearer depth.
 */
export function evaluateWholeObjectIntervalBaseline(
  segments: readonly ContinuousBoxSegment[],
  targetId: string,
  expectedGeneration: number,
  t0Ms: number,
  t1Ms: number,
  depthToleranceMeters = 1e-6
): IntervalCertificateResult {
  const targetSegs = segments.filter(
    (s) => s.boxId === targetId && s.tEndMs >= t0Ms && s.tStartMs <= t1Ms
  );
  if (targetSegs.length === 0) {
    return { certified: false, reason: "EVENT_GAP" };
  }
  const first = targetSegs[0]!;
  let fullTargetRect = boxAt(first, Math.max(t0Ms, first.tStartMs));
  for (const s of targetSegs) {
    if (s.generation !== expectedGeneration) return { certified: false, reason: "GENERATION_MISMATCH" };
    if (!s.eligible || !s.permitted) return { certified: false, reason: "PERMISSION_DENIED" };
    fullTargetRect = unionRects(
      fullTargetRect,
      unionRects(boxAt(s, Math.max(t0Ms, s.tStartMs)), boxAt(s, Math.min(t1Ms, s.tEndMs)))
    );
  }

  for (const blk of segments) {
    if (blk.boxId === targetId) continue;
    if (blk.tEndMs >= t0Ms && blk.tStartMs <= t1Ms) {
      const a = Math.max(t0Ms, blk.tStartMs);
      const b = Math.min(t1Ms, blk.tEndMs);
      const blkHull = unionRects(boxAt(blk, a), boxAt(blk, b));
      if (intersectHalfOpenRects(fullTargetRect, blkHull) !== null) {
        if (blk.depthMeters <= first.depthMeters + depthToleranceMeters) {
          return { certified: false, reason: "CANDIDATE_CONFLICT" };
        }
      }
    }
  }

  return {
    certified: true,
    reason: "INTERVAL_CERTIFIED",
    targetId,
    generation: expectedGeneration,
    guaranteedInnerRect: fullTargetRect
  };
}
