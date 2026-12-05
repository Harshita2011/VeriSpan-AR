import { describe, expect, it } from "vitest";
import { MarkerAnchorController } from "./anchor";
import { createCalibratedIntrinsics } from "./calibration";
import { renderMarkerToRgba } from "./markerAdapter";

describe("C12 Webcam AR Anchoring & Pose Epoch Lifecycle", () => {
  const intrinsics = createCalibratedIntrinsics({
    widthPx: 640,
    heightPx: 480,
    fxPx: 554,
    fyPx: 554,
    cxPx: 320,
    cyPx: 240,
    markerSizeMeters: 0.12
  });

  it("places two controls relative to marker, hides/blocks on loss, and increments poseEpoch on reacquisition", () => {
    const controller = new MarkerAnchorController(7);

    // 1. Initial idle state -> NO_TRACKING, controls hidden, actions blocked
    expect(controller.getState().status).toBe("NO_TRACKING");
    expect(controller.getState().poseEpoch).toBe(0);
    expect(controller.getState().controlsVisible).toBe(false);
    expect(controller.authorizeControlSelection(0, "ctrl-confirm", 1)).toEqual({
      accepted: false,
      reason: "NO_TRACKING",
      poseEpoch: 0
    });

    // 2. Acquire marker frame -> poseEpoch increments to 1, two controls projected
    const frame1 = renderMarkerToRgba({
      markerId: 7,
      dictionaryName: "ARUCO_MIP_36h12",
      imageWidth: 640,
      imageHeight: 480,
      cellSizePx: 20,
      offsetX: 200,
      offsetY: 140
    });
    const snap1 = controller.processFrame(frame1, intrinsics);
    expect(snap1.status).toBe("TRACKED");
    expect(snap1.poseEpoch).toBe(1);
    expect(snap1.controlsVisible).toBe(true);
    expect(snap1.actionsEnabled).toBe(true);
    expect(snap1.projectedControls).toHaveLength(2);
    expect(snap1.projectedControls.map((c) => c.spec.id)).toEqual([
      "ctrl-confirm",
      "ctrl-inspect"
    ]);

    // Valid selection on current epoch 1 succeeds
    expect(controller.authorizeControlSelection(1, "ctrl-confirm", 1)).toEqual({
      accepted: true,
      reason: "VERIFIED",
      poseEpoch: 1,
      controlId: "ctrl-confirm",
      generation: 1
    });

    // 3. Continuous tracking frame (moved marker) keeps poseEpoch = 1 and updates projection
    const frame2 = renderMarkerToRgba({
      markerId: 7,
      dictionaryName: "ARUCO_MIP_36h12",
      imageWidth: 640,
      imageHeight: 480,
      cellSizePx: 20,
      offsetX: 260,
      offsetY: 150
    });
    const snap2 = controller.processFrame(frame2, intrinsics);
    expect(snap2.status).toBe("TRACKED");
    expect(snap2.poseEpoch).toBe(1);
    expect(snap2.projectedControls[0]!.center2D.x).toBeGreaterThan(
      snap1.projectedControls[0]!.center2D.x
    );

    // 4. Tracking loss (blank frame) -> hides controls, disables actions, prevents stale select
    const blankFrame = {
      width: 640,
      height: 480,
      data: new Uint8ClampedArray(640 * 480 * 4).fill(255)
    };
    const lost = controller.processFrame(blankFrame, intrinsics);
    expect(lost.status).toBe("NO_TRACKING");
    expect(lost.controlsVisible).toBe(false);
    expect(lost.actionsEnabled).toBe(false);
    expect(controller.authorizeControlSelection(1, "ctrl-confirm", 1)).toEqual({
      accepted: false,
      reason: "NO_TRACKING",
      poseEpoch: 1
    });

    // 5. Reacquisition -> increments poseEpoch to 2; stale epoch 1 attempt is rejected
    const reacquired = controller.processFrame(frame1, intrinsics);
    expect(reacquired.status).toBe("TRACKED");
    expect(reacquired.poseEpoch).toBe(2);
    expect(controller.authorizeControlSelection(1, "ctrl-confirm", 1)).toEqual({
      accepted: false,
      reason: "STALE_EPOCH",
      poseEpoch: 2
    });
    expect(controller.authorizeControlSelection(2, "ctrl-inspect", 1)).toEqual({
      accepted: true,
      reason: "VERIFIED",
      poseEpoch: 2,
      controlId: "ctrl-inspect",
      generation: 1
    });
  });
});
