import {
  SCHEMA_VERSION,
  type CandidateSet,
  type FrameRecord,
  type InputRequest
} from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "../presentation/frameStore";
import { buildAdaptiveWitnessTree } from "../witness/tree";
import { OrderedEventQueue } from "./events";
import { buildLinkedConfirmationRequest, dispatchPolicySelection } from "./policies";
import { AtomicCommitOwner } from "./store";
import { WorkerJobFence } from "./workerProtocol";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeSetup(): {
  store: ImmutableFrameStore;
  candidateSet: CandidateSet;
  commitOwner: AtomicCommitOwner;
  epochs: { sceneEpoch: number; taskEpoch: number; viewportEpoch: number; poseEpoch: number };
} {
  const store = new ImmutableFrameStore(8);
  const entries: SnapshotIdentityEntry[] = [
    { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true }
  ];
  const idSlots = new Int32Array(16).fill(1);
  const depth = new Float64Array(16).fill(2.0);
  const epochs = { sceneEpoch: 1, taskEpoch: 1, viewportEpoch: 1, poseEpoch: 1 };

  const frame: FrameRecord = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "c27-test",
    frameId: "f1",
    ...epochs,
    monotonicSubmitMs: 100,
    viewport: { width: 4, height: 4, dpr: 1 },
    projection: IDENTITY_MATRIX,
    view: IDENTITY_MATRIX,
    sourceIdentityMapRef: "c27:f1:id",
    depthRef: "c27:f1:depth",
    geometryRef: "c27:f1:geom",
    complete: true,
    trackingValid: true,
    calibrationMode: "simulated"
  };
  store.submit({ frame, entries, identitySlots: idSlots, depthMeters: depth });

  const candidateSet: CandidateSet = {
    schemaVersion: SCHEMA_VERSION,
    signature: "sig-c27-1",
    ...epochs,
    complete: true,
    uncertaintyModel: "controlled_discrete",
    candidates: [
      {
        candidateId: "c0",
        sourceFrameIds: ["f1"],
        transformModel: { kind: "integer_shift", dx: 0, dy: 0 },
        filterSupport: { kind: "nearest", radiusPx: 0 },
        clippingRect: { x0: 0, y0: 0, x1: 4, y1: 4 },
        viewport: { width: 4, height: 4, dpr: 1 },
        timingWindowMs: { startMs: 100, endMs: 120 },
        layerOrder: ["panel"],
        complete: true,
        provenance: "simulated"
      }
    ]
  };

  const commitOwner = new AtomicCommitOwner();
  commitOwner.upsertObject({
    id: "part-a",
    generation: 1,
    eligible: true,
    permitted: true
  });

  return { store, candidateSet, commitOwner, epochs };
}

function makeRequest(requestId: string, overrides: Partial<InputRequest> = {}): InputRequest {
  return {
    schemaVersion: SCHEMA_VERSION,
    requestId,
    candidateSignature: "sig-c27-1",
    frameId: "f1",
    coordinate: { kind: "pixel", x: 1.5, y: 1.5 },
    action: "select",
    policy: "exact",
    requestedIdentity: { id: "part-a", generation: 1 },
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    monotonicEventMs: 110,
    ...overrides
  };
}

describe("C27 Atomic Request State Owner", () => {
  it("applies exact 1 mutation on accept and guarantees terminal idempotence for duplicates", () => {
    const { store, candidateSet, commitOwner, epochs } = makeSetup();
    const req = makeRequest("req-1");

    const first = dispatchPolicySelection(req, {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 112
    });
    expect(first.commitResult.outcome).toBe("ACCEPT");
    expect(first.commitResult.effectCount).toBe(1);
    expect(first.commitResult.idempotentReplay).toBe(false);
    expect(commitOwner.getMutations()).toHaveLength(1);

    // Duplicate accepted requestId -> returns recorded outcome with 0 new effects
    const dup = dispatchPolicySelection(req, {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 115
    });
    expect(dup.commitResult.outcome).toBe("ACCEPT");
    expect(dup.commitResult.effectCount).toBe(0);
    expect(dup.commitResult.idempotentReplay).toBe(true);
    expect(commitOwner.getMutations()).toHaveLength(1);
  });

  it("rejects/defers stale epochs, delete-recreate generation bump, permission revoke, expired signature, and supports linked confirmation", () => {
    const { store, candidateSet, commitOwner, epochs } = makeSetup();

    // 1. Stale epoch -> DEFER STALE_EPOCH, then duplicate returns DEFER
    const staleReq = makeRequest("req-stale", { poseEpoch: 0 });
    const staleRes = dispatchPolicySelection(staleReq, {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 110
    });
    expect(staleRes.commitResult.outcome).toBe("DEFER");
    expect(staleRes.commitResult.reason).toBe("STALE_EPOCH");
    expect(staleRes.requiresFreshConfirmation).toBe(true);

    // Linked fresh confirmation succeeds
    const confirmReq = buildLinkedConfirmationRequest(
      staleReq,
      "req-confirm-1",
      candidateSet.signature,
      epochs,
      115
    );
    const confirmRes = dispatchPolicySelection(confirmReq, {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 116
    });
    expect(confirmRes.commitResult.outcome).toBe("ACCEPT");
    expect(commitOwner.getMutations()[0]?.linkedRequestId).toBe("req-stale");

    // 2. Delete & recreate object with bumped generation 2 -> REJECT GENERATION_MISMATCH
    commitOwner.removeObject("part-a");
    commitOwner.upsertObject({ id: "part-a", generation: 2, eligible: true, permitted: true });
    const genRes = dispatchPolicySelection(makeRequest("req-gen"), {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 118
    });
    expect(genRes.commitResult.outcome).toBe("REJECT");
    expect(genRes.commitResult.reason).toBe("GENERATION_MISMATCH");

    // Duplicate rejected ID replays REJECT with 0 effects
    const genDup = dispatchPolicySelection(makeRequest("req-gen"), {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 119
    });
    expect(genDup.commitResult.outcome).toBe("REJECT");
    expect(genDup.commitResult.idempotentReplay).toBe(true);

    // 3. Permission revoke -> REJECT PERMISSION_DENIED
    commitOwner.upsertObject({ id: "part-a", generation: 1, eligible: true, permitted: false });
    const permRes = dispatchPolicySelection(makeRequest("req-perm"), {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 120
    });
    expect(permRes.commitResult.outcome).toBe("REJECT");
    expect(permRes.commitResult.reason).toBe("PERMISSION_DENIED");

    // 4. Expired candidate signature -> DEFER EXPIRED
    commitOwner.setPermission("part-a", true);
    const expRes = commitOwner.submitRequest(makeRequest("req-exp"), {
      candidateSet,
      decision: { outcome: "ACCEPT", reason: "EXACT_AGREEMENT", candidateIdentity: { id: "part-a", generation: 1 } },
      currentEpochs: epochs,
      nowMs: 250,
      signatureExpiresAtMs: 200
    });
    expect(expRes.outcome).toBe("DEFER");
    expect(expRes.reason).toBe("EXPIRED");
  });
});

describe("C28 Ordered Event Queue & Worker Fencing + C31 Policy Routing", () => {
  it("handles reordered events, gaps, deadlines, and discards stale worker results", () => {
    const queue = new OrderedEventQueue<string>(2, 50);

    // Arrive #2 first -> buffered, prefix stays 0, gap flagged
    const r2 = queue.ingest({ sequence: 2, monotonicMs: 20, payload: "ev2" }, 20);
    expect(r2.readyBatch).toEqual([]);
    expect(r2.completePrefixSeq).toBe(0);
    expect(r2.hasGap).toBe(true);

    // Tab pause / gap wait exceeds 50ms -> DEADLINE
    expect(queue.hasPendingGap(90)).toEqual({ hasGap: true, reason: "DEADLINE" });

    // Arrive #1 -> drains #1 and #2 in strict order
    const r1 = queue.ingest({ sequence: 1, monotonicMs: 10, payload: "ev1" }, 30);
    expect(r1.readyBatch.map((e) => e.sequence)).toEqual([1, 2]);
    expect(r1.completePrefixSeq).toBe(2);
    expect(r1.hasGap).toBe(false);

    // Worker fencing rejects stale job ID, epoch mismatch, and deadline expiry
    const fence = new WorkerJobFence();
    const job1 = fence.issueJob({
      inputSignature: "sig-1",
      sceneEpoch: 1,
      viewportEpoch: 1,
      issuedAtMs: 100,
      timeoutMs: 30
    });
    const job2 = fence.issueJob({
      inputSignature: "sig-2",
      sceneEpoch: 2,
      viewportEpoch: 1,
      issuedAtMs: 105,
      timeoutMs: 30
    });

    const staleJob = fence.receiveResult(
      { workerJobId: job1.workerJobId, inputSignature: "sig-1", sceneEpoch: 1, viewportEpoch: 1, payload: "old" },
      110,
      { sceneEpoch: 2, viewportEpoch: 1 }
    );
    expect(staleJob).toEqual({ accepted: false, status: "DISCARDED_STALE", reason: "STALE_EPOCH" });

    const expiredJob = fence.receiveResult(
      { workerJobId: job2.workerJobId, inputSignature: "sig-2", sceneEpoch: 2, viewportEpoch: 1, payload: "late" },
      140,
      { sceneEpoch: 2, viewportEpoch: 1 }
    );
    expect(expiredJob).toEqual({ accepted: false, status: "DISCARDED_STALE", reason: "DEADLINE" });

    const job3 = fence.issueJob({
      inputSignature: "sig-3",
      sceneEpoch: 2,
      viewportEpoch: 1,
      issuedAtMs: 150,
      timeoutMs: 30
    });
    const okJob = fence.receiveResult(
      { workerJobId: job3.workerJobId, inputSignature: "sig-3", sceneEpoch: 2, viewportEpoch: 1, payload: "ok" },
      165,
      { sceneEpoch: 2, viewportEpoch: 1 }
    );
    expect(okJob).toEqual({ accepted: true, payload: "ok" });
  });

  it("C31: routes witness policy and never silently downgrades when witness tree is missing", () => {
    const { store, candidateSet, commitOwner, epochs } = makeSetup();
    const tree = buildAdaptiveWitnessTree(store, candidateSet, { width: 4, height: 4, dpr: 1 });

    // Missing tree -> DEFER UNKNOWN_PRESENTATION (never downgrades to latest)
    const missingTreeRes = dispatchPolicySelection(makeRequest("req-no-tree", { policy: "witness" }), {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 110
    });
    expect(missingTreeRes.commitResult.outcome).toBe("DEFER");
    expect(missingTreeRes.commitResult.reason).toBe("UNKNOWN_PRESENTATION");

    // Valid tree -> ACCEPT WITNESS_CERTIFIED
    const withTreeRes = dispatchPolicySelection(makeRequest("req-with-tree", { policy: "witness" }), {
      store,
      candidateSet,
      commitOwner,
      currentEpochs: epochs,
      nowMs: 110,
      witnessTree: tree
    });
    expect(withTreeRes.commitResult.outcome).toBe("ACCEPT");
    expect(withTreeRes.commitResult.reason).toBe("WITNESS_CERTIFIED");
  });
});
