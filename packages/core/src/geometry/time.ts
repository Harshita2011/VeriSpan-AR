import type { NonAcceptReasonCode, TimeWindowMs } from "@verispan/schema";

/**
 * Session-relative monotonic timestamp in milliseconds (>= 0, finite).
 * Wall-clock timestamps are intentionally excluded from interval calculations (S09).
 */
export type MonotonicMs = number & { readonly __brand: "MonotonicMs" };

export type TimeResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: NonAcceptReasonCode; readonly detail: string };

function failTime<T>(reason: NonAcceptReasonCode, detail: string): TimeResult<T> {
  return { ok: false, reason, detail };
}

export function asMonotonicMs(value: number): TimeResult<MonotonicMs> {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return failTime("INVALID_COORDINATE", `Invalid monotonic timestamp: ${value}`);
  }
  return { ok: true, value: value as MonotonicMs };
}

export function elapsedMonotonicMs(start: MonotonicMs, end: MonotonicMs): TimeResult<number> {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return failTime("STALE_EPOCH", `Non-monotonic interval [${start}, ${end}]`);
  }
  return { ok: true, value: end - start };
}

export function createTimeWindow(startMs: number, endMs: number): TimeResult<TimeWindowMs> {
  const s = asMonotonicMs(startMs);
  if (!s.ok) return s;
  const e = asMonotonicMs(endMs);
  if (!e.ok) return e;
  if (e.value < s.value) {
    return failTime("INVALID_COORDINATE", `TimeWindow endMs (${endMs}) < startMs (${startMs})`);
  }
  return { ok: true, value: { startMs: s.value, endMs: e.value } };
}

export function isTimestampInWindow(timestamp: MonotonicMs, window: TimeWindowMs): boolean {
  return (
    Number.isFinite(timestamp) &&
    timestamp >= window.startMs &&
    timestamp <= window.endMs
  );
}

export function isWindowExpired(now: MonotonicMs, window: TimeWindowMs): boolean {
  return now > window.endMs;
}

export function intersectTimeWindows(a: TimeWindowMs, b: TimeWindowMs): TimeWindowMs | null {
  const startMs = Math.max(a.startMs, b.startMs);
  const endMs = Math.min(a.endMs, b.endMs);
  if (endMs < startMs) return null;
  return { startMs, endMs };
}

/**
 * Stateful monotonic session clock converting raw monotonic clock readings
 * (e.g. performance.now()) into validated session-relative MonotonicMs.
 * Fails closed on backwards readings or non-finite values.
 */
export class SessionMonotonicClock {
  private readonly originRawMs: number;
  private lastSessionMs: MonotonicMs;

  public constructor(originRawMs: number) {
    if (typeof originRawMs !== "number" || !Number.isFinite(originRawMs) || originRawMs < 0) {
      throw new RangeError(`Invalid session origin timestamp: ${originRawMs}`);
    }
    this.originRawMs = originRawMs;
    this.lastSessionMs = 0 as MonotonicMs;
  }

  public sample(rawMonotonicMs: number): TimeResult<MonotonicMs> {
    if (typeof rawMonotonicMs !== "number" || !Number.isFinite(rawMonotonicMs)) {
      return failTime("INVALID_COORDINATE", `Non-finite clock reading: ${rawMonotonicMs}`);
    }
    const relative = rawMonotonicMs - this.originRawMs;
    if (relative < 0) {
      return failTime(
        "STALE_EPOCH",
        `Clock reading ${rawMonotonicMs} precedes session origin ${this.originRawMs}`
      );
    }
    if (relative < this.lastSessionMs) {
      return failTime(
        "STALE_EPOCH",
        `Clock regression: ${relative} < previous ${this.lastSessionMs}`
      );
    }
    this.lastSessionMs = relative as MonotonicMs;
    return { ok: true, value: this.lastSessionMs };
  }

  public current(): MonotonicMs {
    return this.lastSessionMs;
  }
}
