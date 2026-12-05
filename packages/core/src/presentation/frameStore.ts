import {
  validateFrameRecord,
  type FrameRecord,
  type NonAcceptReasonCode,
  type SourceIdentityCategory
} from "@verispan/schema";
import { asMonotonicMs, type MonotonicMs } from "../geometry/time";

export interface SnapshotIdentityEntry {
  readonly id: string;
  readonly generation: number;
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
  readonly label?: string;
}

export interface FrameSnapshotInput {
  readonly frame: FrameRecord;
  readonly entries: readonly SnapshotIdentityEntry[];
  readonly identitySlots: Int32Array;
  readonly depthMeters: Float64Array;
  readonly taskPermissions?: Readonly<Record<string, boolean>>;
  readonly ttlMs?: number;
}

export interface ImmutableFrameSnapshot {
  readonly frame: FrameRecord;
  readonly entries: readonly SnapshotIdentityEntry[];
  readonly identitySlots: Int32Array;
  readonly depthMeters: Float64Array;
  readonly taskPermissions: Readonly<Record<string, boolean>>;
  readonly expiresAtMs: MonotonicMs | null;
  readonly checksum: string;
}

export type SnapshotLookupResult =
  | { readonly ok: true; readonly snapshot: ImmutableFrameSnapshot }
  | { readonly ok: false; readonly reason: NonAcceptReasonCode; readonly detail: string };

/**
 * Deterministic 32-bit FNV-1a structural checksum over frame epochs, dimensions,
 * entry table, and ID buffer contents.
 */
function computeSnapshotChecksum(
  frame: FrameRecord,
  entries: readonly SnapshotIdentityEntry[],
  identitySlots: Int32Array
): string {
  let hash = 0x811c9dc5;
  const mixByte = (b: number) => {
    hash ^= b & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  };
  const mixStr = (s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      mixByte(s.charCodeAt(i));
    }
    mixByte(0);
  };

  mixStr(frame.frameId);
  mixStr(
    `${frame.sceneEpoch}:${frame.taskEpoch}:${frame.viewportEpoch}:${frame.poseEpoch}:${frame.viewport.width}x${frame.viewport.height}`
  );
  for (const e of entries) {
    mixStr(`${e.id}#${e.generation}:${e.category}:${e.eligible ? 1 : 0}`);
  }
  const stride = Math.max(1, Math.floor(identitySlots.length / 256));
  for (let i = 0; i < identitySlots.length; i += stride) {
    const val = identitySlots[i]!;
    mixByte(val & 0xff);
    mixByte((val >>> 8) & 0xff);
  }
  return `fnv1a:${hash.toString(16).padStart(8, "0")}`;
}

function deepFreezeFrame(frame: FrameRecord): FrameRecord {
  return Object.freeze({
    ...frame,
    viewport: Object.freeze({ ...frame.viewport }),
    projection: Object.freeze([...frame.projection]) as FrameRecord["projection"],
    view: Object.freeze([...frame.view]) as FrameRecord["view"]
  });
}

/**
 * Bounded, immutable frame snapshot store (C13).
 * Defensively copies buffers, objects, and permissions at submit time so subsequent
 * scene mutations cannot alter historical snapshots.
 */
export class ImmutableFrameStore {
  private readonly maxFrames: number;
  private readonly snapshots = new Map<string, ImmutableFrameSnapshot>();
  private readonly insertionOrder: string[] = [];

  public constructor(maxFrames = 64) {
    if (!Number.isInteger(maxFrames) || maxFrames <= 0) {
      throw new RangeError(`maxFrames must be a positive integer, got ${maxFrames}`);
    }
    this.maxFrames = maxFrames;
  }

  public size(): number {
    return this.snapshots.size;
  }

  public submit(input: FrameSnapshotInput): SnapshotLookupResult {
    const validation = validateFrameRecord(input.frame);
    if (!validation.ok) {
      return {
        ok: false,
        reason: "UNKNOWN_PRESENTATION",
        detail: validation.issues.map((i) => i.message).join("; ")
      };
    }

    const expectedLen = input.frame.viewport.width * input.frame.viewport.height;
    if (
      input.identitySlots.length !== expectedLen ||
      input.depthMeters.length !== expectedLen
    ) {
      return {
        ok: false,
        reason: "INVALID_COORDINATE",
        detail: `Buffer length mismatch: expected ${expectedLen}, got id=${input.identitySlots.length}, depth=${input.depthMeters.length}`
      };
    }

    let expiresAtMs: MonotonicMs | null = null;
    if (input.ttlMs !== undefined) {
      if (!Number.isFinite(input.ttlMs) || input.ttlMs <= 0) {
        return {
          ok: false,
          reason: "EXPIRED",
          detail: `Invalid snapshot ttlMs: ${input.ttlMs}`
        };
      }
      const exp = asMonotonicMs(input.frame.monotonicSubmitMs + input.ttlMs);
      if (!exp.ok) {
        return { ok: false, reason: "EXPIRED", detail: exp.detail };
      }
      expiresAtMs = exp.value;
    }

    // Defensive copies & deep freeze isolate historical snapshot from live scene edits.
    const frozenFrame = deepFreezeFrame(input.frame);
    const copiedEntries = Object.freeze(
      input.entries.map((entry) => Object.freeze({ ...entry }))
    );
    const copiedIdSlots = input.identitySlots.slice();
    const copiedDepth = input.depthMeters.slice();
    const copiedPermissions = Object.freeze({ ...(input.taskPermissions ?? {}) });
    const checksum = computeSnapshotChecksum(frozenFrame, copiedEntries, copiedIdSlots);

    const snapshot: ImmutableFrameSnapshot = Object.freeze({
      frame: frozenFrame,
      entries: copiedEntries,
      identitySlots: copiedIdSlots,
      depthMeters: copiedDepth,
      taskPermissions: copiedPermissions,
      expiresAtMs,
      checksum
    });

    const id = frozenFrame.frameId;
    if (this.snapshots.has(id)) {
      const idx = this.insertionOrder.indexOf(id);
      if (idx >= 0) this.insertionOrder.splice(idx, 1);
    }
    this.snapshots.set(id, snapshot);
    this.insertionOrder.push(id);

    while (this.insertionOrder.length > this.maxFrames) {
      const evictedId = this.insertionOrder.shift();
      if (evictedId !== undefined) {
        this.snapshots.delete(evictedId);
      }
    }

    return { ok: true, snapshot };
  }

  public get(frameId: string, nowMs?: MonotonicMs): SnapshotLookupResult {
    if (!frameId || typeof frameId !== "string") {
      return { ok: false, reason: "UNKNOWN_PRESENTATION", detail: "Missing frameId" };
    }
    const snap = this.snapshots.get(frameId);
    if (!snap) {
      return {
        ok: false,
        reason: "UNKNOWN_PRESENTATION",
        detail: `Snapshot '${frameId}' missing or evicted`
      };
    }
    if (!snap.frame.complete) {
      return {
        ok: false,
        reason: "UNKNOWN_PRESENTATION",
        detail: `Snapshot '${frameId}' is incomplete`
      };
    }
    if (nowMs !== undefined && snap.expiresAtMs !== null && nowMs > snap.expiresAtMs) {
      return {
        ok: false,
        reason: "EXPIRED",
        detail: `Snapshot '${frameId}' expired at ${snap.expiresAtMs} ms`
      };
    }
    return { ok: true, snapshot: snap };
  }

  public getLatest(nowMs?: MonotonicMs): SnapshotLookupResult {
    const latestId = this.insertionOrder[this.insertionOrder.length - 1];
    if (!latestId) {
      return {
        ok: false,
        reason: "UNKNOWN_PRESENTATION",
        detail: "FrameStore has no submitted snapshots"
      };
    }
    return this.get(latestId, nowMs);
  }

  public clear(): void {
    this.snapshots.clear();
    this.insertionOrder.length = 0;
  }
}
