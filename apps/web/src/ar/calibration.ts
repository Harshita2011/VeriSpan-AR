import type { CalibrationMode, Matrix4Tuple } from "@verispan/schema";

export interface RadialDistortionModel {
  readonly k1: number;
  readonly k2: number;
}

export interface CameraIntrinsics {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly fxPx: number;
  readonly fyPx: number;
  readonly cxPx: number;
  readonly cyPx: number;
  readonly markerSizeMeters: number;
  readonly mode: Exclude<CalibrationMode, "simulated">;
  readonly poseGuaranteeAllowed: boolean;
  readonly distortion: RadialDistortionModel | null;
  readonly declaredLimits: string;
}

export interface ApproximateIntrinsicsOptions {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly markerSizeMeters: number;
  readonly assumedHorizontalFovDeg?: number;
}

export interface CalibratedIntrinsicsOptions {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly fxPx: number;
  readonly fyPx: number;
  readonly cxPx: number;
  readonly cyPx: number;
  readonly markerSizeMeters: number;
  readonly distortion?: RadialDistortionModel | null;
  readonly declaredLimits?: string;
}

function assertPositiveFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be finite > 0, got ${value}`);
  }
}

/**
 * Constructs explicitly calibrated pinhole (+ optional radial) intrinsics.
 */
export function createCalibratedIntrinsics(opts: CalibratedIntrinsicsOptions): CameraIntrinsics {
  if (!Number.isInteger(opts.widthPx) || opts.widthPx <= 0 || !Number.isInteger(opts.heightPx) || opts.heightPx <= 0) {
    throw new RangeError("Image dimensions must be positive integers");
  }
  assertPositiveFinite(opts.fxPx, "fxPx");
  assertPositiveFinite(opts.fyPx, "fyPx");
  assertPositiveFinite(opts.markerSizeMeters, "markerSizeMeters");
  if (
    !Number.isFinite(opts.cxPx) ||
    !Number.isFinite(opts.cyPx) ||
    opts.cxPx <= 0 ||
    opts.cxPx >= opts.widthPx ||
    opts.cyPx <= 0 ||
    opts.cyPx >= opts.heightPx
  ) {
    throw new RangeError("Principal point (cxPx, cyPx) must lie inside image dimensions");
  }
  if (opts.distortion) {
    if (!Number.isFinite(opts.distortion.k1) || !Number.isFinite(opts.distortion.k2)) {
      throw new RangeError("Distortion coefficients k1, k2 must be finite");
    }
  }

  return {
    widthPx: opts.widthPx,
    heightPx: opts.heightPx,
    fxPx: opts.fxPx,
    fyPx: opts.fyPx,
    cxPx: opts.cxPx,
    cyPx: opts.cyPx,
    markerSizeMeters: opts.markerSizeMeters,
    mode: "calibrated",
    poseGuaranteeAllowed: true,
    distortion: opts.distortion ?? null,
    declaredLimits:
      opts.declaredLimits ??
      (opts.distortion
        ? "Calibrated pinhole + 2-term radial distortion (k1, k2)."
        : "Calibrated pinhole model assuming negligible lens distortion.")
  };
}

/**
 * Constructs explicitly labeled APPROXIMATE camera intrinsics when per-device calibration
 * is unavailable. Metric pose from approximate intrinsics must never be treated as a guarantee (C11).
 */
export function createApproximateIntrinsics(opts: ApproximateIntrinsicsOptions): CameraIntrinsics {
  if (!Number.isInteger(opts.widthPx) || opts.widthPx <= 0 || !Number.isInteger(opts.heightPx) || opts.heightPx <= 0) {
    throw new RangeError("Image dimensions must be positive integers");
  }
  assertPositiveFinite(opts.markerSizeMeters, "markerSizeMeters");
  const fovDeg = opts.assumedHorizontalFovDeg ?? 60;
  if (!Number.isFinite(fovDeg) || fovDeg <= 5 || fovDeg >= 170) {
    throw new RangeError(`Assumed horizontal FOV must be in (5, 170) deg, got ${fovDeg}`);
  }

  const fovRad = (fovDeg * Math.PI) / 180;
  const fxPx = (opts.widthPx / 2) / Math.tan(fovRad / 2);
  return {
    widthPx: opts.widthPx,
    heightPx: opts.heightPx,
    fxPx,
    fyPx: fxPx,
    cxPx: opts.widthPx / 2,
    cyPx: opts.heightPx / 2,
    markerSizeMeters: opts.markerSizeMeters,
    mode: "approximate",
    poseGuaranteeAllowed: false,
    distortion: null,
    declaredLimits: `Approximate pinhole intrinsics (assumed ${fovDeg} deg HFOV, zero distortion); not valid for metric safety guarantees.`
  };
}

/**
 * Undistorts an observed image pixel coordinate into pinhole pixel coordinates using
 * fixed-point iteration when radial coefficients (k1, k2) are provided.
 */
export function undistortPixelCoordinate(
  u: number,
  v: number,
  intrinsics: CameraIntrinsics
): { readonly u: number; readonly v: number } {
  if (!Number.isFinite(u) || !Number.isFinite(v)) {
    throw new RangeError(`Non-finite pixel coordinate (${u}, ${v})`);
  }
  if (!intrinsics.distortion) {
    return { u, v };
  }
  const { k1, k2 } = intrinsics.distortion;
  const xDist = (u - intrinsics.cxPx) / intrinsics.fxPx;
  const yDist = (v - intrinsics.cyPx) / intrinsics.fyPx;

  let x = xDist;
  let y = yDist;
  for (let iter = 0; iter < 5; iter += 1) {
    const r2 = x * x + y * y;
    const radial = 1 + k1 * r2 + k2 * r2 * r2;
    if (Math.abs(radial) < 1e-6) break;
    x = xDist / radial;
    y = yDist / radial;
  }

  return {
    u: x * intrinsics.fxPx + intrinsics.cxPx,
    v: y * intrinsics.fyPx + intrinsics.cyPx
  };
}

/**
 * Builds a column-major right-handed OpenGL/Three.js perspective projection matrix
 * matching camera intrinsics (top-left image origin, camera looking down -Z).
 */
export function buildPerspectiveProjectionMatrix4(
  intrinsics: CameraIntrinsics,
  nearMeters = 0.05,
  farMeters = 20.0
): Matrix4Tuple {
  assertPositiveFinite(nearMeters, "nearMeters");
  assertPositiveFinite(farMeters, "farMeters");
  if (farMeters <= nearMeters) {
    throw new RangeError("farMeters must exceed nearMeters");
  }

  const w = intrinsics.widthPx;
  const h = intrinsics.heightPx;
  const m00 = (2 * intrinsics.fxPx) / w;
  const m11 = (2 * intrinsics.fyPx) / h;
  const m02 = 1 - (2 * intrinsics.cxPx) / w;
  const m12 = (2 * intrinsics.cyPx) / h - 1;
  const m22 = -(farMeters + nearMeters) / (farMeters - nearMeters);
  const m23 = (-2 * farMeters * nearMeters) / (farMeters - nearMeters);

  // Column-major 4x4 layout matching Three.js Matrix4.elements.
  return [
    m00, 0, 0, 0,
    0, m11, 0, 0,
    m02, m12, m22, -1,
    0, 0, m23, 0
  ];
}
