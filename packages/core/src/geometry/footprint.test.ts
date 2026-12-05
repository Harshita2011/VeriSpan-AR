import type { PresentationCandidate } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { computeInverseSourceFootprint, enumeratePixelCandidateSupport } from "./footprint";

function makeCand(overrides: Partial<PresentationCandidate> = {}): PresentationCandidate {
  return {
    candidateId: "c1",
    sourceFrameIds: ["f1"],
    transformModel: { kind: "integer_shift", dx: 0, dy: 0 },
    filterSupport: { kind: "nearest", radiusPx: 0 },
    clippingRect: { x0: 0, y0: 0, x1: 10, y1: 10 },
    viewport: { width: 10, height: 10, dpr: 1 },
    timingWindowMs: { startMs: 0, endMs: 16 },
    layerOrder: ["panel"],
    complete: true,
    provenance: "simulated",
    ...overrides
  };
}

describe("C21 Fractional Support & Conservative Bounds", () => {
  it("computes exact integer and outward-rounded fractional footprints", () => {
    const exactInt = computeInverseSourceFootprint(
      { x0: 2, y0: 3, x1: 4, y1: 5 },
      makeCand({ transformModel: { kind: "integer_shift", dx: 1, dy: -1 } })
    );
    expect(exactInt).toEqual({
      ok: true,
      sourceRect: { x0: 1, y0: 4, x1: 3, y1: 6 },
      clippedDisplayOutOfBounds: false
    });

    // Fractional translation dx=0.25, dy=0.5 with nearest filter rounds outward
    const frac = computeInverseSourceFootprint(
      { x0: 2, y0: 3, x1: 3, y1: 4 },
      makeCand({ transformModel: { kind: "fractional_translation", dx: 0.25, dy: 0.5 } })
    );
    expect(frac).toEqual({
      ok: true,
      sourceRect: { x0: 1, y0: 2, x1: 3, y1: 4 },
      clippedDisplayOutOfBounds: false
    });

    // Bilinear radius=1 expands support conservatively outward
    const bilinear = computeInverseSourceFootprint(
      { x0: 3, y0: 3, x1: 4, y1: 4 },
      makeCand({
        transformModel: { kind: "fractional_translation", dx: 0.25, dy: 0.25 },
        filterSupport: { kind: "bilinear", radiusPx: 1 }
      })
    );
    expect(bilinear.ok).toBe(true);
    if (bilinear.ok) {
      expect(bilinear.sourceRect).toEqual({ x0: 1, y0: 1, x1: 5, y1: 5 });
    }
  });

  it("flags clipping boundaries and fails closed on unsupported affine transforms", () => {
    const clipped = computeInverseSourceFootprint(
      { x0: 0, y0: 0, x1: 2, y1: 2 },
      makeCand({ clippingRect: { x0: 1, y0: 0, x1: 10, y1: 10 } })
    );
    expect(clipped.ok).toBe(true);
    if (clipped.ok) {
      expect(clipped.clippedDisplayOutOfBounds).toBe(true);
    }

    const affine = computeInverseSourceFootprint(
      { x0: 1, y0: 1, x1: 2, y1: 2 },
      makeCand({ transformModel: { kind: "affine_unsupported", dx: 0, dy: 0 } })
    );
    expect(affine.ok).toBe(false);
    if (!affine.ok) expect(affine.reason).toBe("UNSUPPORTED_GEOMETRY");

    // Enumerated pixel support matches fractional boundary
    const support = enumeratePixelCandidateSupport(
      2,
      2,
      makeCand({
        transformModel: { kind: "fractional_translation", dx: 0.5, dy: 0.0 },
        filterSupport: { kind: "nearest", radiusPx: 0 }
      })
    );
    expect(support).toEqual({
      ok: true,
      coords: [
        [1, 2],
        [2, 2]
      ]
    });
  });
});
