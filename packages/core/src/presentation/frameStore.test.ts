import { SCHEMA_VERSION, type FrameRecord } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { asMonotonicMs } from "../geometry/time";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "./frameStore";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeFrame(frameId: string, submitMs = 100): FrameRecord {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "sess-c13",
    frameId,
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch: 1,
    poseEpoch: 1,
    monotonicSubmitMs: submitMs,
    viewport: { width: 4, height: 4, dpr: 1 },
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

describe("C13 Immutable Frame Snapshots", () => {
  it("isolates stored snapshot from caller buffer and object mutations", () => {
    const store = new ImmutableFrameStore(4);
    const idBuf = new Int32Array(16).fill(1);
    const depthBuf = new Float64Array(16).fill(2.0);
    const entries: SnapshotIdentityEntry[] = [
      { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true }
    ];
    const perms: Record<string, boolean> = { "part-a": true };

    const res = store.submit({
      frame: makeFrame("f1", 100),
      entries,
      identitySlots: idBuf,
      depthMeters: depthBuf,
      taskPermissions: perms,
      ttlMs: 500
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const originalChecksum = res.snapshot.checksum;

    // Mutate caller's live buffers, entries, and permission map after submit
    idBuf.fill(2);
    depthBuf.fill(9.5);
    entries[0] = { id: "part-b", generation: 9, category: "BLOCKER", eligible: false };
    perms["part-a"] = false;

    const fetched = store.get("f1");
    expect(fetched.ok).toBe(true);
    if (!fetched.ok) return;

    expect(fetched.snapshot.identitySlots[0]).toBe(1);
    expect(fetched.snapshot.depthMeters[0]).toBe(2.0);
    expect(fetched.snapshot.entries[0]?.id).toBe("part-a");
    expect(fetched.snapshot.taskPermissions["part-a"]).toBe(true);
    expect(fetched.snapshot.checksum).toBe(originalChecksum);
    expect(Object.isFrozen(fetched.snapshot)).toBe(true);
    expect(Object.isFrozen(fetched.snapshot.frame)).toBe(true);
  });

  it("evicts oldest snapshots when exceeding maxFrames and fails closed on expiry or invalid refs", () => {
    const store = new ImmutableFrameStore(2);
    const idBuf = new Int32Array(16).fill(1);
    const depthBuf = new Float64Array(16).fill(2.0);
    const entries: SnapshotIdentityEntry[] = [
      { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true }
    ];

    expect(store.submit({ frame: makeFrame("f1", 10), entries, identitySlots: idBuf, depthMeters: depthBuf, ttlMs: 50 }).ok).toBe(true);
    expect(store.submit({ frame: makeFrame("f2", 20), entries, identitySlots: idBuf, depthMeters: depthBuf, ttlMs: 50 }).ok).toBe(true);
    expect(store.submit({ frame: makeFrame("f3", 30), entries, identitySlots: idBuf, depthMeters: depthBuf, ttlMs: 50 }).ok).toBe(true);

    expect(store.size()).toBe(2);
    expect(store.get("f1").ok).toBe(false); // Evicted

    const tValid = asMonotonicMs(65);
    const tExpired = asMonotonicMs(100);
    expect(tValid.ok && tExpired.ok).toBe(true);
    if (!tValid.ok || !tExpired.ok) return;

    expect(store.get("f2", tValid.value).ok).toBe(true);
    const expired = store.get("f2", tExpired.value);
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.reason).toBe("EXPIRED");

    // Incomplete frame fails closed on get()
    const incompleteFrame = { ...makeFrame("f4", 40), complete: false };
    expect(store.submit({ frame: incompleteFrame, entries, identitySlots: idBuf, depthMeters: depthBuf }).ok).toBe(true);
    expect(store.get("f4").ok).toBe(false);

    // Mismatched buffer size rejected on submit()
    expect(
      store.submit({
        frame: makeFrame("f-bad", 50),
        entries,
        identitySlots: new Int32Array(4),
        depthMeters: depthBuf
      }).ok
    ).toBe(false);
  });
});
