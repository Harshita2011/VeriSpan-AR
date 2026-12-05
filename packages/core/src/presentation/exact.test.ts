import { readFileSync } from "node:fs";
import path from "node:path";
import { SCHEMA_VERSION, type CandidateSet, type FrameRecord, type SourceIdentityCategory } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "./frameStore";
import { evaluateExactConsensusAtPixel } from "./exact";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

interface DiffCell {
  category: SourceIdentityCategory;
  id: string | null;
  generation: number;
  eligible: boolean;
}

interface DiffFixture {
  frames: Record<string, { width: number; height: number; complete: boolean; cells: DiffCell[] }>;
  cases: Array<{
    name: string;
    query: { x: number; y: number };
    permissions: Record<string, boolean>;
    candidateSet: CandidateSet;
    expected: { outcome: string; reason: string; id?: string; generation?: number };
  }>;
}

const fixturePath = path.resolve(
  import.meta.dirname,
  "../../../../fixtures/public_synthetic/c19_c20_differential.json"
);
const diffFixture = JSON.parse(readFileSync(fixturePath, "utf8")) as DiffFixture;

describe("C20 Exact TS Consensus Baseline & Differential Fixture", () => {
  it("matches all shared C19/C20 differential oracle cases exactly", () => {
    const f1 = diffFixture.frames["f1"]!;

    for (const tc of diffFixture.cases) {
      const store = new ImmutableFrameStore(4);
      const entries: SnapshotIdentityEntry[] = [];
      const slotMap = new Map<string, number>();
      const idSlots = new Int32Array(f1.width * f1.height);
      const depth = new Float64Array(f1.width * f1.height).fill(2.0);

      for (let i = 0; i < f1.cells.length; i += 1) {
        const cell = f1.cells[i]!;
        if (cell.category === "BACKGROUND") {
          idSlots[i] = 0;
          depth[i] = Number.POSITIVE_INFINITY;
        } else if (cell.category === "UNKNOWN" || cell.category === "MIXED" || cell.category === "HOLE") {
          idSlots[i] = -1;
          depth[i] = Number.NaN;
        } else {
          const key = `${cell.id ?? ""}#${cell.generation}:${cell.category}:${cell.eligible}`;
          let slot = slotMap.get(key);
          if (!slot) {
            entries.push({
              id: cell.id ?? "unnamed",
              generation: cell.generation,
              category: cell.category,
              eligible: cell.eligible
            });
            slot = entries.length;
            slotMap.set(key, slot);
          }
          idSlots[i] = slot;
        }
      }

      const frameRecord: FrameRecord = {
        schemaVersion: SCHEMA_VERSION,
        sessionId: "diff-c20",
        frameId: "f1",
        sceneEpoch: 1,
        taskEpoch: 1,
        viewportEpoch: 1,
        poseEpoch: 1,
        monotonicSubmitMs: 0,
        viewport: { width: f1.width, height: f1.height, dpr: 1 },
        projection: IDENTITY_MATRIX,
        view: IDENTITY_MATRIX,
        sourceIdentityMapRef: "diff:f1:id",
        depthRef: "diff:f1:depth",
        geometryRef: "diff:f1:geom",
        complete: f1.complete,
        trackingValid: true,
        calibrationMode: "simulated"
      };

      store.submit({
        frame: frameRecord,
        entries,
        identitySlots: idSlots,
        depthMeters: depth,
        taskPermissions: tc.permissions
      });

      const decision = evaluateExactConsensusAtPixel(
        store,
        tc.candidateSet,
        tc.query.x,
        tc.query.y
      );

      expect(decision.outcome, tc.name).toBe(tc.expected.outcome);
      expect(decision.reason, tc.name).toBe(tc.expected.reason);
      if (tc.expected.id !== undefined) {
        expect(decision.identity?.id, tc.name).toBe(tc.expected.id);
        expect(decision.identity?.generation, tc.name).toBe(tc.expected.generation);
      }
    }
  });
});
