import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  SessionMonotonicClock,
  asMonotonicMs,
  createTimeWindow,
  elapsedMonotonicMs,
  intersectTimeWindows,
  isTimestampInWindow,
  isWindowExpired
} from "./time";

describe("C05 Monotonic Timing Primitives", () => {
  it("validates monotonic timestamps, elapsed intervals, and expiry windows", () => {
    const t0 = asMonotonicMs(0);
    const t1 = asMonotonicMs(16.5);
    expect(t0.ok && t1.ok).toBe(true);
    if (!t0.ok || !t1.ok) return;

    expect(elapsedMonotonicMs(t0.value, t1.value)).toEqual({ ok: true, value: 16.5 });
    expect(elapsedMonotonicMs(t1.value, t0.value).ok).toBe(false);

    expect(asMonotonicMs(-1).ok).toBe(false);
    expect(asMonotonicMs(Number.NaN).ok).toBe(false);
    expect(asMonotonicMs(Number.POSITIVE_INFINITY).ok).toBe(false);

    const w1 = createTimeWindow(10, 25);
    const w2 = createTimeWindow(20, 40);
    const badW = createTimeWindow(30, 20);
    expect(badW.ok).toBe(false);
    if (!w1.ok || !w2.ok) return;

    expect(isTimestampInWindow(t1.value, w1.value)).toBe(true);
    expect(isWindowExpired(t1.value, w1.value)).toBe(false);
    expect(intersectTimeWindows(w1.value, w2.value)).toEqual({ startMs: 20, endMs: 25 });
  });

  it("enforces session-relative monotonic clock progression and fails closed on regression", () => {
    const clock = new SessionMonotonicClock(1000);
    expect(clock.sample(1000)).toEqual({ ok: true, value: 0 });
    expect(clock.sample(1016.25)).toEqual({ ok: true, value: 16.25 });
    expect(clock.sample(1015)).toEqual({
      ok: false,
      reason: "STALE_EPOCH",
      detail: "Clock regression: 15 < previous 16.25"
    });
    expect(clock.sample(900).ok).toBe(false);
    expect(clock.sample(Number.NaN).ok).toBe(false);
    expect(clock.current()).toBe(16.25);
  });

  it("property: monotonic clock accepts non-decreasing sequences and rejects any drop", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 10000, noNaN: true }),
        fc.array(fc.double({ min: 0, max: 500, noNaN: true }), { minLength: 1, maxLength: 20 }),
        (origin, deltas) => {
          const clock = new SessionMonotonicClock(origin);
          let raw = origin;
          for (const d of deltas) {
            raw += d;
            const res = clock.sample(raw);
            expect(res.ok).toBe(true);
          }
          const regress = clock.sample(raw - 0.01);
          if (raw - 0.01 >= origin) {
            expect(regress.ok).toBe(false);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
