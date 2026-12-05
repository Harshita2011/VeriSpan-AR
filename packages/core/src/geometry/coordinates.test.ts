import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  bufferPixelToCss,
  bufferPixelToNormalized,
  clientToLocalCss,
  clipRectToViewport,
  computeBackingViewport,
  createHalfOpenRect,
  cssToBufferPixel,
  cssToNormalized,
  encloseBoundsOutward,
  intersectHalfOpenRects,
  makeCssPoint,
  makeNormalizedPoint,
  makePixelPoint,
  normalizedToBufferPixel,
  pixelCenter,
  pixelPointToIndex,
  rectContainsPixelCenter,
  rectContainsPoint,
  validatePositiveCameraDepth
} from "./coordinates";

describe("C05 Coordinate Primitives — Exact Fixtures", () => {
  const vp1 = { width: 640, height: 480, dpr: 1 };
  const vp2 = { width: 1280, height: 960, dpr: 2 };
  const cssRect = { left: 100, top: 64, width: 640, height: 480 };

  it("computes pixel centers and half-open corner membership accurately", () => {
    const topLeft = pixelCenter(0, 0, vp1);
    expect(topLeft).toEqual({ ok: true, value: { kind: "pixel", x: 0.5, y: 0.5 } });

    const bottomRight = pixelCenter(639, 479, vp1);
    expect(bottomRight).toEqual({ ok: true, value: { kind: "pixel", x: 639.5, y: 479.5 } });

    // Out-of-bounds half-open boundary pixels fail closed
    expect(pixelCenter(640, 0, vp1).ok).toBe(false);
    expect(pixelCenter(0, 480, vp1).ok).toBe(false);
    expect(pixelCenter(-1, 0, vp1).ok).toBe(false);
    expect(pixelCenter(0.5, 0, vp1).ok).toBe(false);
  });

  it("maps fractional pixel positions and rejects half-open upper edges", () => {
    expect(pixelPointToIndex({ kind: "pixel", x: 0, y: 0 }, vp1)).toEqual({
      ok: true,
      value: { col: 0, row: 0 }
    });
    expect(pixelPointToIndex({ kind: "pixel", x: 0.999, y: 1.0 }, vp1)).toEqual({
      ok: true,
      value: { col: 0, row: 1 }
    });
    expect(pixelPointToIndex({ kind: "pixel", x: 639.999, y: 479.999 }, vp1)).toEqual({
      ok: true,
      value: { col: 639, row: 479 }
    });

    // Exact upper boundaries excluded by [0, width) x [0, height)
    expect(pixelPointToIndex({ kind: "pixel", x: 640, y: 10 }, vp1).ok).toBe(false);
    expect(pixelPointToIndex({ kind: "pixel", x: 10, y: 480 }, vp1).ok).toBe(false);
    expect(pixelPointToIndex({ kind: "pixel", x: -0.001, y: 10 }, vp1).ok).toBe(false);
  });

  it("maps client CSS coordinates across DPR=1, DPR=2, and resize", () => {
    const local = clientToLocalCss(420, 304, cssRect);
    expect(local).toEqual({ ok: true, value: { kind: "css", x: 320, y: 240 } });
    if (!local.ok) return;

    const pxDpr1 = cssToBufferPixel(local.value, cssRect, vp1);
    expect(pxDpr1).toEqual({ ok: true, value: { kind: "pixel", x: 320, y: 240 } });

    const pxDpr2 = cssToBufferPixel(local.value, cssRect, vp2);
    expect(pxDpr2).toEqual({ ok: true, value: { kind: "pixel", x: 640, y: 480 } });

    // Backing viewport calculation at DPR 1 & 2
    expect(computeBackingViewport(640, 480, 1)).toEqual({ ok: true, value: vp1 });
    expect(computeBackingViewport(640, 480, 2)).toEqual({ ok: true, value: vp2 });

    // Resize: point at (639, 479) is valid at 640x480, invalid after shrinking to 320x240
    const shrunk = { width: 320, height: 240, dpr: 1 };
    expect(pixelPointToIndex({ kind: "pixel", x: 500, y: 400 }, vp1).ok).toBe(true);
    expect(pixelPointToIndex({ kind: "pixel", x: 500, y: 400 }, shrunk).ok).toBe(false);
  });

  it("enforces half-open rectangle containment, intersection, clipping, and outward rounding", () => {
    const rectRes = createHalfOpenRect(10, 20, 30, 40);
    expect(rectRes.ok).toBe(true);
    if (!rectRes.ok) return;
    const r = rectRes.value;

    expect(rectContainsPoint(r, 10, 20)).toBe(true);
    expect(rectContainsPoint(r, 29.99, 39.99)).toBe(true);
    expect(rectContainsPoint(r, 30, 20)).toBe(false);
    expect(rectContainsPoint(r, 10, 40)).toBe(false);
    expect(rectContainsPixelCenter(r, 10, 20)).toBe(true);
    expect(rectContainsPixelCenter(r, 30, 20)).toBe(false);

    const clipped = clipRectToViewport({ x0: -5, y0: 470, x1: 12, y1: 490 }, vp1);
    expect(clipped).toEqual({ ok: true, value: { x0: 0, y0: 470, x1: 12, y1: 480 } });

    const disjoint = clipRectToViewport({ x0: 700, y0: 0, x1: 720, y1: 10 }, vp1);
    expect(disjoint).toEqual({ ok: true, value: null });

    const outward = encloseBoundsOutward(10.2, 5.9, 12.1, 6.0);
    expect(outward).toEqual({ ok: true, value: { x0: 10, y0: 5, x1: 13, y1: 6 } });
  });

  it("fails closed on invalid inputs (NaN, Infinity, negative, zero dimensions, non-positive depth)", () => {
    expect(makeNormalizedPoint(Number.NaN, 0.5).ok).toBe(false);
    expect(makeNormalizedPoint(1, 0.5).ok).toBe(false);
    expect(makeNormalizedPoint(-0.1, 0.5).ok).toBe(false);
    expect(makeCssPoint(Number.POSITIVE_INFINITY, 1).ok).toBe(false);
    expect(makePixelPoint(0, Number.NEGATIVE_INFINITY).ok).toBe(false);
    expect(computeBackingViewport(0, 480, 1).ok).toBe(false);
    expect(computeBackingViewport(640, 480, 0).ok).toBe(false);
    expect(computeBackingViewport(640, 480, -2).ok).toBe(false);
    expect(createHalfOpenRect(10, 10, 5, 20).ok).toBe(false);
    expect(validatePositiveCameraDepth(0.5)).toEqual({ ok: true, value: 0.5 });
    expect(validatePositiveCameraDepth(0).ok).toBe(false);
    expect(validatePositiveCameraDepth(-1.2).ok).toBe(false);
    expect(validatePositiveCameraDepth(Number.NaN).ok).toBe(false);
  });
});

describe("C05 Coordinate Primitives — Property Tests", () => {
  it("round-trips pixel centers through normalized coordinates for DPR 1 and 2", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 16, max: 1920 }),
        fc.integer({ min: 16, max: 1080 }),
        fc.constantFrom(1, 2),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        (width, height, dpr, rx, ry) => {
          const viewport = { width, height, dpr };
          const col = Math.floor(rx * width);
          const row = Math.floor(ry * height);
          const center = pixelCenter(col, row, viewport);
          expect(center.ok).toBe(true);
          if (!center.ok) return;

          const norm = bufferPixelToNormalized(center.value, viewport);
          expect(norm.ok).toBe(true);
          if (!norm.ok) return;

          const backPixel = normalizedToBufferPixel(norm.value, viewport);
          expect(backPixel.ok).toBe(true);
          if (!backPixel.ok) return;

          expect(backPixel.value.x).toBeCloseTo(center.value.x, 8);
          expect(backPixel.value.y).toBeCloseTo(center.value.y, 8);

          const backIdx = pixelPointToIndex(backPixel.value, viewport);
          expect(backIdx).toEqual({ ok: true, value: { col, row } });
        }
      ),
      { numRuns: 200 }
    );
  });

  it("round-trips CSS coordinates <-> buffer pixels across offset rects and resizes", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 32, max: 1280 }),
        fc.integer({ min: 32, max: 720 }),
        fc.constantFrom(1, 2),
        fc.double({ min: -200, max: 200, noNaN: true }),
        fc.double({ min: -200, max: 200, noNaN: true }),
        fc.double({ min: 0.001, max: 0.999, noNaN: true }),
        fc.double({ min: 0.001, max: 0.999, noNaN: true }),
        (cssW, cssH, dpr, left, top, fx, fy) => {
          const cssRect = { left, top, width: cssW, height: cssH };
          const vp = computeBackingViewport(cssW, cssH, dpr);
          expect(vp.ok).toBe(true);
          if (!vp.ok) return;

          const localX = fx * cssW;
          const localY = fy * cssH;
          const client = clientToLocalCss(left + localX, top + localY, cssRect);
          expect(client.ok).toBe(true);
          if (!client.ok) return;

          const norm = cssToNormalized(client.value, cssRect);
          expect(norm.ok).toBe(true);
          const px = cssToBufferPixel(client.value, cssRect, vp.value);
          expect(px.ok).toBe(true);
          if (!px.ok) return;

          const backCss = bufferPixelToCss(px.value, cssRect, vp.value);
          expect(backCss.ok).toBe(true);
          if (!backCss.ok) return;

          expect(backCss.value.x).toBeCloseTo(localX, 6);
          expect(backCss.value.y).toBeCloseTo(localY, 6);
        }
      ),
      { numRuns: 200 }
    );
  });

  it("matches point-membership across half-open rectangle intersections and outward enclosure", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: -50, max: 50 }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 1, max: 40 }),
        fc.double({ min: -60, max: 100, noNaN: true }),
        fc.double({ min: -60, max: 100, noNaN: true }),
        (ax0, ay0, aw, ah, bx0, by0, bw, bh, px, py) => {
          const a = { x0: ax0, y0: ay0, x1: ax0 + aw, y1: ay0 + ah };
          const b = { x0: bx0, y0: by0, x1: bx0 + bw, y1: by0 + bh };
          const inter = intersectHalfOpenRects(a, b);
          const inBoth = rectContainsPoint(a, px, py) && rectContainsPoint(b, px, py);
          const inInter = inter !== null && rectContainsPoint(inter, px, py);
          expect(inInter).toBe(inBoth);

          const enc = encloseBoundsOutward(ax0 + 0.1, ay0 + 0.2, ax0 + aw - 0.1, ay0 + ah - 0.2);
          expect(enc.ok).toBe(true);
          if (enc.ok) {
            expect(enc.value.x0).toBeLessThanOrEqual(ax0);
            expect(enc.value.y0).toBeLessThanOrEqual(ay0);
            expect(enc.value.x1).toBeGreaterThanOrEqual(ax0 + aw);
            expect(enc.value.y1).toBeGreaterThanOrEqual(ay0 + ah);
          }
        }
      ),
      { numRuns: 200 }
    );
  });
});
