import type {
  CommitOutcome,
  NonAcceptReasonCode,
  ObjectIdentity,
  ReasonCode,
  SourceIdentityCategory
} from "@verispan/schema";
import {
  cssToBufferPixel,
  normalizedToBufferPixel,
  pixelPointToIndex,
  type CssPoint,
  type CssRect,
  type NormalizedPoint,
  type PixelPoint
} from "../geometry/coordinates";
import type { MonotonicMs } from "../geometry/time";
import type { ImmutableFrameSnapshot, ImmutableFrameStore } from "./frameStore";

export type PickPolicyMode = "latest" | "historical";

export type PickInputCoordinate =
  | NormalizedPoint
  | PixelPoint
  | { readonly kind: "css"; readonly point: CssPoint; readonly cssRect: CssRect };

export interface PickQueryOptions {
  readonly policy: PickPolicyMode;
  readonly frameId?: string;
  readonly coordinate: PickInputCoordinate;
  readonly expectedViewportEpoch?: number;
  readonly nowMs?: MonotonicMs;
}

export interface PickResolution {
  readonly outcome: CommitOutcome;
  readonly reason: ReasonCode;
  readonly policy: PickPolicyMode;
  readonly frameId: string | null;
  readonly pixelIndex: { readonly col: number; readonly row: number } | null;
  readonly hitCategory: SourceIdentityCategory | null;
  readonly identity?: ObjectIdentity;
  readonly depthMeters: number | null;
}

function resolveSnapshotForPick(
  store: ImmutableFrameStore,
  options: PickQueryOptions
): { ok: true; snapshot: ImmutableFrameSnapshot } | { ok: false; reason: NonAcceptReasonCode } {
  if (options.policy === "historical") {
    if (!options.frameId) {
      return { ok: false, reason: "UNKNOWN_PRESENTATION" };
    }
    const res = store.get(options.frameId, options.nowMs);
    return res.ok ? { ok: true, snapshot: res.snapshot } : { ok: false, reason: res.reason };
  }
  const latest = store.getLatest(options.nowMs);
  return latest.ok ? { ok: true, snapshot: latest.snapshot } : { ok: false, reason: latest.reason };
}

/**
 * Picks a single snapshot's identity/depth buffer using either `latest` or `historical`
 * frame association (C14). Enforces tracking validity, viewportEpoch, coordinate bounds,
 * background/blocker distinction, and task permission checks.
 */
export function pickFromFrameStore(
  store: ImmutableFrameStore,
  options: PickQueryOptions
): PickResolution {
  const resolved = resolveSnapshotForPick(store, options);
  if (!resolved.ok) {
    return {
      outcome: "DEFER",
      reason: resolved.reason,
      policy: options.policy,
      frameId: options.frameId ?? null,
      pixelIndex: null,
      hitCategory: null,
      depthMeters: null
    };
  }

  const snap = resolved.snapshot;
  const frame = snap.frame;

  if (frame.trackingValid === false) {
    return {
      outcome: "DEFER",
      reason: "NO_TRACKING",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: null,
      hitCategory: null,
      depthMeters: null
    };
  }

  if (
    options.expectedViewportEpoch !== undefined &&
    options.expectedViewportEpoch !== frame.viewportEpoch
  ) {
    return {
      outcome: "DEFER",
      reason: "STALE_EPOCH",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: null,
      hitCategory: null,
      depthMeters: null
    };
  }

  let pixelPointRes;
  if (options.coordinate.kind === "normalized") {
    pixelPointRes = normalizedToBufferPixel(options.coordinate, frame.viewport);
  } else if (options.coordinate.kind === "css") {
    pixelPointRes = cssToBufferPixel(
      options.coordinate.point,
      options.coordinate.cssRect,
      frame.viewport
    );
  } else {
    pixelPointRes = { ok: true as const, value: options.coordinate };
  }

  if (!pixelPointRes.ok) {
    return {
      outcome: "REJECT",
      reason: pixelPointRes.reason,
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: null,
      hitCategory: null,
      depthMeters: null
    };
  }

  const idxRes = pixelPointToIndex(pixelPointRes.value, frame.viewport);
  if (!idxRes.ok) {
    return {
      outcome: "REJECT",
      reason: idxRes.reason,
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: null,
      hitCategory: null,
      depthMeters: null
    };
  }

  const { col, row } = idxRes.value;
  const flatIdx = row * frame.viewport.width + col;
  const slot = snap.identitySlots[flatIdx]!;
  const depth = snap.depthMeters[flatIdx]!;

  if (slot === -1) {
    return {
      outcome: "DEFER",
      reason: "UNKNOWN_PRESENTATION",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: { col, row },
      hitCategory: "UNKNOWN",
      depthMeters: null
    };
  }

  if (slot === 0) {
    return {
      outcome: "REJECT",
      reason: "UNSUPPORTED_GEOMETRY",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: { col, row },
      hitCategory: "BACKGROUND",
      depthMeters: null
    };
  }

  const entry = snap.entries[slot - 1];
  if (!entry) {
    return {
      outcome: "DEFER",
      reason: "UNKNOWN_PRESENTATION",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: { col, row },
      hitCategory: "UNKNOWN",
      depthMeters: null
    };
  }

  if (entry.category !== "SELECTABLE" || !entry.eligible) {
    return {
      outcome: "REJECT",
      reason: "PERMISSION_DENIED",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: { col, row },
      hitCategory: entry.category,
      depthMeters: Number.isFinite(depth) ? depth : null
    };
  }

  if (snap.taskPermissions[entry.id] === false) {
    return {
      outcome: "REJECT",
      reason: "PERMISSION_DENIED",
      policy: options.policy,
      frameId: frame.frameId,
      pixelIndex: { col, row },
      hitCategory: entry.category,
      depthMeters: Number.isFinite(depth) ? depth : null
    };
  }

  return {
    outcome: "ACCEPT",
    reason: options.policy === "latest" ? "BASELINE_LATEST" : "BASELINE_HISTORICAL",
    policy: options.policy,
    frameId: frame.frameId,
    pixelIndex: { col, row },
    hitCategory: entry.category,
    identity: { id: entry.id, generation: entry.generation },
    depthMeters: Number.isFinite(depth) ? depth : null
  };
}
