import type { NonAcceptReasonCode } from "@verispan/schema";
import type { CameraIntrinsics } from "./calibration";
import {
  PlanarMarkerAdapter,
  type MarkerCorner2D,
  type MarkerCornersTuple,
  type RgbaFrameInput
} from "./markerAdapter";
import {
  estimatePlanarMarkerPose,
  projectMarkerPointToImage,
  type MarkerPoseEstimate
} from "./projection";

export interface AnchoredControlSpec {
  readonly id: string;
  readonly generation: number;
  readonly label: string;
  readonly category: "SELECTABLE";
  readonly eligible: true;
  /** Center relative to marker frame in meters (marker plane z = 0, +Z out of board). */
  readonly localCenterMeters: readonly [number, number, number];
  readonly sizeMeters: readonly [number, number, number];
  readonly colorHex: string;
}

export const DEFAULT_ANCHORED_CONTROLS: readonly AnchoredControlSpec[] = [
  {
    id: "ctrl-confirm",
    generation: 1,
    label: "Control A · Confirm Target",
    category: "SELECTABLE",
    eligible: true,
    localCenterMeters: [-0.045, 0.09, 0.015],
    sizeMeters: [0.06, 0.036, 0.02],
    colorHex: "#087e83"
  },
  {
    id: "ctrl-inspect",
    generation: 1,
    label: "Control B · Inspect Part",
    category: "SELECTABLE",
    eligible: true,
    localCenterMeters: [0.045, 0.09, 0.015],
    sizeMeters: [0.06, 0.036, 0.02],
    colorHex: "#1c6b9a"
  }
];

export interface ProjectedAnchoredControl {
  readonly spec: AnchoredControlSpec;
  readonly corners2D: MarkerCornersTuple;
  readonly center2D: MarkerCorner2D;
}

export interface AnchorStateSnapshot {
  readonly status: "NO_TRACKING" | "TRACKED";
  readonly poseEpoch: number;
  readonly trackingActive: boolean;
  readonly controlsVisible: boolean;
  readonly actionsEnabled: boolean;
  readonly markerId: number | null;
  readonly detectedCorners: MarkerCornersTuple | null;
  readonly pose: MarkerPoseEstimate | null;
  readonly projectedControls: readonly ProjectedAnchoredControl[];
  readonly reason: NonAcceptReasonCode | null;
  readonly detail: string;
}

export interface AnchorActionDecision {
  readonly accepted: boolean;
  readonly reason: NonAcceptReasonCode | "VERIFIED";
  readonly poseEpoch: number;
  readonly controlId?: string;
  readonly generation?: number;
}

/**
 * Projects the front face of a marker-relative virtual control into 2D image coordinates.
 */
export function projectControlOntoImage(
  spec: AnchoredControlSpec,
  pose: MarkerPoseEstimate,
  intrinsics: CameraIntrinsics
): ProjectedAnchoredControl | null {
  const [cx, cy, cz] = spec.localCenterMeters;
  const hx = spec.sizeMeters[0] / 2;
  const hy = spec.sizeMeters[1] / 2;
  const frontZ = cz + spec.sizeMeters[2] / 2;

  const localFrontCorners: readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number]
  ] = [
    [cx - hx, cy + hy, frontZ],
    [cx + hx, cy + hy, frontZ],
    [cx + hx, cy - hy, frontZ],
    [cx - hx, cy - hy, frontZ]
  ];

  const projected: MarkerCorner2D[] = [];
  for (const pt of localFrontCorners) {
    const p = projectMarkerPointToImage(pt, pose.modelViewMatrix, intrinsics);
    if (!p) return null;
    projected.push(p);
  }
  const center2D = projectMarkerPointToImage([cx, cy, frontZ], pose.modelViewMatrix, intrinsics);
  if (!center2D) return null;

  return {
    spec,
    corners2D: [projected[0]!, projected[1]!, projected[2]!, projected[3]!],
    center2D
  };
}

/**
 * Tracks marker-anchored virtual controls across video frames.
 * - Increments poseEpoch on every valid reacquisition after tracking loss (S07).
 * - Hides controls and disables actions immediately on loss.
 * - Rejects stale poseEpoch selection attempts.
 */
export class MarkerAnchorController {
  private readonly adapter: PlanarMarkerAdapter;
  private readonly controls: readonly AnchoredControlSpec[];
  private state: AnchorStateSnapshot = {
    status: "NO_TRACKING",
    poseEpoch: 0,
    trackingActive: false,
    controlsVisible: false,
    actionsEnabled: false,
    markerId: null,
    detectedCorners: null,
    pose: null,
    projectedControls: [],
    reason: "NO_TRACKING",
    detail: "Awaiting valid planar marker detection."
  };

  public constructor(
    expectedMarkerId = 7,
    controls: readonly AnchoredControlSpec[] = DEFAULT_ANCHORED_CONTROLS
  ) {
    this.adapter = new PlanarMarkerAdapter({
      dictionaryName: "ARUCO_MIP_36h12",
      expectedMarkerId
    });
    this.controls = controls;
  }

  public getState(): AnchorStateSnapshot {
    return this.state;
  }

  public reset(): AnchorStateSnapshot {
    this.state = {
      status: "NO_TRACKING",
      poseEpoch: this.state.poseEpoch,
      trackingActive: false,
      controlsVisible: false,
      actionsEnabled: false,
      markerId: null,
      detectedCorners: null,
      pose: null,
      projectedControls: [],
      reason: "NO_TRACKING",
      detail: "Anchor state reset; awaiting marker."
    };
    return this.state;
  }

  public processFrame(
    frame: RgbaFrameInput,
    intrinsics: CameraIntrinsics
  ): AnchorStateSnapshot {
    const detection = this.adapter.detect(frame);
    if (detection.status !== "TRACKED" || detection.markers.length === 0) {
      this.state = {
        status: "NO_TRACKING",
        poseEpoch: this.state.poseEpoch,
        trackingActive: false,
        controlsVisible: false,
        actionsEnabled: false,
        markerId: null,
        detectedCorners: null,
        pose: null,
        projectedControls: [],
        reason: detection.reason ?? "NO_TRACKING",
        detail: "Marker not detected; virtual controls hidden and actions disabled."
      };
      return this.state;
    }

    const marker = detection.markers[0]!;
    const poseResult = estimatePlanarMarkerPose(marker.corners, intrinsics);
    if (!poseResult.valid) {
      this.state = {
        status: "NO_TRACKING",
        poseEpoch: this.state.poseEpoch,
        trackingActive: false,
        controlsVisible: false,
        actionsEnabled: false,
        markerId: null,
        detectedCorners: null,
        pose: null,
        projectedControls: [],
        reason: poseResult.reason,
        detail: poseResult.detail
      };
      return this.state;
    }

    const projectedControls: ProjectedAnchoredControl[] = [];
    for (const ctrl of this.controls) {
      const proj = projectControlOntoImage(ctrl, poseResult, intrinsics);
      if (proj) projectedControls.push(proj);
    }

    // Start a new poseEpoch whenever reacquired from NO_TRACKING (S07).
    const nextEpoch = this.state.trackingActive ? this.state.poseEpoch : this.state.poseEpoch + 1;

    this.state = {
      status: "TRACKED",
      poseEpoch: nextEpoch,
      trackingActive: true,
      controlsVisible: true,
      actionsEnabled: true,
      markerId: marker.id,
      detectedCorners: marker.corners,
      pose: poseResult,
      projectedControls,
      reason: null,
      detail: `Tracked marker #${marker.id} (RMS ${poseResult.rmsReprojectionErrorPx.toFixed(2)} px, ${poseResult.calibrationMode} intrinsics).`
    };
    return this.state;
  }

  public authorizeControlSelection(
    requestedPoseEpoch: number,
    controlId: string,
    requestedGeneration: number
  ): AnchorActionDecision {
    if (!this.state.trackingActive || !this.state.actionsEnabled) {
      return {
        accepted: false,
        reason: "NO_TRACKING",
        poseEpoch: this.state.poseEpoch
      };
    }
    if (requestedPoseEpoch !== this.state.poseEpoch) {
      return {
        accepted: false,
        reason: "STALE_EPOCH",
        poseEpoch: this.state.poseEpoch
      };
    }
    const found = this.controls.find((c) => c.id === controlId);
    if (!found) {
      return {
        accepted: false,
        reason: "UNKNOWN_PRESENTATION",
        poseEpoch: this.state.poseEpoch
      };
    }
    if (found.generation !== requestedGeneration) {
      return {
        accepted: false,
        reason: "GENERATION_MISMATCH",
        poseEpoch: this.state.poseEpoch
      };
    }
    return {
      accepted: true,
      reason: "VERIFIED",
      poseEpoch: this.state.poseEpoch,
      controlId: found.id,
      generation: found.generation
    };
  }
}
