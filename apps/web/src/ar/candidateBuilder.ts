import {
  ImmutableFrameStore,
  buildExactConsensusPixelMap,
  evaluateDiscreteCandidateConsensus,
  queryExactConsensusPixelMap,
  type SnapshotIdentityEntry
} from "@verispan/core";
import {
  SCHEMA_VERSION,
  type CalibrationMode,
  type CandidateSet,
  type CommitOutcome,
  type FrameRecord,
  type NonAcceptReasonCode,
  type ObjectIdentity,
  type PresentationCandidate,
  type ReasonCode,
  type UncertaintyModel,
  type ViewportSpec
} from "@verispan/schema";
import type { AnchorStateSnapshot, ProjectedAnchoredControl } from "./anchor";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

export interface LiveCandidateBuildOptions {
  readonly nowMs: number;
  readonly delayFrames: number;
  readonly shiftRadiusPx: number;
  readonly windowDurationMs?: number;
  readonly boundsAvailable: boolean;
  readonly controlledInjection?: boolean;
}

export interface LiveCandidateBuildSuccess {
  readonly ok: true;
  readonly uncertaintyModel: UncertaintyModel;
  readonly candidateSet: CandidateSet;
  readonly latestFrame: FrameRecord;
  readonly delayedFrame: FrameRecord;
  readonly timestampDisclaimer: "app_submit_time_not_photon_presentation";
}

export interface LiveCandidateBuildDefer {
  readonly ok: false;
  readonly outcome: Extract<CommitOutcome, "DEFER">;
  readonly reason: Extract<NonAcceptReasonCode, "NO_TRACKING" | "UNKNOWN_PRESENTATION">;
  readonly uncertaintyModel: UncertaintyModel;
  readonly detail: string;
}

export type LiveCandidateBuildResult = LiveCandidateBuildSuccess | LiveCandidateBuildDefer;

function pointInConvexQuad(
  px: number,
  py: number,
  corners: ProjectedAnchoredControl["corners2D"]
): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    const cross = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
    if (Math.abs(cross) < 1e-9) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return sign !== 0;
}

/**
 * Rasterizes projected virtual marker controls into integer identity/depth buffers
 * for immutable snapshot storage without assuming arbitrary physical scene occluders.
 */
export function rasterizeProjectedControls(
  viewport: ViewportSpec,
  projectedControls: readonly ProjectedAnchoredControl[]
): {
  readonly entries: SnapshotIdentityEntry[];
  readonly identitySlots: Int32Array;
  readonly depthMeters: Float64Array;
} {
  const { width, height } = viewport;
  const total = width * height;
  const identitySlots = new Int32Array(total);
  const depthMeters = new Float64Array(total).fill(Number.POSITIVE_INFINITY);

  const entries: SnapshotIdentityEntry[] = projectedControls.map((ctrl) => ({
    id: ctrl.spec.id,
    generation: ctrl.spec.generation,
    category: ctrl.spec.category,
    eligible: ctrl.spec.eligible
  }));

  for (let idx = 0; idx < projectedControls.length; idx += 1) {
    const ctrl = projectedControls[idx]!;
    const slot = idx + 1;
    const xs = ctrl.corners2D.map((c) => c.x);
    const ys = ctrl.corners2D.map((c) => c.y);
    const minX = Math.max(0, Math.floor(Math.min(...xs)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(...xs)));
    const minY = Math.max(0, Math.floor(Math.min(...ys)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(...ys)));

    for (let y = minY; y <= maxY; y += 1) {
      const py = y + 0.5;
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        if (pointInConvexQuad(px, py, ctrl.corners2D)) {
          const cell = y * width + x;
          // Front-most virtual control wins (nominal 0.5m depth placeholder; ties avoided per index order)
          const depth = 0.5 + idx * 0.001;
          if (depth < depthMeters[cell]!) {
            depthMeters[cell] = depth;
            identitySlots[cell] = slot;
          }
        }
      }
    }
  }

  return { entries, identitySlots, depthMeters };
}

export class LiveAdapterCandidateBuilder {
  private readonly store: ImmutableFrameStore;
  private readonly frameHistory: FrameRecord[] = [];
  private seq = 0;

  public constructor(capacity = 16) {
    this.store = new ImmutableFrameStore(capacity);
  }

  public getStore(): ImmutableFrameStore {
    return this.store;
  }

  public getLatestSubmitMs(): number {
    const last = this.frameHistory[this.frameHistory.length - 1];
    return last ? last.monotonicSubmitMs : 0;
  }

  public recordTrackedFrame(params: {
    sessionId: string;
    monotonicSubmitMs: number;
    viewport: ViewportSpec;
    anchorSnapshot: AnchorStateSnapshot;
    calibrationMode: CalibrationMode;
  }): FrameRecord | null {
    if (!params.anchorSnapshot.trackingActive || params.anchorSnapshot.status !== "TRACKED") {
      return null;
    }
    this.seq += 1;
    const frameId = `live-f-${this.seq}`;
    const raster = rasterizeProjectedControls(
      params.viewport,
      params.anchorSnapshot.projectedControls
    );

    const frame: FrameRecord = {
      schemaVersion: SCHEMA_VERSION,
      sessionId: params.sessionId,
      frameId,
      sceneEpoch: this.seq,
      taskEpoch: 1,
      viewportEpoch: 1,
      poseEpoch: params.anchorSnapshot.poseEpoch,
      monotonicSubmitMs: params.monotonicSubmitMs,
      viewport: params.viewport,
      projection: IDENTITY_MATRIX,
      view: IDENTITY_MATRIX,
      sourceIdentityMapRef: `live:${frameId}:id`,
      depthRef: `live:${frameId}:depth`,
      geometryRef: `live:${frameId}:geom`,
      complete: true,
      trackingValid: true,
      calibrationMode: params.calibrationMode
    };

    const res = this.store.submit({
      frame,
      entries: raster.entries,
      identitySlots: raster.identitySlots,
      depthMeters: raster.depthMeters
    });
    if (!res.ok) return null;

    this.frameHistory.push(frame);
    if (this.frameHistory.length > 32) {
      this.frameHistory.shift();
    }
    return frame;
  }

  public buildCandidates(
    anchorSnapshot: AnchorStateSnapshot,
    options: LiveCandidateBuildOptions
  ): LiveCandidateBuildResult {
    const uncertaintyModel: UncertaintyModel = options.controlledInjection
      ? "controlled_discrete"
      : "experimental_live";

    if (!anchorSnapshot.trackingActive || anchorSnapshot.status !== "TRACKED") {
      return {
        ok: false,
        outcome: "DEFER",
        reason: "NO_TRACKING",
        uncertaintyModel,
        detail: "Marker tracking lost; deferring live selection."
      };
    }

    if (!options.boundsAvailable || !Number.isFinite(options.shiftRadiusPx) || options.shiftRadiusPx < 0) {
      return {
        ok: false,
        outcome: "DEFER",
        reason: "UNKNOWN_PRESENTATION",
        uncertaintyModel,
        detail: "Presentation uncertainty bounds unavailable; experimental live adapter defers."
      };
    }

    // Filter history matching current poseEpoch so reacquisition cleanly fences stale poses
    const epochFrames = this.frameHistory.filter(
      (f) => f.poseEpoch === anchorSnapshot.poseEpoch && this.store.get(f.frameId).ok
    );
    if (epochFrames.length === 0) {
      return {
        ok: false,
        outcome: "DEFER",
        reason: "UNKNOWN_PRESENTATION",
        uncertaintyModel,
        detail: "No complete snapshot in current poseEpoch history."
      };
    }

    const latestFrame = epochFrames[epochFrames.length - 1]!;
    const delay = Math.max(0, Math.floor(options.delayFrames));
    const delayedIdx = Math.max(0, epochFrames.length - 1 - delay);
    const delayedFrame = epochFrames[delayedIdx]!;
    const vp = latestFrame.viewport;
    const windowMs = options.windowDurationMs ?? 33;

    const r = Math.floor(options.shiftRadiusPx);
    const shifts: Array<{ dx: number; dy: number }> =
      r === 0
        ? [{ dx: 0, dy: 0 }]
        : [
            { dx: 0, dy: 0 },
            { dx: -r, dy: 0 },
            { dx: r, dy: 0 },
            { dx: 0, dy: -r },
            { dx: 0, dy: r }
          ];

    const sourceFrames = delayedFrame.frameId === latestFrame.frameId
      ? [latestFrame]
      : [latestFrame, delayedFrame];

    const candidates: PresentationCandidate[] = [];
    const provenance = options.controlledInjection ? "simulated" : "live_adapter";

    for (const srcFrame of sourceFrames) {
      for (const s of shifts) {
        candidates.push({
          candidateId: `cand-${srcFrame.frameId}-dx${s.dx}-dy${s.dy}`,
          sourceFrameIds: [srcFrame.frameId],
          transformModel: { kind: "integer_shift", dx: s.dx, dy: s.dy },
          filterSupport: { kind: "nearest", radiusPx: 0 },
          clippingRect: { x0: 0, y0: 0, x1: vp.width, y1: vp.height },
          viewport: vp,
          timingWindowMs: { startMs: options.nowMs, endMs: options.nowMs + windowMs },
          layerOrder: ["anchored_controls"],
          complete: true,
          provenance
        });
      }
    }

    const signature = `live:${latestFrame.sceneEpoch}:${delayedFrame.frameId}:${r}:${uncertaintyModel}`;
    const candidateSet: CandidateSet = {
      schemaVersion: SCHEMA_VERSION,
      signature,
      sceneEpoch: latestFrame.sceneEpoch,
      taskEpoch: 1,
      viewportEpoch: 1,
      poseEpoch: anchorSnapshot.poseEpoch,
      complete: true,
      uncertaintyModel,
      candidates
    };

    return {
      ok: true,
      uncertaintyModel,
      candidateSet,
      latestFrame,
      delayedFrame,
      timestampDisclaimer: "app_submit_time_not_photon_presentation"
    };
  }

  public evaluateSelectionAtPixel(params: {
    anchorSnapshot: AnchorStateSnapshot;
    px: number;
    py: number;
    options: LiveCandidateBuildOptions;
  }): {
    readonly outcome: CommitOutcome;
    readonly reason: ReasonCode;
    readonly identity: ObjectIdentity | null;
    readonly uncertaintyModel: UncertaintyModel;
    readonly candidateCount: number;
    readonly candidateSet: CandidateSet | null;
    readonly detail: string;
  } {
    const built = this.buildCandidates(params.anchorSnapshot, params.options);
    if (!built.ok) {
      return {
        outcome: built.outcome,
        reason: built.reason,
        identity: null,
        uncertaintyModel: built.uncertaintyModel,
        candidateCount: 0,
        candidateSet: null,
        detail: built.detail
      };
    }

    const res = evaluateDiscreteCandidateConsensus(
      this.store,
      built.candidateSet,
      Math.floor(params.px),
      Math.floor(params.py)
    );
    const mapRes = buildExactConsensusPixelMap(this.store, built.candidateSet, built.latestFrame.viewport);
    const cell = mapRes.ok
      ? queryExactConsensusPixelMap(mapRes.map, Math.floor(params.px), Math.floor(params.py))
      : null;

    return {
      outcome: res.outcome,
      reason: res.outcome === "ACCEPT" ? "EXACT_AGREEMENT" : (cell?.reason ?? "CANDIDATE_CONFLICT"),
      identity: res.identity ? { id: res.identity.id, generation: res.identity.generation } : null,
      uncertaintyModel: built.uncertaintyModel,
      candidateCount: built.candidateSet.candidates.length,
      candidateSet: built.candidateSet,
      detail:
        res.outcome === "ACCEPT"
          ? `Verified consensus across ${built.candidateSet.candidates.length} candidates (${built.uncertaintyModel}; ${built.timestampDisclaimer}).`
          : `Deferred (${cell?.reason ?? "CANDIDATE_CONFLICT"}) under ${built.uncertaintyModel} bounds.`
    };
  }
}
