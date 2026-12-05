import { SCHEMA_VERSION, type CandidateSet, type FrameRecord, type HalfOpenRect } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import {
  ExactClickBaseline,
  LazyPointMemoBaseline,
  VectorizedGridBaseline
} from "../baselines";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "../presentation/frameStore";
import { repairAdaptiveWitnessTree } from "./repair";
import { selectRepairExecutionStrategy } from "./strategy";
import { buildAdaptiveWitnessTree, queryAdaptiveWitnessTree } from "./tree";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeWorkloadScene(width: number, height: number, frameId: string, sceneEpoch: number, patch?: HalfOpenRect) {
  const store = new ImmutableFrameStore(8);
  const entries: SnapshotIdentityEntry[] = [
    { id: "target-a", generation: 1, category: "SELECTABLE", eligible: true },
    { id: "blocker-b", generation: 1, category: "BLOCKER", eligible: false }
  ];
  const slots = new Int32Array(width * height);
  const depth = new Float64Array(width * height).fill(2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (x >= 16 && x < width - 16 && y >= 12 && y < height - 12) {
        slots[y * width + x] = 1;
      }
      if (patch && x >= patch.x0 && x < patch.x1 && y >= patch.y0 && y < patch.y1) {
        slots[y * width + x] = 2;
      }
    }
  }

  const frame: FrameRecord = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "c45-sweep",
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

describe("C45 G3-G4 Repair vs Full-Rebuild Cost Sweep", () => {
  it("verifies zero mismatches across local/global sweeps and measures incremental vs full-rebuild work", () => {
    const vp = { width: 128, height: 96, dpr: 1 };
    const base = makeWorkloadScene(vp.width, vp.height, "f0", 1);
    const tree0 = buildAdaptiveWitnessTree(base.store, base.candidateSet, vp, {
      maxDepth: 5,
      minTileSize: 4
    });

    const sampleCoords: Array<readonly [number, number]> = [];
    for (let y = 0; y < vp.height; y += 4) {
      for (let x = 0; x < vp.width; x += 4) {
        sampleCoords.push([x, y]);
      }
    }

    const strata = [
      { label: "small_local_patch", patch: { x0: 20, y0: 20, x1: 32, y1: 32 }, forceGlobal: false },
      { label: "medium_patch", patch: { x0: 16, y0: 16, x1: 64, y1: 60 }, forceGlobal: false },
      { label: "huge_patch_cutoff", patch: { x0: 0, y0: 0, x1: 120, y1: 90 }, forceGlobal: false },
      { label: "global_pose_reset", patch: { x0: 20, y0: 20, x1: 28, y1: 28 }, forceGlobal: true }
    ] as const;

    const exactBase = new ExactClickBaseline();
    const vecBase = new VectorizedGridBaseline();
    const lazyBase = new LazyPointMemoBaseline();

    const rows: Array<Record<string, unknown>> = [];

    for (const s of strata) {
      const next = makeWorkloadScene(vp.width, vp.height, `f-${s.label}`, 2, s.patch);
      const nextCset: CandidateSet = s.forceGlobal
        ? { ...next.candidateSet, poseEpoch: 2, signature: `sig-${s.label}-g` }
        : next.candidateSet;
      const prevForNext: CandidateSet = {
        ...base.candidateSet,
        candidates: base.candidateSet.candidates.map((c) => ({ ...c, sourceFrameIds: [`f-${s.label}`] }))
      };

      const repaired = repairAdaptiveWitnessTree({
        prevTree: tree0,
        store: next.store,
        viewport: vp,
        prevCandidateSet: prevForNext,
        nextCandidateSet: nextCset,
        patches: [{ kind: "insert", frameId: `f-${s.label}`, newSourceRect: s.patch }],
        options: { maxDepth: 5, minTileSize: 4 }
      });

      const rebuilt = buildAdaptiveWitnessTree(next.store, nextCset, vp, {
        maxDepth: 5,
        minTileSize: 4
      });

      // Exact equivalence check across full grid on sampled strata
      let mismatches = 0;
      for (let y = 0; y < vp.height; y += 2) {
        for (let x = 0; x < vp.width; x += 2) {
          const rq = queryAdaptiveWitnessTree(repaired.tree, next.store, nextCset, x, y, {
            fallbackEnabled: true,
            budgetMs: 20
          });
          const fq = queryAdaptiveWitnessTree(rebuilt, next.store, nextCset, x, y, {
            fallbackEnabled: true,
            budgetMs: 20
          });
          if (rq.outcome !== fq.outcome || rq.identity?.id !== fq.identity?.id) {
            mismatches += 1;
          }
        }
      }
      expect(mismatches).toBe(0);

      exactBase.queryBatch(next.store, nextCset, sampleCoords.slice(0, 40));
      const vecRes = vecBase.queryBatch(next.store, nextCset, vp, sampleCoords.slice(0, 40));
      const lazyRes = lazyBase.queryBatch(next.store, nextCset, vp, sampleCoords.slice(0, 40));

      const strat1 = selectRepairExecutionStrategy({
        hasPriorCache: true,
        dirtyFraction: repaired.dirtyFraction,
        globalInvalidated: s.forceGlobal,
        expectedQueriesUntilNextUpdate: 1,
        candidateCount: nextCset.candidates.length
      });
      const strat40 = selectRepairExecutionStrategy({
        hasPriorCache: true,
        dirtyFraction: repaired.dirtyFraction,
        globalInvalidated: s.forceGlobal,
        expectedQueriesUntilNextUpdate: 40,
        candidateCount: nextCset.candidates.length
      });

      rows.push({
        stratum: s.label,
        mode: repaired.mode,
        dirtyFraction: Number(repaired.dirtyFraction.toFixed(4)),
        reusedLeaves: repaired.reusedLeaves,
        recomputedNodes: repaired.recomputedNodes,
        fullRebuildNodes: rebuilt.nodeCount,
        repairMs: Number(repaired.repairMs.toFixed(3)),
        rebuildMs: Number(rebuilt.buildMs.toFixed(3)),
        exact40Ms: Number(exactBase.lastMeasurement.totalMs.toFixed(3)),
        vec40Ms: Number(vecRes.measurement.totalMs.toFixed(3)),
        lazy40Ms: Number(lazyRes.measurement.totalMs.toFixed(3)),
        strategyAtQ1: strat1.mode,
        strategyAtQ40: strat40.mode,
        mismatches
      });
    }

    // Small patch must reuse unaffected leaves and recompute fewer nodes than full rebuild
    expect(rows[0]!["mode"]).toBe("INCREMENTAL");
    expect((rows[0]!["reusedLeaves"] as number) > 0).toBe(true);
    expect((rows[0]!["recomputedNodes"] as number) < (rows[0]!["fullRebuildNodes"] as number)).toBe(true);
    // Huge patch triggers rebuild cutoff
    expect(rows[2]!["mode"]).toBe("FULL_REBUILD");
    // Global pose reset triggers rebuild
    expect(rows[3]!["mode"]).toBe("FULL_REBUILD");

    // Emit structured summary so C45 gate log captures real machine measurements
    console.info("C45_COST_SWEEP_JSON=" + JSON.stringify(rows));
  });
});
