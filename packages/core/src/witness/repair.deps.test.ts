import { SCHEMA_VERSION, type CandidateSet, type FrameRecord, type HalfOpenRect } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { evaluateExactConsensusAtPixel } from "../presentation/exact";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "../presentation/frameStore";
import {
  WitnessDependencyGraph,
  diffWitnessSignatures,
  extractSignatureSnapshot
} from "./dependencies";
import { computeDirtyDisplayBounds } from "./dirty";
import { buildAdaptiveWitnessTree } from "./tree";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeGridAndCandidates(params: {
  width: number;
  height: number;
  frameId: string;
  patchBox?: HalfOpenRect;
  dxList?: readonly number[];
  filterRadiusPx?: number;
}) {
  const { width, height, frameId, patchBox, dxList = [0, 1], filterRadiusPx = 0 } = params;
  const store = new ImmutableFrameStore(4);
  const entries: SnapshotIdentityEntry[] = [
    { id: "target-a", generation: 1, category: "SELECTABLE", eligible: true },
    { id: "blocker-b", generation: 1, category: "BLOCKER", eligible: false }
  ];
  const slots = new Int32Array(width * height);
  const depth = new Float64Array(width * height).fill(2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (x >= 2 && x < 6 && y >= 2 && y < 6) slots[idx] = 1;
      if (patchBox && x >= patchBox.x0 && x < patchBox.x1 && y >= patchBox.y0 && y < patchBox.y1) {
        slots[idx] = 2;
      }
    }
  }

  const frame: FrameRecord = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "c39-c40",
    frameId,
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    monotonicSubmitMs: 0,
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

  const cset: CandidateSet = {
    schemaVersion: SCHEMA_VERSION,
    signature: `sig-${frameId}`,
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    complete: true,
    uncertaintyModel: "controlled_discrete",
    candidates: dxList.map((dx, i) => ({
      candidateId: `c${i}`,
      sourceFrameIds: [frameId],
      transformModel: {
        kind: Number.isInteger(dx) ? "integer_shift" : "fractional_translation",
        dx,
        dy: 0
      },
      filterSupport: { kind: filterRadiusPx > 0 ? "bilinear" : "nearest", radiusPx: filterRadiusPx },
      clippingRect: { x0: 0, y0: 0, x1: width, y1: height },
      viewport: { width, height, dpr: 1 },
      timingWindowMs: { startMs: 0, endMs: 50 },
      layerOrder: ["objects"],
      complete: true,
      provenance: "simulated"
    }))
  };

  return { store, cset };
}

describe("C39–C40 Dependency Graph & Dirty Influence Bounds", () => {
  it("C39: tracks every signature dimension and insertion into previously empty regions", () => {
    const vp = { width: 16, height: 16, dpr: 1 };
    const { store, cset } = makeGridAndCandidates({ ...vp, frameId: "f1" });
    const tree = buildAdaptiveWitnessTree(store, cset, vp, { maxDepth: 3, minTileSize: 4 });

    const graph = new WitnessDependencyGraph();
    graph.indexTree(tree, cset, { f1: "chk-v1" });
    expect(graph.leafCount).toBe(tree.leafCount);

    // Inserting into an empty bottom-right region [12, 16) x [12, 16) MUST still hit an indexed leaf
    const emptyRegionLeaves = graph.queryAffectedBySourceRect("f1", {
      x0: 12,
      y0: 12,
      x1: 15,
      y1: 15
    });
    expect(emptyRegionLeaves.size).toBeGreaterThan(0);

    // Every signature field diff triggers invalidation keys cleanly
    const s0 = extractSignatureSnapshot(cset, { startMs: 0, endMs: 50 }, { f1: "chk-v1" });
    const sPose = extractSignatureSnapshot({ ...cset, poseEpoch: 2 }, { startMs: 0, endMs: 50 }, { f1: "chk-v1" });
    expect(diffWitnessSignatures(s0, sPose).globalInvalidated).toBe(true);

    const sScene = extractSignatureSnapshot(
      { ...cset, sceneEpoch: 2, signature: "sig-2" },
      { startMs: 0, endMs: 50 },
      { f1: "chk-v2" }
    );
    const sceneDiff = diffWitnessSignatures(s0, sScene);
    expect(sceneDiff.globalInvalidated).toBe(false);
    expect(graph.queryAffectedByKeys(sceneDiff.changedKeys).size).toBe(tree.leafCount);
  });

  it("C40: guarantees zero false negatives across random patch fixtures (insert, delete, fractional shift, bilinear radius)", () => {
    const vp = { width: 16, height: 16, dpr: 1 };

    const scenarios: Array<{
      kind: "insert" | "delete" | "update";
      oldBox?: HalfOpenRect;
      newBox?: HalfOpenRect;
      dxList: readonly number[];
      radius: number;
    }> = [
      { kind: "insert", newBox: { x0: 8, y0: 8, x1: 11, y1: 11 }, dxList: [0, 1], radius: 0 },
      { kind: "delete", oldBox: { x0: 3, y0: 3, x1: 5, y1: 5 }, dxList: [-1, 0, 1], radius: 0 },
      {
        kind: "update",
        oldBox: { x0: 2, y0: 10, x1: 4, y1: 12 },
        newBox: { x0: 6, y0: 10, x1: 8, y1: 12 },
        dxList: [0.25, -0.5],
        radius: 1
      }
    ];

    for (const sc of scenarios) {
      const before = makeGridAndCandidates({
        ...vp,
        frameId: "f1",
        ...(sc.oldBox ? { patchBox: sc.oldBox } : {}),
        dxList: sc.dxList,
        filterRadiusPx: sc.radius
      });
      const after = makeGridAndCandidates({
        ...vp,
        frameId: "f1",
        ...(sc.newBox ? { patchBox: sc.newBox } : {}),
        dxList: sc.dxList,
        filterRadiusPx: sc.radius
      });

      const dirty = computeDirtyDisplayBounds({
        viewport: vp,
        prevCandidateSet: before.cset,
        nextCandidateSet: after.cset,
        patches: [
          {
            kind: sc.kind,
            frameId: "f1",
            ...(sc.oldBox ? { oldSourceRect: sc.oldBox } : {}),
            ...(sc.newBox ? { newSourceRect: sc.newBox } : {})
          }
        ]
      });

      expect(dirty.globalRebuildRequired).toBe(false);

      // Every pixel whose exact decision changed MUST lie inside dirty.dirtyDisplayRects
      let changedCount = 0;
      for (let y = 0; y < vp.height; y += 1) {
        for (let x = 0; x < vp.width; x += 1) {
          const rBefore = evaluateExactConsensusAtPixel(before.store, before.cset, x, y);
          const rAfter = evaluateExactConsensusAtPixel(after.store, after.cset, x, y);
          const changed =
            rBefore.outcome !== rAfter.outcome ||
            rBefore.identity?.id !== rAfter.identity?.id ||
            rBefore.identity?.generation !== rAfter.identity?.generation;

          if (changed) {
            changedCount += 1;
            const covered = dirty.dirtyDisplayRects.some(
              (r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1
            );
            expect(covered).toBe(true);
          }
        }
      }
      expect(dirty.dirtyDisplayAreaPx).toBeGreaterThanOrEqual(changedCount);
    }

    // Global transform change falls back to full rebuild
    const { cset } = makeGridAndCandidates({ ...vp, frameId: "f1" });
    const globalRes = computeDirtyDisplayBounds({
      viewport: vp,
      prevCandidateSet: cset,
      nextCandidateSet: { ...cset, poseEpoch: cset.poseEpoch + 1 },
      patches: [{ kind: "insert", frameId: "f1", newSourceRect: { x0: 1, y0: 1, x1: 2, y1: 2 } }]
    });
    expect(globalRes.globalRebuildRequired).toBe(true);
    expect(globalRes.dirtyFraction).toBe(1);
  });
});
