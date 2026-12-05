import { SCHEMA_VERSION, type FrameRecord } from "@verispan/schema";
import { describe, expect, it } from "vitest";
import { ImmutableFrameStore, type SnapshotIdentityEntry } from "./frameStore";
import { pickFromFrameStore } from "./picking";

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

function makeFrame(frameId: string, viewportEpoch = 1, trackingValid = true): FrameRecord {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "sess-c14",
    frameId,
    sceneEpoch: 1,
    taskEpoch: 1,
    viewportEpoch,
    poseEpoch: 1,
    monotonicSubmitMs: 100,
    viewport: { width: 4, height: 4, dpr: 1 },
    projection: IDENTITY_MATRIX,
    view: IDENTITY_MATRIX,
    sourceIdentityMapRef: `mem:${frameId}:id`,
    depthRef: `mem:${frameId}:depth`,
    geometryRef: `mem:${frameId}:geom`,
    complete: true,
    trackingValid,
    calibrationMode: "simulated"
  };
}

describe("C14 Current and Historical Picking", () => {
  it("reflects A-to-B movement in latest pick while preserving historical frame identity", () => {
    const store = new ImmutableFrameStore(8);
    const entries: SnapshotIdentityEntry[] = [
      { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true },
      { id: "part-b", generation: 1, category: "SELECTABLE", eligible: true },
      { id: "blocker", generation: 1, category: "BLOCKER", eligible: false }
    ];

    // Frame f1: pixel (1,1) has part-a (slot 1), pixel (2,2) has blocker (slot 3), pixel (3,3) has depth tie (-1)
    const id1 = new Int32Array(16).fill(0);
    const d1 = new Float64Array(16).fill(Number.POSITIVE_INFINITY);
    id1[1 * 4 + 1] = 1;
    d1[1 * 4 + 1] = 2.0;
    id1[2 * 4 + 2] = 3;
    d1[2 * 4 + 2] = 1.0;
    id1[3 * 4 + 3] = -1;
    d1[3 * 4 + 3] = Number.NaN;
    store.submit({ frame: makeFrame("f1"), entries, identitySlots: id1, depthMeters: d1 });

    // Frame f2: object moved -> pixel (1,1) now has part-b (slot 2)
    const id2 = new Int32Array(16).fill(0);
    const d2 = new Float64Array(16).fill(Number.POSITIVE_INFINITY);
    id2[1 * 4 + 1] = 2;
    d2[1 * 4 + 1] = 2.0;
    store.submit({ frame: makeFrame("f2"), entries, identitySlots: id2, depthMeters: d2 });

    const coord = { kind: "pixel" as const, x: 1.5, y: 1.5 };
    const latest = pickFromFrameStore(store, { policy: "latest", coordinate: coord });
    expect(latest.outcome).toBe("ACCEPT");
    expect(latest.frameId).toBe("f2");
    expect(latest.identity).toEqual({ id: "part-b", generation: 1 });

    const historical = pickFromFrameStore(store, {
      policy: "historical",
      frameId: "f1",
      coordinate: coord
    });
    expect(historical.outcome).toBe("ACCEPT");
    expect(historical.frameId).toBe("f1");
    expect(historical.identity).toEqual({ id: "part-a", generation: 1 });

    // Blocker -> REJECT, Background -> REJECT, Tie (-1) -> DEFER UNKNOWN_PRESENTATION
    expect(
      pickFromFrameStore(store, {
        policy: "historical",
        frameId: "f1",
        coordinate: { kind: "pixel", x: 2.5, y: 2.5 }
      }).outcome
    ).toBe("REJECT");

    expect(
      pickFromFrameStore(store, {
        policy: "historical",
        frameId: "f1",
        coordinate: { kind: "pixel", x: 0.5, y: 0.5 }
      }).hitCategory
    ).toBe("BACKGROUND");

    const tie = pickFromFrameStore(store, {
      policy: "historical",
      frameId: "f1",
      coordinate: { kind: "pixel", x: 3.5, y: 3.5 }
    });
    expect(tie.outcome).toBe("DEFER");
    expect(tie.reason).toBe("UNKNOWN_PRESENTATION");
  });

  it("rejects out-of-bounds coordinates and defers on viewport resize epoch mismatch or tracking loss", () => {
    const store = new ImmutableFrameStore(4);
    const id1 = new Int32Array(16).fill(1);
    const d1 = new Float64Array(16).fill(2.0);
    const entries: SnapshotIdentityEntry[] = [
      { id: "part-a", generation: 1, category: "SELECTABLE", eligible: true }
    ];
    store.submit({ frame: makeFrame("f1", 2, true), entries, identitySlots: id1, depthMeters: d1 });

    // Resize epoch mismatch defers STALE_EPOCH
    const stale = pickFromFrameStore(store, {
      policy: "latest",
      coordinate: { kind: "normalized", x: 0.5, y: 0.5 },
      expectedViewportEpoch: 1
    });
    expect(stale.outcome).toBe("DEFER");
    expect(stale.reason).toBe("STALE_EPOCH");

    // Out-of-bounds pixel rejects INVALID_COORDINATE
    const oob = pickFromFrameStore(store, {
      policy: "latest",
      coordinate: { kind: "pixel", x: 4.0, y: 1.0 }
    });
    expect(oob.outcome).toBe("REJECT");
    expect(oob.reason).toBe("INVALID_COORDINATE");

    // Tracking loss defers NO_TRACKING
    store.submit({ frame: makeFrame("f2", 2, false), entries, identitySlots: id1, depthMeters: d1 });
    const lost = pickFromFrameStore(store, {
      policy: "latest",
      coordinate: { kind: "normalized", x: 0.5, y: 0.5 }
    });
    expect(lost.outcome).toBe("DEFER");
    expect(lost.reason).toBe("NO_TRACKING");
  });
});
