import { describe, expect, it } from "vitest";
import {
  buildPerspectiveProjectionMatrix4,
  createApproximateIntrinsics,
  createCalibratedIntrinsics,
  undistortPixelCoordinate
} from "./calibration";
import {
  estimatePlanarMarkerPose,
  getCanonicalMarkerObjectCorners,
  projectMarkerPointToImage
} from "./projection";
import type { MarkerCornersTuple } from "./markerAdapter";

function buildRigidMatrix(
  yawRad: number,
  pitchRad: number,
  tx: number,
  ty: number,
  tz: number
): readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number
] {
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  // R = Ry(yaw) * Rx(pitch)
  const r00 = cy;
  const r10 = 0;
  const r20 = -sy;
  const r01 = sy * sp;
  const r11 = cp;
  const r21 = cy * sp;
  const r02 = sy * cp;
  const r12 = -sp;
  const r22 = cy * cp;
  return [
    r00, r10, r20, 0,
    r01, r11, r21, 0,
    r02, r12, r22, 0,
    tx, ty, tz, 1
  ];
}

describe("C11 Calibration & Projection", () => {
  it("labels approximate intrinsics clearly and prohibits safety guarantees", () => {
    const approx = createApproximateIntrinsics({
      widthPx: 640,
      heightPx: 480,
      markerSizeMeters: 0.12
    });
    expect(approx.mode).toBe("approximate");
    expect(approx.poseGuaranteeAllowed).toBe(false);
    expect(approx.cxPx).toBe(320);
    expect(approx.cyPx).toBe(240);

    const proj = buildPerspectiveProjectionMatrix4(approx, 0.05, 10.0);
    expect(proj).toHaveLength(16);
    for (const v of proj) expect(Number.isFinite(v)).toBe(true);
  });

  it("recovers upright and tilted planar marker poses with sub-pixel reprojection residual", () => {
    const intrinsics = createCalibratedIntrinsics({
      widthPx: 640,
      heightPx: 480,
      fxPx: 580,
      fyPx: 580,
      cxPx: 320,
      cyPx: 240,
      markerSizeMeters: 0.12
    });
    expect(intrinsics.mode).toBe("calibrated");
    expect(intrinsics.poseGuaranteeAllowed).toBe(true);

    const objCorners = getCanonicalMarkerObjectCorners(intrinsics.markerSizeMeters);
    const groundTruth = buildRigidMatrix(0.22, -0.18, 0.08, -0.04, -0.65);
    const observed = objCorners.map((c) => projectMarkerPointToImage(c, groundTruth, intrinsics)!);
    const tuple: MarkerCornersTuple = [observed[0]!, observed[1]!, observed[2]!, observed[3]!];

    const est = estimatePlanarMarkerPose(tuple, intrinsics);
    expect(est.valid).toBe(true);
    if (!est.valid) return;

    expect(est.calibrationMode).toBe("calibrated");
    expect(est.cameraDepthMeters).toBeCloseTo(0.65, 3);
    expect(est.translationMeters[0]).toBeCloseTo(0.08, 3);
    expect(est.translationMeters[1]).toBeCloseTo(-0.04, 3);
    expect(est.rmsReprojectionErrorPx).toBeLessThan(1e-4);
    expect(est.maxReprojectionErrorPx).toBeLessThan(1e-4);
  });

  it("undistorts radial coordinates and rejects degenerate or non-finite marker corners", () => {
    const calibrated = createCalibratedIntrinsics({
      widthPx: 640,
      heightPx: 480,
      fxPx: 600,
      fyPx: 600,
      cxPx: 320,
      cyPx: 240,
      markerSizeMeters: 0.1,
      distortion: { k1: -0.15, k2: 0.02 }
    });
    const center = undistortPixelCoordinate(320, 240, calibrated);
    expect(center.u).toBeCloseTo(320, 8);
    expect(center.v).toBeCloseTo(240, 8);
    const offCenter = undistortPixelCoordinate(480, 320, calibrated);
    expect(offCenter.u).toBeGreaterThan(480);

    // Collinear/degenerate corners must fail closed
    const badCorners: MarkerCornersTuple = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 300, y: 100 },
      { x: 400, y: 100 }
    ];
    expect(estimatePlanarMarkerPose(badCorners, calibrated).valid).toBe(false);

    const nanCorners: MarkerCornersTuple = [
      { x: Number.NaN, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
      { x: 100, y: 200 }
    ];
    expect(estimatePlanarMarkerPose(nanCorners, calibrated).valid).toBe(false);
  });
});
