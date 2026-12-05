import type { CalibrationMode, Matrix4Tuple, NonAcceptReasonCode } from "@verispan/schema";
import { validatePositiveCameraDepth } from "@verispan/core";
import { undistortPixelCoordinate, type CameraIntrinsics } from "./calibration";
import type { MarkerCorner2D, MarkerCornersTuple } from "./markerAdapter";

export interface MarkerPoseEstimate {
  readonly valid: true;
  readonly calibrationMode: Exclude<CalibrationMode, "simulated">;
  readonly poseGuaranteeAllowed: boolean;
  /** Column-major 4x4 transform mapping marker-local meters -> right-handed camera meters (-Z forward). */
  readonly modelViewMatrix: Matrix4Tuple;
  readonly translationMeters: readonly [number, number, number];
  /** Positive camera depth (-tz) in meters. */
  readonly cameraDepthMeters: number;
  readonly rmsReprojectionErrorPx: number;
  readonly maxReprojectionErrorPx: number;
  readonly cornerResidualsPx: readonly [number, number, number, number];
  readonly projectedCorners: MarkerCornersTuple;
}

export interface MarkerPoseFailure {
  readonly valid: false;
  readonly reason: NonAcceptReasonCode;
  readonly detail: string;
}

export type MarkerPoseResult = MarkerPoseEstimate | MarkerPoseFailure;

function solveLinearSystem8x8(a: number[][], b: number[]): number[] | null {
  const n = 8;
  const aug = a.map((row, i) => [...row, b[i]!]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxAbs = Math.abs(aug[col]![col]!);
    for (let r = col + 1; r < n; r += 1) {
      const cand = Math.abs(aug[r]![col]!);
      if (cand > maxAbs) {
        maxAbs = cand;
        pivotRow = r;
      }
    }
    if (!Number.isFinite(maxAbs) || maxAbs < 1e-12) {
      return null;
    }
    if (pivotRow !== col) {
      const tmp = aug[col]!;
      aug[col] = aug[pivotRow]!;
      aug[pivotRow] = tmp;
    }

    const pivot = aug[col]![col]!;
    for (let j = col; j <= n; j += 1) {
      aug[col]![j] = aug[col]![j]! / pivot;
    }
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = aug[r]![col]!;
      if (factor === 0) continue;
      for (let j = col; j <= n; j += 1) {
        aug[r]![j] = aug[r]![j]! - factor * aug[col]![j]!;
      }
    }
  }

  return aug.map((row) => row[n]!);
}

function norm3(v: readonly [number, number, number]): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function dot3(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(
  a: readonly [number, number, number],
  b: readonly [number, number, number]
): readonly [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

/**
 * Returns the 4 canonical marker-local 3D corners [TL, TR, BR, BL] in meters (z = 0).
 */
export function getCanonicalMarkerObjectCorners(
  markerSizeMeters: number
): readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number]
] {
  const h = markerSizeMeters / 2;
  return [
    [-h, h, 0],
    [h, h, 0],
    [h, -h, 0],
    [-h, -h, 0]
  ];
}

/**
 * Projects a 3D point in marker-local meters into image pixel coordinates
 * using an estimated right-handed camera modelViewMatrix (-Z forward).
 */
export function projectMarkerPointToImage(
  pointMarkerMeters: readonly [number, number, number],
  modelViewMatrix: Matrix4Tuple,
  intrinsics: CameraIntrinsics
): MarkerCorner2D | null {
  const [mx, my, mz] = pointMarkerMeters;
  // Column-major matrix * [mx, my, mz, 1]^T
  const camX =
    modelViewMatrix[0]! * mx +
    modelViewMatrix[4]! * my +
    modelViewMatrix[8]! * mz +
    modelViewMatrix[12]!;
  const camY =
    modelViewMatrix[1]! * mx +
    modelViewMatrix[5]! * my +
    modelViewMatrix[9]! * mz +
    modelViewMatrix[13]!;
  const camZ =
    modelViewMatrix[2]! * mx +
    modelViewMatrix[6]! * my +
    modelViewMatrix[10]! * mz +
    modelViewMatrix[14]!;

  const depthCheck = validatePositiveCameraDepth(-camZ);
  if (!depthCheck.ok) {
    return null;
  }
  const d = depthCheck.value;
  const u = intrinsics.fxPx * (camX / d) + intrinsics.cxPx;
  const v = intrinsics.fyPx * (-camY / d) + intrinsics.cyPx;
  if (!Number.isFinite(u) || !Number.isFinite(v)) {
    return null;
  }
  return { x: u, y: v };
}

/**
 * Estimates planar marker 6-DoF pose relative to a right-handed Three.js camera (-Z forward)
 * from 4 ordered corners [TL, TR, BR, BL] and CameraIntrinsics, then computes pixel reprojection residual.
 */
export function estimatePlanarMarkerPose(
  observedCorners: MarkerCornersTuple,
  intrinsics: CameraIntrinsics,
  maxAllowedRmsPx = 8.0
): MarkerPoseResult {
  for (const c of observedCorners) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) {
      return { valid: false, reason: "INVALID_COORDINATE", detail: "Observed corner contains non-finite value" };
    }
  }

  const objCorners = getCanonicalMarkerObjectCorners(intrinsics.markerSizeMeters);
  const undistorted = observedCorners.map((c) => undistortPixelCoordinate(c.x, c.y, intrinsics));

  // Build 8x8 linear system for planar homography H mapping (X_m, Y_m, 1) -> normalized OpenCV plane (x_n, y_n, 1)
  // with h33 fixed to 1.
  const a: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const [X, Y] = objCorners[i]!;
    const u = undistorted[i]!.u;
    const v = undistorted[i]!.v;
    const xn = (u - intrinsics.cxPx) / intrinsics.fxPx;
    const yn = (v - intrinsics.cyPx) / intrinsics.fyPx;

    a.push([X, Y, 1, 0, 0, 0, -xn * X, -xn * Y]);
    b.push(xn);

    a.push([0, 0, 0, X, Y, 1, -yn * X, -yn * Y]);
    b.push(yn);
  }

  const hVec = solveLinearSystem8x8(a, b);
  if (!hVec) {
    return { valid: false, reason: "NO_TRACKING", detail: "Degenerate or singular planar marker homography" };
  }

  // Columns of normalized homography H = [h1, h2, h3]
  const h1: [number, number, number] = [hVec[0]!, hVec[3]!, hVec[6]!];
  const h2: [number, number, number] = [hVec[1]!, hVec[4]!, hVec[7]!];
  const h3: [number, number, number] = [hVec[2]!, hVec[5]!, 1];

  const n1 = norm3(h1);
  const n2 = norm3(h2);
  if (n1 < 1e-9 || n2 < 1e-9) {
    return { valid: false, reason: "NO_TRACKING", detail: "Degenerate homography column norms" };
  }

  const scale = 2 / (n1 + n2);
  let r1Cv: readonly [number, number, number] = [h1[0] * scale, h1[1] * scale, h1[2] * scale];
  let r2Cv: readonly [number, number, number] = [h2[0] * scale, h2[1] * scale, h2[2] * scale];
  let tCv: readonly [number, number, number] = [h3[0] * scale, h3[1] * scale, h3[2] * scale];

  if (tCv[2] < 0) {
    r1Cv = [-r1Cv[0], -r1Cv[1], -r1Cv[2]];
    r2Cv = [-r2Cv[0], -r2Cv[1], -r2Cv[2]];
    tCv = [-tCv[0], -tCv[1], -tCv[2]];
  }

  // Orthonormalize right-handed OpenCV rotation [r1, r2, r3]
  const r1Len = norm3(r1Cv);
  const u1: readonly [number, number, number] = [r1Cv[0] / r1Len, r1Cv[1] / r1Len, r1Cv[2] / r1Len];
  const proj = dot3(u1, r2Cv);
  const r2Ortho: readonly [number, number, number] = [
    r2Cv[0] - proj * u1[0],
    r2Cv[1] - proj * u1[1],
    r2Cv[2] - proj * u1[2]
  ];
  const r2Len = norm3(r2Ortho);
  if (r2Len < 1e-9) {
    return { valid: false, reason: "NO_TRACKING", detail: "Collinear marker basis vectors" };
  }
  const u2: readonly [number, number, number] = [r2Ortho[0] / r2Len, r2Ortho[1] / r2Len, r2Ortho[2] / r2Len];
  const u3 = cross3(u1, u2);

  // Convert OpenCV camera (+X right, +Y down, +Z forward) to Three.js camera (+X right, +Y up, -Z forward)
  // via S = diag(1, -1, -1) (det = +1).
  const r1Cam: readonly [number, number, number] = [u1[0], -u1[1], -u1[2]];
  const r2Cam: readonly [number, number, number] = [u2[0], -u2[1], -u2[2]];
  const r3Cam: readonly [number, number, number] = [u3[0], -u3[1], -u3[2]];
  const tCam: readonly [number, number, number] = [tCv[0], -tCv[1], -tCv[2]];

  const depthCheck = validatePositiveCameraDepth(-tCam[2]);
  if (!depthCheck.ok) {
    return { valid: false, reason: "NO_TRACKING", detail: depthCheck.detail };
  }

  const modelViewMatrix: Matrix4Tuple = [
    r1Cam[0], r1Cam[1], r1Cam[2], 0,
    r2Cam[0], r2Cam[1], r2Cam[2], 0,
    r3Cam[0], r3Cam[1], r3Cam[2], 0,
    tCam[0], tCam[1], tCam[2], 1
  ];

  // Verify reprojection error in pixels against undistorted observed corners.
  const projected: MarkerCorner2D[] = [];
  const residuals: number[] = [];
  let sumSq = 0;
  let maxErr = 0;

  for (let i = 0; i < 4; i += 1) {
    const p = projectMarkerPointToImage(objCorners[i]!, modelViewMatrix, intrinsics);
    if (!p) {
      return { valid: false, reason: "NO_TRACKING", detail: `Corner ${i} projected behind camera` };
    }
    const err = Math.hypot(p.x - undistorted[i]!.u, p.y - undistorted[i]!.v);
    projected.push(p);
    residuals.push(err);
    sumSq += err * err;
    if (err > maxErr) maxErr = err;
  }

  const rms = Math.sqrt(sumSq / 4);
  if (!Number.isFinite(rms) || rms > maxAllowedRmsPx) {
    return {
      valid: false,
      reason: "NO_TRACKING",
      detail: `Reprojection RMS ${rms.toFixed(3)} px exceeds limit ${maxAllowedRmsPx} px`
    };
  }

  return {
    valid: true,
    calibrationMode: intrinsics.mode,
    poseGuaranteeAllowed: intrinsics.poseGuaranteeAllowed,
    modelViewMatrix,
    translationMeters: tCam,
    cameraDepthMeters: depthCheck.value,
    rmsReprojectionErrorPx: rms,
    maxReprojectionErrorPx: maxErr,
    cornerResidualsPx: [residuals[0]!, residuals[1]!, residuals[2]!, residuals[3]!],
    projectedCorners: [projected[0]!, projected[1]!, projected[2]!, projected[3]!]
  };
}
