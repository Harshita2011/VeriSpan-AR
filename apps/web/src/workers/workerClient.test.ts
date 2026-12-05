import { describe, expect, it } from "vitest";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "@verispan/core";
import { SCHEMA_VERSION, type CandidateSet, type FrameRecord } from "@verispan/schema";
import {
  FencedWitnessWorkerClient,
  type WorkerTransport
} from "./witnessWorkerClient";
import { executeWitnessWorkerJob } from "./witnessWorker";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeStoreAndSet(sig: string, width = 32, height = 32) {
  const store = new ImmutableFrameStore(4);
  const entries: SnapshotIdentityEntry[] = [
    { id: "target-a", generation: 1, category: "SELECTABLE", eligible: true }
  ];
  const slots = new Int32Array(width * height).fill(1);
  const depth = new Float64Array(width * height).fill(2);
  const frame: FrameRecord = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "c44-worker",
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
  store.submit({ frame, entries, identitySlots: slots, depthMeters: depth });
  const candidateSet: CandidateSet = {
    schemaVersion: SCHEMA_VERSION,
    signature: sig,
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
        timingWindowMs: { startMs: 0, endMs: 100 },
        layerOrder: ["objects"],
        complete: true,
        provenance: "simulated"
      }
    ]
  };
  return { store, candidateSet, vp: { width, height, dpr: 1 } };
}

describe("C44 FencedWitnessWorkerClient & Memory Budget", () => {
  it("fences superseded worker responses, bounds memory LRU, and recovers from crash/context loss", async () => {
    const resolvers: Array<() => void> = [];
    const deferredTransport: WorkerTransport = {
      postJob: (req) =>
        new Promise((resolve) => {
          resolvers.push(() => {
            resolve(executeWitnessWorkerJob(req).response);
          });
        }),
      terminate: () => {}
    };

    const client = new FencedWitnessWorkerClient({
      maxEntries: 2,
      maxQueueDepth: 2,
      maxMemoryBytes: 64 * 1024,
      transport: deferredTransport
    });

    const a = makeStoreAndSet("sig-1");
    const b = makeStoreAndSet("sig-2");

    // Launch job 1 then supersede with job 2 before job 1 resolves
    const p1 = client.computeMapFenced({ store: a.store, candidateSet: a.candidateSet, viewport: a.vp, nowMs: 10 });
    const p2 = client.computeMapFenced({ store: b.store, candidateSet: b.candidateSet, viewport: b.vp, nowMs: 20 });

    // Resolve both in arrival order -> job 1 is discarded stale, job 2 commits to cache
    resolvers[0]!();
    resolvers[1]!();

    const r1 = await p1;
    const r2 = await p2;
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.reason).toBe("SUPERSESSION_DROPPED");
    expect(r2.ok).toBe(true);

    // LRU memory bound test across 3 entries with maxEntries=2
    const syncClient = new FencedWitnessWorkerClient({ maxEntries: 2 });
    const s1 = makeStoreAndSet("lru-1");
    const s2 = makeStoreAndSet("lru-2");
    const s3 = makeStoreAndSet("lru-3");
    await syncClient.computeMapFenced({ store: s1.store, candidateSet: s1.candidateSet, viewport: s1.vp, nowMs: 1 });
    await syncClient.computeMapFenced({ store: s2.store, candidateSet: s2.candidateSet, viewport: s2.vp, nowMs: 2 });
    await syncClient.computeMapFenced({ store: s3.store, candidateSet: s3.candidateSet, viewport: s3.vp, nowMs: 3 });

    const tel = syncClient.getTelemetry();
    expect(tel.budget.entryCount).toBe(2);
    expect(tel.budget.evictionCount).toBe(1);

    // Simulated context loss clears cache & increments crash counter
    syncClient.handleContextLost();
    expect(syncClient.getTelemetry().crashResetCount).toBe(1);
    expect(syncClient.getTelemetry().budget.entryCount).toBe(0);
  });
});
