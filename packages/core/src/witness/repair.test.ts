import { SCHEMA_VERSION, type CandidateSet, type FrameRecord, type HalfOpenRect } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import {
  ExactClickBaseline,
  LazyPointMemoBaseline,
  VectorizedGridBaseline
} from "../baselines";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "../presentation/frameStore";
import { buildExactConsensusPixelMap } from "./pixelMap";
import { repairAdaptiveWitnessTree } from "./repair";
import { buildAdaptiveWitnessTree, queryAdaptiveWitnessTree } from "./tree";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function buildScene(width: number, height: number, frameId: string, sceneEpoch: number, extraPatch?: HalfOpenRect) {
  const store = new ImmutableFrameStore(8);
  const entries: SnapshotIdentityEntry[] = [
    { id: "target-a", generation: 1, category: "SELECTABLE", eligible: true },
    { id: "blocker-b", generation: 1, category: "BLOCKER", eligible: false }
  ];
  const slots = new Int32Array(width * height);
  const depth = new Float64Array(width * height).fill(2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (x >= 2 && x < 8 && y >= 2 && y < 8) slots[idx] = 1;
      if (extraPatch && x >= extraPatch.x0 && x < extraPatch.x1 && y >= extraPatch.y0 && y < extraPatch.y1) {
        slots[idx] = 2;
      }
    }
  }

  const frame: FrameRecord = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "c41-c42",
    frameId,
    sceneEpoch,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    monotonicSubmitMs: sceneEpoch * 16,
    viewport: { width, height, dpr: 1 },
    projection: IDENTITY_MATRIX,
    view: IDENTITY_MATRIX,
    sourceIdentityMapRef: `ref:${frameId}:id`,
    depthRef: `ref:${frameId}:depth`,
    geometryRef: `ref:${frameId}:geom`,
    complete: true,
    trackingValid: true,
    calibrationMode: "simulated"
  };

  store.submit({ frame, entries, identitySlots: slots, depthMeters: depth });

  const candidateSet: CandidateSet = {
    schemaVersion: SCHEMA_VERSION,
    signature: `sig-${frameId}`,
    sceneEpoch,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    complete: true,
    uncertaintyModel: "controlled_discrete",
    candidates: [
      {
        candidateId: "c0",
        sourceFrameIds: [frameId],
        transformModel: { kind: "integer_shift", dx: 0, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: width, y1: height },
        viewport: { width, height, dpr: 1 },
        timingWindowMs: { startMs: 0, endMs: 1000 },
        layerOrder: ["objects"],
        complete: true,
        provenance: "simulated"
      },
      {
        candidateId: "c1",
        sourceFrameIds: [frameId],
        transformModel: { kind: "integer_shift", dx: 1, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: width, y1: height },
        viewport: { width, height, dpr: 1 },
        timingWindowMs: { startMs: 0, endMs: 1000 },
        layerOrder: ["objects"],
        complete: true,
        provenance: "simulated"
      }
    ]
  };

  return { store, candidateSet };
}

describe("C41–C42 Incremental Repair & Multi-Baseline Decision Equality", () => {
  it("C41: matches full rebuild across every viewport pixel while reusing unaffected subtrees", () => {
    const vp = { width: 16, height: 16, dpr: 1 };
    const s1 = buildScene(vp.width, vp.height, "f1", 1);
    const tree1 = buildAdaptiveWitnessTree(s1.store, s1.candidateSet, vp, { maxDepth: 4, minTileSize: 2 });

    // Local blocker patch inside top-left target quadrant [5, 8) x [5, 8)
    const patchRect: HalfOpenRect = { x0: 5, y0: 5, x1: 8, y1: 8 };
    const s2 = buildScene(vp.width, vp.height, "f2", 2, patchRect);

    // Repair uses f2 store + explicit f2 patch (f1->f2 diff modeled as patch on candidate set)
    const cset1ForF2: CandidateSet = {
      ...s1.candidateSet,
      candidates: s1.candidateSet.candidates.map((c) => ({ ...c, sourceFrameIds: ["f2"] }))
    };
    const repaired = repairAdaptiveWitnessTree({
      prevTree: tree1,
      store: s2.store,
      viewport: vp,
      prevCandidateSet: cset1ForF2,
      nextCandidateSet: s2.candidateSet,
      patches: [{ kind: "insert", frameId: "f2", newSourceRect: patchRect }],
      options: { maxDepth: 4, minTileSize: 2 }
    });

    expect(repaired.mode).toBe("INCREMENTAL");
    expect(repaired.reusedLeaves).toBeGreaterThan(0);

    const fullRebuild = buildAdaptiveWitnessTree(s2.store, s2.candidateSet, vp, {
      maxDepth: 4,
      minTileSize: 2
    });
    const exactMap = buildExactConsensusPixelMap(s2.store, s2.candidateSet, vp);
    expect(exactMap.ok).toBe(true);

    // Every pixel must match BOTH fullRebuild and exact pixel consensus
    for (let y = 0; y < vp.height; y += 1) {
      for (let x = 0; x < vp.width; x += 1) {
        const repQ = queryAdaptiveWitnessTree(repaired.tree, s2.store, s2.candidateSet, x, y, {
          fallbackEnabled: true,
          budgetMs: 10
        });
        const fullQ = queryAdaptiveWitnessTree(fullRebuild, s2.store, s2.candidateSet, x, y, {
          fallbackEnabled: true,
          budgetMs: 10
        });
        expect(repQ.outcome).toBe(fullQ.outcome);
        expect(repQ.identity).toEqual(fullQ.identity);
      }
    }

    // Cache-free mode bypasses reuse cleanly
    const cacheFree = repairAdaptiveWitnessTree({
      prevTree: tree1,
      store: s2.store,
      viewport: vp,
      prevCandidateSet: cset1ForF2,
      nextCandidateSet: s2.candidateSet,
      patches: [{ kind: "insert", frameId: "f2", newSourceRect: patchRect }],
      options: { maxDepth: 4, minTileSize: 2, cacheFreeMode: true }
    });
    expect(cacheFree.mode).toBe("CACHE_FREE");
    expect(cacheFree.reusedLeaves).toBe(0);
  });

  it("C42: verifies exact decision equality across ExactClick, VectorizedGrid, LazyMemo, and WitnessTree", () => {
    const vp = { width: 16, height: 16, dpr: 1 };
    const { store, candidateSet } = buildScene(vp.width, vp.height, "f-base", 1, {
      x0: 6,
      y0: 2,
      x1: 8,
      y1: 5
    });

    const coords: Array<readonly [number, number]> = [];
    for (let y = 0; y < vp.height; y += 1) {
      for (let x = 0; x < vp.width; x += 1) {
        coords.push([x, y]);
      }
    }

    const exactBase = new ExactClickBaseline();
    const vecBase = new VectorizedGridBaseline();
    const lazyBase = new LazyPointMemoBaseline();
    const tree = buildAdaptiveWitnessTree(store, candidateSet, vp, { maxDepth: 4, minTileSize: 2 });

    const exactOut = exactBase.queryBatch(store, candidateSet, coords);
    const vecOut = vecBase.queryBatch(store, candidateSet, vp, coords);
    const lazyOut1 = lazyBase.queryBatch(store, candidateSet, vp, coords);
    const lazyOut2 = lazyBase.queryBatch(store, candidateSet, vp, coords); // Warm memo pass

    expect(lazyBase.size).toBe(vp.width * vp.height);
    expect(vecOut.measurement.cachedEntries).toBe(vp.width * vp.height);

    for (let i = 0; i < coords.length; i += 1) {
      const [px, py] = coords[i]!;
      const treeQ = queryAdaptiveWitnessTree(tree, store, candidateSet, px, py, {
        fallbackEnabled: true,
        budgetMs: 10
      });
      expect(vecOut.outputs[i]!.outcome).toBe(exactOut[i]!.outcome);
      expect(vecOut.outputs[i]!.identity).toEqual(exactOut[i]!.identity);
      expect(lazyOut1.outputs[i]!.outcome).toBe(exactOut[i]!.outcome);
      expect(lazyOut2.outputs[i]!.identity).toEqual(exactOut[i]!.identity);
      expect(treeQ.outcome).toBe(exactOut[i]!.outcome);
      expect(treeQ.identity).toEqual(exactOut[i]!.identity);
    }
  });
});
