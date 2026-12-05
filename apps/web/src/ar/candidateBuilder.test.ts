import { describe, expect, it } from "vitest";
import { MarkerAnchorController } from "./anchor";
import { createApproximateIntrinsics } from "./calibration";
import { LiveAdapterCandidateBuilder } from "./candidateBuilder";
import { renderMarkerToRgba } from "./markerAdapter";

function createSyntheticFrame(markerId: number, offsetX = 240, offsetY = 180) {
  return renderMarkerToRgba({
    markerId,
    dictionaryName: "ARUCO_MIP_36h12",
    imageWidth: 640,
    imageHeight: 480,
    cellSizePx: 20,
    offsetX,
    offsetY
  });
}

describe("C36 LiveAdapterCandidateBuilder", () => {
  it("defers on tracking loss and missing presentation bounds while labeling live mode experimental", () => {
    const anchorCtrl = new MarkerAnchorController(7);
    const builder = new LiveAdapterCandidateBuilder(8);
    const intrinsics = createApproximateIntrinsics({
      widthPx: 640,
      heightPx: 480,
      markerSizeMeters: 0.12
    });

    // Lost tracking -> DEFER NO_TRACKING
    const lost = anchorCtrl.processFrame(
      { width: 640, height: 480, data: new Uint8ClampedArray(640 * 480 * 4) },
      intrinsics
    );
    const deferLost = builder.evaluateSelectionAtPixel({
      anchorSnapshot: lost,
      px: 320,
      py: 240,
      options: { nowMs: 10, delayFrames: 1, shiftRadiusPx: 2, boundsAvailable: true }
    });
    expect(deferLost.outcome).toBe("DEFER");
    expect(deferLost.reason).toBe("NO_TRACKING");
    expect(deferLost.uncertaintyModel).toBe("experimental_live");

    // Tracked but boundsAvailable=false -> DEFER UNKNOWN_PRESENTATION
    const tracked = anchorCtrl.processFrame(createSyntheticFrame(7), intrinsics);
    expect(tracked.status).toBe("TRACKED");
    builder.recordTrackedFrame({
      sessionId: "c36-test",
      monotonicSubmitMs: 16,
      viewport: { width: 640, height: 480, dpr: 1 },
      anchorSnapshot: tracked,
      calibrationMode: "approximate"
    });

    const missingBounds = builder.evaluateSelectionAtPixel({
      anchorSnapshot: tracked,
      px: 320,
      py: 240,
      options: { nowMs: 20, delayFrames: 0, shiftRadiusPx: 1, boundsAvailable: false }
    });
    expect(missingBounds.outcome).toBe("DEFER");
    expect(missingBounds.reason).toBe("UNKNOWN_PRESENTATION");
    expect(missingBounds.uncertaintyModel).toBe("experimental_live");
  });

  it("keeps controlled shift/delay known truth in candidates and agrees cleanly at control interior", () => {
    const anchorCtrl = new MarkerAnchorController(7);
    const builder = new LiveAdapterCandidateBuilder(8);
    const intrinsics = createApproximateIntrinsics({
      widthPx: 640,
      heightPx: 480,
      markerSizeMeters: 0.12
    });
    const viewport = { width: 640, height: 480, dpr: 1 };

    const snap1 = anchorCtrl.processFrame(createSyntheticFrame(7, 240, 180), intrinsics);
    const snap2 = anchorCtrl.processFrame(createSyntheticFrame(7, 241, 180), intrinsics);
    expect(snap1.status).toBe("TRACKED");
    expect(snap2.status).toBe("TRACKED");

    builder.recordTrackedFrame({
      sessionId: "c36-inj",
      monotonicSubmitMs: 0,
      viewport,
      anchorSnapshot: snap1,
      calibrationMode: "simulated"
    });
    builder.recordTrackedFrame({
      sessionId: "c36-inj",
      monotonicSubmitMs: 16,
      viewport,
      anchorSnapshot: snap2,
      calibrationMode: "simulated"
    });

    const built = builder.buildCandidates(snap2, {
      nowMs: 20,
      delayFrames: 1,
      shiftRadiusPx: 2,
      boundsAvailable: true,
      controlledInjection: true
    });
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.uncertaintyModel).toBe("controlled_discrete");
      expect(built.timestampDisclaimer).toBe("app_submit_time_not_photon_presentation");
      expect(
        built.candidateSet.candidates.some((c) => c.sourceFrameIds[0] === built.delayedFrame.frameId)
      ).toBe(true);
      expect(
        built.candidateSet.candidates.some(
          (c) => c.transformModel.kind === "integer_shift" && c.transformModel.dx === 2
        )
      ).toBe(true);
    }

    const ctrlCenter = snap2.projectedControls[0]!.center2D;
    const evalCenter = builder.evaluateSelectionAtPixel({
      anchorSnapshot: snap2,
      px: ctrlCenter.x,
      py: ctrlCenter.y,
      options: {
        nowMs: 20,
        delayFrames: 1,
        shiftRadiusPx: 2,
        boundsAvailable: true,
        controlledInjection: true
      }
    });
    expect(evalCenter.outcome).toBe("ACCEPT");
    expect(evalCenter.identity?.id).toBe(snap2.projectedControls[0]!.spec.id);
  });
});
