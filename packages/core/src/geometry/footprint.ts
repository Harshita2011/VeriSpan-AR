import type {
  HalfOpenRect,
  NonAcceptReasonCode,
  PresentationCandidate
} from "@verispan/schema";
import { createHalfOpenRect, encloseBoundsOutward, rectContainsPoint } from "./coordinates";

export interface ConservativeFootprintResult {
  readonly ok: true;
  /** Outward-rounded half-open integer source rectangle [sx0, sx1) x [sy0, sy1). */
  readonly sourceRect: HalfOpenRect;
  /** True if the display tile extends outside candidate clippingRect or viewport. */
  readonly clippedDisplayOutOfBounds: boolean;
}

export interface ConservativeFootprintFailure {
  readonly ok: false;
  readonly reason: NonAcceptReasonCode;
  readonly detail: string;
}

export type FootprintComputation = ConservativeFootprintResult | ConservativeFootprintFailure;

/**
 * Computes conservative inverse source footprint F_p(Q) for a half-open display tile Q
 * under finite supported translation (integer_shift or fractional_translation) and
 * finite non-negative filter radius. Unsupported rotations/affine warps fail closed (C21, S11).
 */
export function computeInverseSourceFootprint(
  displayTile: HalfOpenRect,
  candidate: PresentationCandidate
): FootprintComputation {
  if (!candidate.complete) {
    return { ok: false, reason: "UNKNOWN_PRESENTATION", detail: "Candidate incomplete" };
  }

  const tileCheck = createHalfOpenRect(
    displayTile.x0,
    displayTile.y0,
    displayTile.x1,
    displayTile.y1
  );
  if (!tileCheck.ok) {
    return { ok: false, reason: tileCheck.reason, detail: tileCheck.detail };
  }
  if (displayTile.x1 <= displayTile.x0 || displayTile.y1 <= displayTile.y0) {
    return { ok: false, reason: "INVALID_COORDINATE", detail: "Display tile must be non-empty" };
  }

  const tm = candidate.transformModel;
  if (tm.kind !== "integer_shift" && tm.kind !== "fractional_translation") {
    return {
      ok: false,
      reason: "UNSUPPORTED_GEOMETRY",
      detail: `Unsupported transformModel kind: ${tm.kind}`
    };
  }
  if (!Number.isFinite(tm.dx) || !Number.isFinite(tm.dy)) {
    return { ok: false, reason: "INVALID_COORDINATE", detail: "Non-finite translation" };
  }
  if (tm.kind === "integer_shift" && (!Number.isInteger(tm.dx) || !Number.isInteger(tm.dy))) {
    return {
      ok: false,
      reason: "INVALID_COORDINATE",
      detail: `integer_shift requires integer dx/dy, got (${tm.dx}, ${tm.dy})`
    };
  }

  const fs = candidate.filterSupport;
  if (fs.kind !== "nearest" && fs.kind !== "bilinear" && fs.kind !== "custom") {
    return {
      ok: false,
      reason: "UNSUPPORTED_GEOMETRY",
      detail: `Unsupported filterSupport kind: ${fs.kind}`
    };
  }
  if (!Number.isFinite(fs.radiusPx) || fs.radiusPx < 0) {
    return {
      ok: false,
      reason: "INVALID_COORDINATE",
      detail: `Invalid filter radiusPx: ${fs.radiusPx}`
    };
  }

  // Check display tile clipping containment (center/half-open extent against clippingRect and viewport).
  const clip = candidate.clippingRect;
  const vp = candidate.viewport;
  const clippedDisplayOutOfBounds =
    displayTile.x0 < clip.x0 ||
    displayTile.y0 < clip.y0 ||
    displayTile.x1 > clip.x1 ||
    displayTile.y1 > clip.y1 ||
    displayTile.x0 < 0 ||
    displayTile.y0 < 0 ||
    displayTile.x1 > vp.width ||
    displayTile.y1 > vp.height;

  const r = fs.radiusPx;
  const minSx = displayTile.x0 - tm.dx - r;
  const maxSx = displayTile.x1 - tm.dx + r;
  const minSy = displayTile.y0 - tm.dy - r;
  const maxSy = displayTile.y1 - tm.dy + r;

  const outward = encloseBoundsOutward(minSx, minSy, maxSx, maxSy);
  if (!outward.ok) {
    return { ok: false, reason: outward.reason, detail: outward.detail };
  }

  return {
    ok: true,
    sourceRect: outward.value,
    clippedDisplayOutOfBounds
  };
}

/**
 * Enumerates every integer source pixel (sx, sy) whose unit pixel square [sx, sx+1) x [sy, sy+1)
 * overlaps the continuous inverse footprint of a single integer display pixel (qx, qy).
 */
export function enumeratePixelCandidateSupport(
  queryX: number,
  queryY: number,
  candidate: PresentationCandidate
):
  | { readonly ok: true; readonly coords: ReadonlyArray<readonly [number, number]> }
  | { readonly ok: false; readonly reason: NonAcceptReasonCode; readonly detail: string } {
  if (!Number.isInteger(queryX) || !Number.isInteger(queryY)) {
    return { ok: false, reason: "INVALID_COORDINATE", detail: "Query pixel indices must be integers" };
  }
  const cx = queryX + 0.5;
  const cy = queryY + 0.5;
  const clip = candidate.clippingRect;
  const vp = candidate.viewport;

  if (
    queryX < 0 ||
    queryX >= vp.width ||
    queryY < 0 ||
    queryY >= vp.height ||
    !rectContainsPoint(clip, cx, cy)
  ) {
    return {
      ok: false,
      reason: "INVALID_COORDINATE",
      detail: `Display pixel (${queryX}, ${queryY}) clipped or outside viewport`
    };
  }

  const tile: HalfOpenRect = {
    x0: queryX,
    y0: queryY,
    x1: queryX + 1,
    y1: queryY + 1
  };
  const fp = computeInverseSourceFootprint(tile, candidate);
  if (!fp.ok) return fp;

  const tm = candidate.transformModel;
  const r = candidate.filterSupport.radiusPx;

  if (tm.kind === "integer_shift" && r === 0) {
    return { ok: true, coords: [[queryX - tm.dx, queryY - tm.dy]] };
  }

  const minSx = queryX - tm.dx - r;
  const maxSx = queryX + 1 - tm.dx + r;
  const minSy = queryY - tm.dy - r;
  const maxSy = queryY + 1 - tm.dy + r;

  const coords: Array<readonly [number, number]> = [];
  for (let sy = fp.sourceRect.y0; sy < fp.sourceRect.y1; sy += 1) {
    for (let sx = fp.sourceRect.x0; sx < fp.sourceRect.x1; sx += 1) {
      if (sx + 1 > minSx && sx < maxSx && sy + 1 > minSy && sy < maxSy) {
        coords.push([sx, sy]);
      }
    }
  }

  if (coords.length === 0) {
    return { ok: false, reason: "UNKNOWN_PRESENTATION", detail: "Empty candidate support" };
  }
  return { ok: true, coords };
}
