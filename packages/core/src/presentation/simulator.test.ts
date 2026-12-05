import { SCHEMA_VERSION, type FrameRecord } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "./frameStore";
import {
  buildCandidateStep,
  evaluateDiscreteCandidateConsensus,
  runExhaustive1DPresentationSuite
} from "./simulator";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeFrame(frameId: string, submitMs: number): FrameRecord {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "sess-c16",
    frameId,
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    monotonicSubmitMs: submitMs,
    viewport: { width: 6, height: 1, dpr: 1 },
    projection: IDENTITY_MATRIX,
    view: IDENTITY_MATRIX,
    sourceIdentityMapRef: `mem:${frameId}:id`,
    depthRef: `mem:${frameId}:depth`,
    geometryRef: `mem:${frameId}:geom`,
    complete: true,
    trackingValid: true,
    calibrationMode: "simulated"
  };
}

describe("C16 Presentation Simulator & Realized Oracle Isolation", () => {
  it("withholds realized truth from engineView and defers on candidate conflict or incomplete sets", () => {
    const store = new ImmutableFrameStore(8);
    const entries: SnapshotIdentityEntry[] = [
      { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true },
      { id: "part-b", generation: 1, category: "SELECTABLE", eligible: true }
    ];
    // 1x6 strip: [A, A, A, B, B, B]
    const idSlots = new Int32Array([1, 1, 1, 2, 2, 2]);
    const depth = new Float64Array(6).fill(2.0);
    const frame = makeFrame("f1", 100);
    store.submit({ frame, entries, identitySlots: idSlots, depthMeters: depth });

    const step = buildCandidateStep({
      seed: 42,
      stepIndex: 0,
      frame,
      candidates: [
        { candidateId: "c1", sourceFrameId: "f1", dx: 0, dy: 0 },
        { candidateId: "c2", sourceFrameId: "f1", dx: 1, dy: 0 }
      ]
    });

    // Engine view contains NO realizedTruth field
    expect("realizedTruth" in step.engineView).toBe(false);

    // Interior pixel x=1 -> source {1, 0} both in A -> ACCEPT A
    const interior = evaluateDiscreteCandidateConsensus(store, step.engineView.candidateSet, 1, 0);
    expect(interior.outcome).toBe("ACCEPT");
    expect(interior.identity?.id).toBe("part-a");

    // Boundary pixel x=3 -> source {3 (B), 2 (A)} -> DEFER CANDIDATE_CONFLICT
    const boundary = evaluateDiscreteCandidateConsensus(store, step.engineView.candidateSet, 3, 0);
    expect(boundary.outcome).toBe("DEFER");
    expect(boundary.reason).toBe("CANDIDATE_CONFLICT");

    // Incomplete candidate set must fail closed
    const incompleteStep = buildCandidateStep({
      seed: 42,
      stepIndex: 1,
      frame,
      candidates: [{ candidateId: "c1", sourceFrameId: "f1", dx: 0, dy: 0 }],
      complete: false
    });
    const incompleteRes = evaluateDiscreteCandidateConsensus(
      store,
      incompleteStep.engineView.candidateSet,
      1,
      0
    );
    expect(incompleteRes.outcome).toBe("DEFER");
    expect(incompleteRes.reason).toBe("UNKNOWN_PRESENTATION");
  });

  it("exhausts 882 tiny 1D cases with zero consensus wrong accepts vs non-zero nominal errors", () => {
    const report = runExhaustive1DPresentationSuite();
    expect(report.totalCases).toBe(882);
    expect(report.consensusAccepts + report.consensusDefers).toBe(882);
    expect(report.consensusWrongAccepts).toBe(0);
    expect(report.nominalWrongAccepts).toBeGreaterThan(0);
    expect(report.consensusAccepts).toBeGreaterThan(0);
    expect(report.consensusDefers).toBeGreaterThan(0);
  });
});
