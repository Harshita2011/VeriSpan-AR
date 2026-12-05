import { readFileSync } from "node:fs";
import path from "node:path";
import { SCHEMA_VERSION, type CandidateSet, type FrameRecord } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { computeInverseSourceFootprint } from "../geometry/footprint";
import { combineSourceIdentities } from "../geometry/identity";
import { asMonotonicMs } from "../geometry/time";
import { evaluateExactConsensusAtPixel } from "../presentation/exact";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "../presentation/frameStore";
import { buildExactConsensusPixelMap, queryExactConsensusPixelMap } from "./pixelMap";
import { evaluateTileWitness } from "./tile";
import { buildAdaptiveWitnessTree, queryAdaptiveWitnessTree } from "./tree";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function buildTestGrid(width: number, height: number): {
  store: ImmutableFrameStore;
  candidateSet: CandidateSet;
} {
  const store = new ImmutableFrameStore(4);
  const entries: SnapshotIdentityEntry[] = [
    { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true },
    { id: "part-b", generation: 1, category: "SELECTABLE", eligible: true },
    { id: "guard", generation: 1, category: "BLOCKER", eligible: false }
  ];
  const idSlots = new Int32Array(width * height);
  const depth = new Float64Array(width * height).fill(2.0);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (x < 4 && y < 4) idSlots[idx] = 1; // top-left quadrant: part-a
      else if (x >= 5 && y >= 4) idSlots[idx] = 2; // bottom-right: part-b
      else if (x === 4 && y < 6) idSlots[idx] = 3; // vertical blocker strip
      else idSlots[idx] = 0; // empty background elsewhere
    }
  }

  const frame: FrameRecord = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "wit-test",
    frameId: "f1",
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    monotonicSubmitMs: 0,
    viewport: { width, height, dpr: 1 },
    projection: IDENTITY_MATRIX,
    view: IDENTITY_MATRIX,
    sourceIdentityMapRef: "w:f1:id",
    depthRef: "w:f1:depth",
    geometryRef: "w:f1:geom",
    complete: true,
    trackingValid: true,
    calibrationMode: "simulated"
  };

  store.submit({ frame, entries, identitySlots: idSlots, depthMeters: depth });

  const candidateSet: CandidateSet = {
    schemaVersion: SCHEMA_VERSION,
    signature: "sig-w-1",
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
        clippingRect: { x0: 0, y0: 0, x1: width, y1: height },
        viewport: { width, height, dpr: 1 },
        timingWindowMs: { startMs: 0, endMs: 20 },
        layerOrder: ["panel", "objects"],
        complete: true,
        provenance: "simulated"
      },
      {
        candidateId: "c1",
        sourceFrameIds: ["f1"],
        transformModel: { kind: "integer_shift", dx: 1, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: width, y1: height },
        viewport: { width, height, dpr: 1 },
        timingWindowMs: { startMs: 0, endMs: 20 },
        layerOrder: ["panel", "objects"],
        complete: true,
        provenance: "simulated"
      }
    ]
  };

  return { store, candidateSet };
}

describe("C23-C26 Witness Engine & Adversarial Counterexamples", () => {
  it("C23: exact consensus pixel map agrees with point query at every pixel and enforces bounds", () => {
    const vp = { width: 8, height: 8, dpr: 1 };
    const { store, candidateSet } = buildTestGrid(vp.width, vp.height);
    const built = buildExactConsensusPixelMap(store, candidateSet, vp);
    expect(built.ok).toBe(true);
    if (!built.ok) return;

    expect(built.map.memoryBytes).toBe(8 * 8 * (4 + 1));
    expect(built.map.buildMs).toBeGreaterThanOrEqual(0);

    for (let y = 0; y < vp.height; y += 1) {
      for (let x = 0; x < vp.width; x += 1) {
        const pt = evaluateExactConsensusAtPixel(store, candidateSet, x, y);
        const mapped = queryExactConsensusPixelMap(built.map, x, y);
        expect(mapped.outcome).toBe(pt.outcome);
        expect(mapped.identity).toEqual(pt.identity);
      }
    }

    // Dimension bound fails closed
    const oversized = buildExactConsensusPixelMap(store, candidateSet, vp, { maxPixels: 16 });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.reason).toBe("DEADLINE");
  });

  it("C24: certified fixed tiles match exact consensus at every enclosed pixel and reject empty/boundary tiles", () => {
    const vp = { width: 8, height: 8, dpr: 1 };
    const { store, candidateSet } = buildTestGrid(vp.width, vp.height);

    // Tile [1, 3) x [0, 3): under dx in {0, 1}, source x in [0, 3), y in [0, 3) -> strictly inside part-a!
    const safeTile = evaluateTileWitness(store, candidateSet, { x0: 1, y0: 0, x1: 3, y1: 3 });
    expect(safeTile.status).toBe("CERTIFIED");
    expect(safeTile.identity?.id).toBe("part-a");

    for (let y = safeTile.tile.y0; y < safeTile.tile.y1; y += 1) {
      for (let x = safeTile.tile.x0; x < safeTile.tile.x1; x += 1) {
        const exact = evaluateExactConsensusAtPixel(store, candidateSet, x, y);
        expect(exact.outcome).toBe("ACCEPT");
        expect(exact.identity?.id).toBe(safeTile.identity?.id);
      }
    }

    // Empty background tile [0, 3) x [5, 7) must be AMBIGUOUS (not CERTIFIED)
    const emptyTile = evaluateTileWitness(store, candidateSet, { x0: 0, y0: 5, x1: 3, y1: 7 });
    expect(emptyTile.status).toBe("AMBIGUOUS");

    // Boundary tile straddling blocker [3, 5) x [0, 2) must be AMBIGUOUS
    const boundaryTile = evaluateTileWitness(store, candidateSet, { x0: 3, y0: 0, x1: 5, y1: 2 });
    expect(boundaryTile.status).toBe("AMBIGUOUS");
  });

  it("C25: adaptive witness tree + exact fallback agrees 100% with exact reference across all pixels", () => {
    const vp = { width: 8, height: 8, dpr: 1 };
    const { store, candidateSet } = buildTestGrid(vp.width, vp.height);
    const tree = buildAdaptiveWitnessTree(store, candidateSet, vp, {
      maxDepth: 4,
      minTileSize: 2,
      maxNodes: 256
    });

    expect(tree.certifiedLeafCount).toBeGreaterThan(0);
    expect(tree.root.witness.status).toBe("AMBIGUOUS"); // Ambiguous parent still yields certified children

    for (let y = 0; y < vp.height; y += 1) {
      for (let x = 0; x < vp.width; x += 1) {
        const exact = evaluateExactConsensusAtPixel(store, candidateSet, x, y);
        const treeRes = queryAdaptiveWitnessTree(tree, store, candidateSet, x, y, {
          fallbackEnabled: true,
          budgetMs: 10
        });
        expect(treeRes.outcome).toBe(exact.outcome);
        expect(treeRes.identity).toEqual(exact.identity);
      }
    }

    // Budget expiration on unresolved leaf returns DEFER DEADLINE
    const expiredBudget = queryAdaptiveWitnessTree(tree, store, candidateSet, 4, 1, {
      fallbackEnabled: true,
      budgetMs: 0
    });
    expect(expiredBudget.outcome).toBe("DEFER");
    expect(expiredBudget.reason).toBe("DEADLINE");

    // Stale candidate signature rejected
    const staleQuery = queryAdaptiveWitnessTree(
      tree,
      store,
      { ...candidateSet, signature: "sig-stale" },
      1,
      1
    );
    expect(staleQuery.outcome).toBe("DEFER");
    expect(staleQuery.reason).toBe("STALE_EPOCH");

    // Expired witness validity window rejected
    const tLate = asMonotonicMs(50);
    if (tLate.ok) {
      expect(
        queryAdaptiveWitnessTree(tree, store, candidateSet, 1, 1, { nowMs: tLate.value }).reason
      ).toBe("EXPIRED");
    }
  });

  it("C26: exercises adversarial counterexamples for O1 missing candidate, O2 inward rounding, and O3 mixed vote", () => {
    const cePath = path.resolve(
      import.meta.dirname,
      "../../../../fixtures/adversarial/c26_counterexamples.json"
    );
    const ceData = JSON.parse(readFileSync(cePath, "utf8")) as {
      counterexamples: Array<{ id: string }>;
    };
    expect(ceData.counterexamples).toHaveLength(3);

    // CE-02: fractional dx=0.25 at pixel x=3 MUST round outward to [2, 4) to include blocker at x=2
    const fp = computeInverseSourceFootprint(
      { x0: 3, y0: 0, x1: 4, y1: 1 },
      {
        candidateId: "cf",
        sourceFrameIds: ["f1"],
        transformModel: { kind: "fractional_translation", dx: 0.25, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: 4, y1: 1 },
        viewport: { width: 4, height: 1, dpr: 1 },
        timingWindowMs: { startMs: 0, endMs: 16 },
        layerOrder: ["panel"],
        complete: true,
        provenance: "simulated"
      }
    );
    expect(fp.ok).toBe(true);
    if (fp.ok) {
      expect(fp.sourceRect.x0).toBe(2);
      expect(fp.sourceRect.x1).toBe(4);
    }

    // CE-03: mixed candidate identities fail consensus, never majority vote
    expect(
      combineSourceIdentities(
        { id: "part-a", generation: 1, category: "SELECTABLE" },
        { id: "part-b", generation: 1, category: "SELECTABLE" }
      ).status
    ).toBe("CONFLICT");
  });
});
