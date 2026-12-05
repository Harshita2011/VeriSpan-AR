import { describe, expect, it } from "vitest";
import {
  ImmutableFrameStore,
  buildAdaptiveWitnessTree,
  type SnapshotIdentityEntry
} from "@verispan/core";
import { SCHEMA_VERSION, type CandidateSet, type FrameRecord } from "@verispan/schema";
import { collectLeafWitnesses, isOverlayInvalidatedByResize } from "./witnessHelpers";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

describe("C33 WitnessOverlay helpers", () => {
  it("collects disjoint leaf witnesses covering viewport and detects resize invalidation", () => {
    const vp = { width: 16, height: 16, dpr: 1 };
    const store = new ImmutableFrameStore(2);
    const entries: SnapshotIdentityEntry[] = [
      { id: "target-a", generation: 1, category: "SELECTABLE", eligible: true },
      { id: "blocker-b", generation: 1, category: "BLOCKER", eligible: false }
    ];
    const idSlots = new Int32Array(vp.width * vp.height);
    const depth = new Float64Array(vp.width * vp.height).fill(2);
    for (let y = 0; y < vp.height; y += 1) {
      for (let x = 0; x < vp.width; x += 1) {
        idSlots[y * vp.width + x] = x < 8 ? 1 : 2;
      }
    }
    const frame: FrameRecord = {
      schemaVersion: SCHEMA_VERSION,
      sessionId: "c33-test",
      frameId: "f1",
      sceneEpoch: 1,
      taskEpoch: 1,
      viewportEpoch: 1,
      poseEpoch: 1,
      monotonicSubmitMs: 0,
      viewport: vp,
      projection: IDENTITY_MATRIX,
      view: IDENTITY_MATRIX,
      sourceIdentityMapRef: "w:1:id",
      depthRef: "w:1:depth",
      geometryRef: "w:1:geom",
      complete: true,
      trackingValid: true,
      calibrationMode: "simulated"
    };
    store.submit({ frame, entries, identitySlots: idSlots, depthMeters: depth });

    const cset: CandidateSet = {
      schemaVersion: SCHEMA_VERSION,
      signature: "sig-c33",
      sceneEpoch: 1,
      taskEpoch: 1,
      viewportEpoch: 1,
      poseEpoch: 1,
      complete: true,
      uncertaintyModel: "controlled_discrete",
      candidates: [
        {
          candidateId: "c0",
          sourceFrameIds: ["f1"],
          transformModel: { kind: "integer_shift", dx: 0, dy: 0 },
          filterSupport: { kind: "nearest", radiusPx: 0 },
          clippingRect: { x0: 0, y0: 0, x1: vp.width, y1: vp.height },
          viewport: vp,
          timingWindowMs: { startMs: 0, endMs: 20 },
          layerOrder: ["objects"],
          complete: true,
          provenance: "simulated"
        }
      ]
    };

    const tree = buildAdaptiveWitnessTree(store, cset, vp, {
      maxDepth: 3,
      minTileSize: 4,
      maxNodes: 128
    });
    const leaves = collectLeafWitnesses(tree);
    expect(leaves.length).toBeGreaterThan(1);
    expect(leaves.some((l) => l.status === "CERTIFIED")).toBe(true);
    expect(leaves.some((l) => l.status === "AMBIGUOUS")).toBe(true);

    expect(
      isOverlayInvalidatedByResize({ width: 640, height: 360 }, { width: 640, height: 360 })
    ).toBe(false);
    expect(
      isOverlayInvalidatedByResize({ width: 640, height: 360 }, { width: 480, height: 270 })
    ).toBe(true);
  });
});
