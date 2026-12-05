"""Independent Python continuous point oracle using exact rational arithmetic (C29 / S12).

Scope:
- Fixed orthographic opaque axis-aligned boxes under bounded piecewise-linear translation.
- Uses fractions.Fraction for exact endpoint and continuous-interval overlap/depth inequalities.
- Explicitly separates endpoint validity from uninterrupted interval validity (A-B-A cases).
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from typing import Iterable, Sequence


@dataclass(frozen=True)
class LinearBoxSegment:
    """Axis-aligned opaque box moving linearly over [t_start, t_end]."""

    box_id: str
    generation: int
    category: str  # "SELECTABLE" | "BLOCKER"
    eligible: bool
    permitted: bool
    t_start: Fraction
    t_end: Fraction
    x0_start: Fraction
    y0_start: Fraction
    width: Fraction
    height: Fraction
    vx: Fraction
    vy: Fraction
    depth: Fraction  # Positive camera depth in meters; smaller is closer to camera.

    def bounds_at(self, t: Fraction) -> tuple[Fraction, Fraction, Fraction, Fraction]:
        dt = t - self.t_start
        x0 = self.x0_start + self.vx * dt
        y0 = self.y0_start + self.vy * dt
        return (x0, y0, x0 + self.width, y0 + self.height)


@dataclass(frozen=True)
class ContinuousOracleResult:
    endpoint_start_valid: bool
    endpoint_end_valid: bool
    interval_valid: bool
    reason: str
    target_id: str | None = None
    generation: int | None = None


def _to_frac(val: int | float | str | Fraction) -> Fraction:
    if isinstance(val, Fraction):
        return val
    if isinstance(val, int) and not isinstance(val, bool):
        return Fraction(val)
    return Fraction(str(val))


def _solve_linear_half_open_interval(
    start_val: Fraction,
    vel: Fraction,
    query: Fraction,
    t_a: Fraction,
    t_b: Fraction,
    width: Fraction,
) -> tuple[bool, bool, Fraction, Fraction]:
    """Solves start_val + vel * (t - t_0) <= query < start_val + vel * (t - t_0) + width
    clipped to [t_a, t_b]. Here start_val is evaluated at t_a!
    Returns (non_empty, include_closed_ends_only, lo, hi).
    """
    # At t = t_a + tau, tau in [0, L], L = t_b - t_a >= 0:
    # q - width - start_val < vel * tau <= q - start_val
    L = t_b - t_a
    low_rhs = query - width - start_val  # strict: vel * tau > low_rhs
    high_rhs = query - start_val  # inclusive: vel * tau <= high_rhs

    if vel == 0:
        inside = (start_val <= query) and (query < start_val + width)
        return (inside, inside, t_a, t_b) if inside else (False, False, t_a, t_a)

    if vel > 0:
        tau_lo = low_rhs / vel  # open left if strictly inside
        tau_hi = high_rhs / vel  # closed right
        eff_lo = max(Fraction(0), tau_lo)
        eff_hi = min(L, tau_hi)
        if eff_hi < eff_lo:
            return (False, False, t_a, t_a)
        # If eff_hi == eff_lo and eff_lo == tau_lo (strict inequality boundary), empty!
        if eff_hi == eff_lo and tau_lo >= eff_hi:
            return (False, False, t_a, t_a)
        return (True, False, t_a + eff_lo, t_a + eff_hi)

    # vel < 0: dividing flips inequalities
    # tau < low_rhs / vel (open right), tau >= high_rhs / vel (closed left)
    tau_lo = high_rhs / vel
    tau_hi = low_rhs / vel
    eff_lo = max(Fraction(0), tau_lo)
    eff_hi = min(L, tau_hi)
    if eff_hi < eff_lo:
        return (False, False, t_a, t_a)
    if eff_hi == eff_lo and tau_hi <= eff_lo:
        return (False, False, t_a, t_a)
    return (True, False, t_a + eff_lo, t_a + eff_hi)


def _point_covered_at(seg: LinearBoxSegment, qx: Fraction, qy: Fraction, t: Fraction) -> bool:
    if t < seg.t_start or t > seg.t_end:
        return False
    x0, y0, x1, y1 = seg.bounds_at(t)
    return x0 <= qx < x1 and y0 <= qy < y1


def _box_covers_point_entire_subinterval(
    seg: LinearBoxSegment, qx: Fraction, qy: Fraction, t_a: Fraction, t_b: Fraction
) -> bool:
    # By convexity of linear motion and half-open rectangle, if both endpoints cover (qx, qy)
    # Wait: for half-open [x0, x1), endpoint t_b could sit strictly inside while t_a sits at x0,
    # and linearity preserves both x0(t) <= qx and qx < x1(t) across all convex combinations!
    return _point_covered_at(seg, qx, qy, t_a) and _point_covered_at(seg, qx, qy, t_b)


def _blocker_overlaps_point_on_subinterval(
    seg: LinearBoxSegment, qx: Fraction, qy: Fraction, t_a: Fraction, t_b: Fraction
) -> bool:
    if seg.t_end < t_a or seg.t_start > t_b:
        return False
    sub_a = max(t_a, seg.t_start)
    sub_b = min(t_b, seg.t_end)
    if sub_b < sub_a:
        return False

    x0_a, y0_a, _, _ = seg.bounds_at(sub_a)
    ok_x, _, x_lo, x_hi = _solve_linear_half_open_interval(x0_a, seg.vx, qx, sub_a, sub_b, seg.width)
    if not ok_x:
        return False
    ok_y, _, y_lo, y_hi = _solve_linear_half_open_interval(y0_a, seg.vy, qy, sub_a, sub_b, seg.height)
    if not ok_y:
        return False

    inter_lo = max(x_lo, y_lo)
    inter_hi = min(x_hi, y_hi)
    if inter_hi < inter_lo:
        return False
    if inter_hi == inter_lo:
        return _point_covered_at(seg, qx, qy, inter_lo)
    return True


def _is_point_valid_at_instant(
    segments: Sequence[LinearBoxSegment],
    target_id: str,
    expected_generation: int,
    qx: Fraction,
    qy: Fraction,
    t: Fraction,
    depth_tol: Fraction,
) -> tuple[bool, str]:
    target_segs = [
        s for s in segments if s.box_id == target_id and s.t_start <= t <= s.t_end
    ]
    if len(target_segs) != 1:
        return (False, "EVENT_GAP" if len(target_segs) == 0 else "CANDIDATE_CONFLICT")

    t_seg = target_segs[0]
    if t_seg.generation != expected_generation:
        return (False, "GENERATION_MISMATCH")
    if not t_seg.eligible or not t_seg.permitted or t_seg.category != "SELECTABLE":
        return (False, "PERMISSION_DENIED")
    if not _point_covered_at(t_seg, qx, qy, t):
        return (False, "CANDIDATE_CONFLICT")

    for b in segments:
        if b.box_id == target_id or not (b.t_start <= t <= b.t_end):
            continue
        if _point_covered_at(b, qx, qy, t):
            if b.depth <= t_seg.depth + depth_tol:
                return (False, "CANDIDATE_CONFLICT")

    return (True, "INTERVAL_CERTIFIED")


def evaluate_continuous_point_oracle(
    segments: Sequence[LinearBoxSegment],
    target_id: str,
    expected_generation: int,
    qx_in: int | float | str | Fraction,
    qy_in: int | float | str | Fraction,
    t0_in: int | float | str | Fraction,
    t1_in: int | float | str | Fraction,
    depth_tol_in: int | float | str | Fraction = Fraction(1, 1_000_000),
) -> ContinuousOracleResult:
    """Solves exact rational continuous visibility/permission over [t0, t1]."""
    qx = _to_frac(qx_in)
    qy = _to_frac(qy_in)
    t0 = _to_frac(t0_in)
    t1 = _to_frac(t1_in)
    depth_tol = _to_frac(depth_tol_in)

    if t1 < t0:
        return ContinuousOracleResult(False, False, False, "INVALID_COORDINATE")

    ep_start, reason_start = _is_point_valid_at_instant(
        segments, target_id, expected_generation, qx, qy, t0, depth_tol
    )
    ep_end, reason_end = _is_point_valid_at_instant(
        segments, target_id, expected_generation, qx, qy, t1, depth_tol
    )

    # Collect all segment breakpoints inside [t0, t1]
    bps: set[Fraction] = {t0, t1}
    for s in segments:
        if t0 <= s.t_start <= t1:
            bps.add(s.t_start)
        if t0 <= s.t_end <= t1:
            bps.add(s.t_end)
    sorted_bps = sorted(bps)

    # Verify full coverage & unobstructed depth separation on every elementary subinterval [a, b]
    if len(sorted_bps) == 1:
        # Degenerate zero-length interval [t0, t0]
        return ContinuousOracleResult(
            endpoint_start_valid=ep_start,
            endpoint_end_valid=ep_end,
            interval_valid=ep_start,
            reason=reason_start if not ep_start else "INTERVAL_CERTIFIED",
            target_id=target_id if ep_start else None,
            generation=expected_generation if ep_start else None,
        )

    for idx in range(len(sorted_bps) - 1):
        a = sorted_bps[idx]
        b = sorted_bps[idx + 1]
        mid = (a + b) / 2

        active_targets = [
            s for s in segments if s.box_id == target_id and s.t_start <= a and b <= s.t_end
        ]
        if len(active_targets) != 1:
            return ContinuousOracleResult(ep_start, ep_end, False, "EVENT_GAP")

        t_seg = active_targets[0]
        if t_seg.generation != expected_generation:
            return ContinuousOracleResult(ep_start, ep_end, False, "GENERATION_MISMATCH")
        if not t_seg.eligible or not t_seg.permitted or t_seg.category != "SELECTABLE":
            return ContinuousOracleResult(ep_start, ep_end, False, "PERMISSION_DENIED")
        if not _box_covers_point_entire_subinterval(t_seg, qx, qy, a, b):
            return ContinuousOracleResult(ep_start, ep_end, False, "CANDIDATE_CONFLICT")

        for blk in segments:
            if blk.box_id == target_id:
                continue
            if blk.t_start <= a and b <= blk.t_end:
                if _blocker_overlaps_point_on_subinterval(blk, qx, qy, a, b):
                    if blk.depth <= t_seg.depth + depth_tol:
                        return ContinuousOracleResult(ep_start, ep_end, False, "CANDIDATE_CONFLICT")
                elif _point_covered_at(blk, qx, qy, mid) and blk.depth <= t_seg.depth + depth_tol:
                    return ContinuousOracleResult(ep_start, ep_end, False, "CANDIDATE_CONFLICT")

    return ContinuousOracleResult(
        endpoint_start_valid=ep_start,
        endpoint_end_valid=ep_end,
        interval_valid=True,
        reason="INTERVAL_CERTIFIED",
        target_id=target_id,
        generation=expected_generation,
    )
