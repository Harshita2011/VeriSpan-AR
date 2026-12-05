import type {
  CandidateSet,
  HalfOpenRect,
  ScenePatchKind,
  ViewportSpec
} from "@verispan/schema";
import { createHalfOpenRect } from "../geometry/coordinates";

export interface SourcePatchRegion {
  readonly kind: ScenePatchKind;
  readonly frameId: string;
  /** Source rectangle before patch (absent for insert). */
  readonly oldSourceRect?: HalfOpenRect;
  /** Source rectangle after patch (absent for delete). */
  readonly newSourceRect?: HalfOpenRect;
  /** Explicit flag for global parameter changes (pose, viewport, filter/transform change). */
  readonly forceGlobal?: boolean;
}

export interface DirtyInfluenceResult {
  readonly globalRebuildRequired: boolean;
  readonly reason: string;
  readonly dirtyDisplayRects: readonly HalfOpenRect[];
  readonly boundingDisplayRect: HalfOpenRect | null;
  readonly dirtyDisplayAreaPx: number;
  readonly viewportAreaPx: number;
  readonly dirtyFraction: number;
}

function mergeBoundingRects(a: HalfOpenRect | null, b: HalfOpenRect): HalfOpenRect {
  if (!a) return b;
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1)
  };
}

function clipRectToViewport(rect: HalfOpenRect, viewport: ViewportSpec): HalfOpenRect | null {
  const x0 = Math.max(0, Math.min(viewport.width, rect.x0));
  const y0 = Math.max(0, Math.min(viewport.height, rect.y0));
  const x1 = Math.max(0, Math.min(viewport.width, rect.x1));
  const y1 = Math.max(0, Math.min(viewport.height, rect.y1));
  if (x1 <= x0 || y1 <= y0) return null;
  const checked = createHalfOpenRect(x0, y0, x1, y1);
  return checked.ok ? checked.value : null;
}

/**
 * Computes conservative outward-rounded display dirty bounds from old/new source patches
 * across both prior and updated CandidateSets (C40). Guarantees zero false negatives;
 * falls back cleanly to full-viewport global update on unsupported warps, filter changes,
 * viewport mismatch, or global invalidations.
 */
export function computeDirtyDisplayBounds(params: {
  readonly viewport: ViewportSpec;
  readonly patches: readonly SourcePatchRegion[];
  readonly prevCandidateSet?: CandidateSet;
  readonly nextCandidateSet: CandidateSet;
}): DirtyInfluenceResult {
  const { viewport, patches, prevCandidateSet, nextCandidateSet } = params;
  const viewportAreaPx = viewport.width * viewport.height;
  const fullRect: HalfOpenRect = { x0: 0, y0: 0, x1: viewport.width, y1: viewport.height };

  const globalFallback = (reason: string): DirtyInfluenceResult => ({
    globalRebuildRequired: true,
    reason,
    dirtyDisplayRects: [fullRect],
    boundingDisplayRect: fullRect,
    dirtyDisplayAreaPx: viewportAreaPx,
    viewportAreaPx,
    dirtyFraction: 1
  });

  if (!nextCandidateSet.complete) {
    return globalFallback("next candidate set incomplete");
  }
  if (
    prevCandidateSet &&
    (prevCandidateSet.poseEpoch !== nextCandidateSet.poseEpoch ||
      prevCandidateSet.viewportEpoch !== nextCandidateSet.viewportEpoch ||
      prevCandidateSet.taskEpoch !== nextCandidateSet.taskEpoch)
  ) {
    return globalFallback("global pose/viewport/task epoch changed");
  }

  for (const patch of patches) {
    if (patch.forceGlobal) {
      return globalFallback(`global patch kind: ${patch.kind}`);
    }
  }

  const candidateSets = prevCandidateSet ? [prevCandidateSet, nextCandidateSet] : [nextCandidateSet];
  for (const cs of candidateSets) {
    for (const c of cs.candidates) {
      if (
        !c.complete ||
        (c.transformModel.kind !== "integer_shift" &&
          c.transformModel.kind !== "fractional_translation") ||
        !Number.isFinite(c.transformModel.dx) ||
        !Number.isFinite(c.transformModel.dy) ||
        !Number.isFinite(c.filterSupport.radiusPx) ||
        c.filterSupport.radiusPx < 0
      ) {
        return globalFallback("unsupported or invalid candidate geometry/filter");
      }
    }
  }

  const rects: HalfOpenRect[] = [];
  let bounding: HalfOpenRect | null = null;

  for (const patch of patches) {
    const srcBoxes: HalfOpenRect[] = [];
    if (patch.oldSourceRect) srcBoxes.push(patch.oldSourceRect);
    if (patch.newSourceRect) srcBoxes.push(patch.newSourceRect);

    for (const srcRect of srcBoxes) {
      for (const cs of candidateSets) {
        for (const cand of cs.candidates) {
          if (!cand.sourceFrameIds.includes(patch.frameId)) {
            continue;
          }
          const dx = cand.transformModel.dx;
          const dy = cand.transformModel.dy;
          const r = cand.filterSupport.radiusPx;

          // Forward display hull enclosing every display pixel whose inverse footprint overlaps srcRect
          const rawX0 = Math.floor(srcRect.x0 + dx - r);
          const rawY0 = Math.floor(srcRect.y0 + dy - r);
          const rawX1 = Math.ceil(srcRect.x1 + dx + r);
          const rawY1 = Math.ceil(srcRect.y1 + dy + r);

          const clipped = clipRectToViewport(
            { x0: rawX0, y0: rawY0, x1: rawX1, y1: rawY1 },
            viewport
          );
          if (clipped) {
            rects.push(clipped);
            bounding = mergeBoundingRects(bounding, clipped);
          }
        }
      }
    }
  }

  // Exact unique pixel area covered across dirty rectangles (bounded sweep/grid mark or bounding area)
  let dirtyAreaPx = 0;
  if (bounding) {
    if (rects.length === 1) {
      dirtyAreaPx = (bounding.x1 - bounding.x0) * (bounding.y1 - bounding.y0);
    } else if (viewportAreaPx <= 640 * 480) {
      const bw = bounding.x1 - bounding.x0;
      const bh = bounding.y1 - bounding.y0;
      const mask = new Uint8Array(bw * bh);
      for (const r of rects) {
        for (let y = r.y0; y < r.y1; y += 1) {
          const rowOff = (y - bounding.y0) * bw;
          for (let x = r.x0; x < r.x1; x += 1) {
            const idx = rowOff + (x - bounding.x0);
            if (mask[idx] === 0) {
              mask[idx] = 1;
              dirtyAreaPx += 1;
            }
          }
        }
      }
    } else {
      dirtyAreaPx = Math.min(
        viewportAreaPx,
        (bounding.x1 - bounding.x0) * (bounding.y1 - bounding.y0)
      );
    }
  }

  return {
    globalRebuildRequired: false,
    reason: rects.length > 0 ? "local_source_patch" : "no_dirty_display_intersection",
    dirtyDisplayRects: rects,
    boundingDisplayRect: bounding,
    dirtyDisplayAreaPx: dirtyAreaPx,
    viewportAreaPx,
    dirtyFraction: viewportAreaPx > 0 ? dirtyAreaPx / viewportAreaPx : 0
  };
}
