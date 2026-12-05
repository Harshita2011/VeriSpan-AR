import type { HalfOpenRect, NonAcceptReasonCode, ViewportSpec } from "@verispan/schema";

export interface NormalizedPoint {
  readonly kind: "normalized";
  readonly x: number;
  readonly y: number;
}

export interface CssPoint {
  readonly kind: "css";
  readonly x: number;
  readonly y: number;
}

export interface PixelPoint {
  readonly kind: "pixel";
  readonly x: number;
  readonly y: number;
}

export interface PixelIndex {
  readonly col: number;
  readonly row: number;
}

export interface CssRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export type GeometryResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: NonAcceptReasonCode; readonly detail: string };

function fail<T>(reason: NonAcceptReasonCode, detail: string): GeometryResult<T> {
  return { ok: false, reason, detail };
}

export function isFiniteNumber(value: number): boolean {
  return typeof value === "number" && Number.isFinite(value);
}

export function validateViewport(viewport: ViewportSpec): GeometryResult<ViewportSpec> {
  if (!Number.isInteger(viewport.width) || viewport.width <= 0) {
    return fail("INVALID_COORDINATE", `Invalid viewport width: ${String(viewport.width)}`);
  }
  if (!Number.isInteger(viewport.height) || viewport.height <= 0) {
    return fail("INVALID_COORDINATE", `Invalid viewport height: ${String(viewport.height)}`);
  }
  if (!isFiniteNumber(viewport.dpr) || viewport.dpr <= 0) {
    return fail("INVALID_COORDINATE", `Invalid viewport dpr: ${String(viewport.dpr)}`);
  }
  return { ok: true, value: viewport };
}

export function validateCssRect(rect: CssRect): GeometryResult<CssRect> {
  if (
    !isFiniteNumber(rect.left) ||
    !isFiniteNumber(rect.top) ||
    !isFiniteNumber(rect.width) ||
    !isFiniteNumber(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return fail("INVALID_COORDINATE", "CSS rect must have finite origin and positive dimensions");
  }
  return { ok: true, value: rect };
}

export function makeNormalizedPoint(x: number, y: number): GeometryResult<NormalizedPoint> {
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || x < 0 || x >= 1 || y < 0 || y >= 1) {
    return fail("INVALID_COORDINATE", `Normalized coordinate (${x}, ${y}) outside [0, 1) x [0, 1)`);
  }
  return { ok: true, value: { kind: "normalized", x, y } };
}

export function makeCssPoint(x: number, y: number): GeometryResult<CssPoint> {
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
    return fail("INVALID_COORDINATE", `Non-finite CSS coordinate (${x}, ${y})`);
  }
  return { ok: true, value: { kind: "css", x, y } };
}

export function makePixelPoint(x: number, y: number): GeometryResult<PixelPoint> {
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
    return fail("INVALID_COORDINATE", `Non-finite pixel coordinate (${x}, ${y})`);
  }
  return { ok: true, value: { kind: "pixel", x, y } };
}

/**
 * Computes the continuous pixel center (col + 0.5, row + 0.5) for an integer pixel index.
 */
export function pixelCenter(
  col: number,
  row: number,
  viewport: ViewportSpec
): GeometryResult<PixelPoint> {
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) return vpCheck;
  if (!Number.isInteger(col) || !Number.isInteger(row)) {
    return fail("INVALID_COORDINATE", `Pixel index (${col}, ${row}) must be integers`);
  }
  if (col < 0 || col >= viewport.width || row < 0 || row >= viewport.height) {
    return fail(
      "INVALID_COORDINATE",
      `Pixel index (${col}, ${row}) outside [0, ${viewport.width}) x [0, ${viewport.height})`
    );
  }
  return { ok: true, value: { kind: "pixel", x: col + 0.5, y: row + 0.5 } };
}

/**
 * Maps a continuous PixelPoint in [0, width) x [0, height) to its containing integer PixelIndex.
 */
export function pixelPointToIndex(
  point: PixelPoint,
  viewport: ViewportSpec
): GeometryResult<PixelIndex> {
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) return vpCheck;
  if (!isFiniteNumber(point.x) || !isFiniteNumber(point.y)) {
    return fail("INVALID_COORDINATE", `Non-finite pixel coordinate (${point.x}, ${point.y})`);
  }
  if (point.x < 0 || point.x >= viewport.width || point.y < 0 || point.y >= viewport.height) {
    return fail(
      "INVALID_COORDINATE",
      `Pixel point (${point.x}, ${point.y}) outside [0, ${viewport.width}) x [0, ${viewport.height})`
    );
  }
  const col = Math.floor(point.x);
  const row = Math.floor(point.y);
  // Guard against floating-point edge rounding if x is epsilon below width.
  if (col >= viewport.width || row >= viewport.height) {
    return fail("INVALID_COORDINATE", `Pixel point (${point.x}, ${point.y}) overflows buffer index`);
  }
  return { ok: true, value: { col, row } };
}

/**
 * Converts client pointer coordinates (clientX, clientY) relative to a canvas CSS rect
 * into local CSS coordinates in [0, cssRect.width) x [0, cssRect.height).
 */
export function clientToLocalCss(
  clientX: number,
  clientY: number,
  cssRect: CssRect
): GeometryResult<CssPoint> {
  const rectCheck = validateCssRect(cssRect);
  if (!rectCheck.ok) return rectCheck;
  if (!isFiniteNumber(clientX) || !isFiniteNumber(clientY)) {
    return fail("INVALID_COORDINATE", `Non-finite client coordinate (${clientX}, ${clientY})`);
  }
  const localX = clientX - cssRect.left;
  const localY = clientY - cssRect.top;
  if (localX < 0 || localX >= cssRect.width || localY < 0 || localY >= cssRect.height) {
    return fail(
      "INVALID_COORDINATE",
      `Local CSS point (${localX}, ${localY}) outside [0, ${cssRect.width}) x [0, ${cssRect.height})`
    );
  }
  return { ok: true, value: { kind: "css", x: localX, y: localY } };
}

/**
 * Maps local CSS coordinates to normalized [0, 1) x [0, 1) viewport coordinates.
 */
export function cssToNormalized(
  cssPoint: CssPoint,
  cssRect: CssRect
): GeometryResult<NormalizedPoint> {
  const rectCheck = validateCssRect(cssRect);
  if (!rectCheck.ok) return rectCheck;
  if (!isFiniteNumber(cssPoint.x) || !isFiniteNumber(cssPoint.y)) {
    return fail("INVALID_COORDINATE", `Non-finite CSS coordinate (${cssPoint.x}, ${cssPoint.y})`);
  }
  if (
    cssPoint.x < 0 ||
    cssPoint.x >= cssRect.width ||
    cssPoint.y < 0 ||
    cssPoint.y >= cssRect.height
  ) {
    return fail(
      "INVALID_COORDINATE",
      `CSS point (${cssPoint.x}, ${cssPoint.y}) outside [0, ${cssRect.width}) x [0, ${cssRect.height})`
    );
  }
  return makeNormalizedPoint(cssPoint.x / cssRect.width, cssPoint.y / cssRect.height);
}

/**
 * Maps normalized [0, 1) x [0, 1) coordinates to continuous buffer pixel coordinates.
 */
export function normalizedToBufferPixel(
  norm: NormalizedPoint,
  viewport: ViewportSpec
): GeometryResult<PixelPoint> {
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) return vpCheck;
  const normCheck = makeNormalizedPoint(norm.x, norm.y);
  if (!normCheck.ok) return normCheck;
  const px = norm.x * viewport.width;
  const py = norm.y * viewport.height;
  if (px >= viewport.width || py >= viewport.height) {
    return fail("INVALID_COORDINATE", "Normalized value too close to 1.0 overflows half-open viewport");
  }
  return { ok: true, value: { kind: "pixel", x: px, y: py } };
}

/**
 * Inverse mapping from continuous buffer pixel coordinates to normalized [0, 1) x [0, 1).
 */
export function bufferPixelToNormalized(
  pixel: PixelPoint,
  viewport: ViewportSpec
): GeometryResult<NormalizedPoint> {
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) return vpCheck;
  if (
    !isFiniteNumber(pixel.x) ||
    !isFiniteNumber(pixel.y) ||
    pixel.x < 0 ||
    pixel.x >= viewport.width ||
    pixel.y < 0 ||
    pixel.y >= viewport.height
  ) {
    return fail(
      "INVALID_COORDINATE",
      `Pixel point (${pixel.x}, ${pixel.y}) outside [0, ${viewport.width}) x [0, ${viewport.height})`
    );
  }
  return makeNormalizedPoint(pixel.x / viewport.width, pixel.y / viewport.height);
}

/**
 * Maps a local CSS point directly into buffer pixel coordinates using actual buffer dimensions.
 */
export function cssToBufferPixel(
  cssPoint: CssPoint,
  cssRect: CssRect,
  viewport: ViewportSpec
): GeometryResult<PixelPoint> {
  const norm = cssToNormalized(cssPoint, cssRect);
  if (!norm.ok) return norm;
  return normalizedToBufferPixel(norm.value, viewport);
}

/**
 * Maps a buffer pixel coordinate back into local CSS coordinates.
 */
export function bufferPixelToCss(
  pixel: PixelPoint,
  cssRect: CssRect,
  viewport: ViewportSpec
): GeometryResult<CssPoint> {
  const rectCheck = validateCssRect(cssRect);
  if (!rectCheck.ok) return rectCheck;
  const norm = bufferPixelToNormalized(pixel, viewport);
  if (!norm.ok) return norm;
  const x = norm.value.x * cssRect.width;
  const y = norm.value.y * cssRect.height;
  if (x >= cssRect.width || y >= cssRect.height) {
    return fail("INVALID_COORDINATE", "Mapped CSS coordinate overflows half-open CSS rect");
  }
  return { ok: true, value: { kind: "css", x, y } };
}

/**
 * Computes expected backing buffer dimensions from CSS size and DPR via outward rounding.
 */
export function computeBackingViewport(
  cssWidth: number,
  cssHeight: number,
  dpr: number
): GeometryResult<ViewportSpec> {
  if (
    !isFiniteNumber(cssWidth) ||
    !isFiniteNumber(cssHeight) ||
    !isFiniteNumber(dpr) ||
    cssWidth <= 0 ||
    cssHeight <= 0 ||
    dpr <= 0
  ) {
    return fail("INVALID_COORDINATE", "CSS dimensions and DPR must be finite positive numbers");
  }
  const width = Math.max(1, Math.round(cssWidth * dpr));
  const height = Math.max(1, Math.round(cssHeight * dpr));
  return validateViewport({ width, height, dpr });
}

/**
 * Validates positive camera depth in meters (right-handed camera looking down -Z: depth = -z_cam > 0).
 */
export function validatePositiveCameraDepth(depthMeters: number): GeometryResult<number> {
  if (!isFiniteNumber(depthMeters) || depthMeters <= 0) {
    return fail("INVALID_COORDINATE", `Camera depth must be finite > 0 meters, got ${depthMeters}`);
  }
  return { ok: true, value: depthMeters };
}

/**
 * Creates a validated half-open rectangle [x0, x1) x [y0, y1).
 */
export function createHalfOpenRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): GeometryResult<HalfOpenRect> {
  if (!isFiniteNumber(x0) || !isFiniteNumber(y0) || !isFiniteNumber(x1) || !isFiniteNumber(y1)) {
    return fail("INVALID_COORDINATE", "Rectangle coordinates must be finite");
  }
  if (x1 < x0 || y1 < y0) {
    return fail("INVALID_COORDINATE", `Inverted rectangle [${x0}, ${x1}) x [${y0}, ${y1})`);
  }
  return { ok: true, value: { x0, y0, x1, y1 } };
}

export function isRectNonEmpty(rect: HalfOpenRect): boolean {
  return rect.x1 > rect.x0 && rect.y1 > rect.y0;
}

export function rectContainsPoint(rect: HalfOpenRect, x: number, y: number): boolean {
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return false;
  return x >= rect.x0 && x < rect.x1 && y >= rect.y0 && y < rect.y1;
}

export function rectContainsPixelCenter(rect: HalfOpenRect, col: number, row: number): boolean {
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
  return rectContainsPoint(rect, col + 0.5, row + 0.5);
}

/**
 * Intersects two half-open rectangles. Returns null if the intersection is empty.
 */
export function intersectHalfOpenRects(a: HalfOpenRect, b: HalfOpenRect): HalfOpenRect | null {
  const x0 = Math.max(a.x0, b.x0);
  const y0 = Math.max(a.y0, b.y0);
  const x1 = Math.min(a.x1, b.x1);
  const y1 = Math.min(a.y1, b.y1);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x0, y0, x1, y1 };
}

/**
 * Explicitly clips a half-open rectangle against viewport bounds [0, width) x [0, height).
 */
export function clipRectToViewport(
  rect: HalfOpenRect,
  viewport: ViewportSpec
): GeometryResult<HalfOpenRect | null> {
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) return vpCheck;
  const rCheck = createHalfOpenRect(rect.x0, rect.y0, rect.x1, rect.y1);
  if (!rCheck.ok) return rCheck;
  return {
    ok: true,
    value: intersectHalfOpenRects(rCheck.value, {
      x0: 0,
      y0: 0,
      x1: viewport.width,
      y1: viewport.height
    })
  };
}

/**
 * Conservatively encloses continuous bounds [minX, maxX] x [minY, maxY] into an
 * outward-rounded integer half-open pixel rectangle [floor(minX), ceil(maxX)) x [floor(minY), ceil(maxY)).
 */
export function encloseBoundsOutward(
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): GeometryResult<HalfOpenRect> {
  if (
    !isFiniteNumber(minX) ||
    !isFiniteNumber(minY) ||
    !isFiniteNumber(maxX) ||
    !isFiniteNumber(maxY) ||
    maxX < minX ||
    maxY < minY
  ) {
    return fail("INVALID_COORDINATE", "Continuous bounds must be finite with min <= max");
  }
  return {
    ok: true,
    value: {
      x0: Math.floor(minX),
      y0: Math.floor(minY),
      x1: Math.ceil(maxX),
      y1: Math.ceil(maxY)
    }
  };
}
