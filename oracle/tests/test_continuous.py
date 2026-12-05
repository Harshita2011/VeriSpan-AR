"""Tests for C29 Python continuous point oracle using exact rational arithmetic."""

from fractions import Fraction

from oracle.continuous import LinearBoxSegment, evaluate_continuous_point_oracle


def test_aba_transient_blocker_separates_endpoints_from_interval() -> None:
    # Target A stationary covering [0, 10) x [0, 10) across [0, 100] at depth 2.0
    target = LinearBoxSegment(
        box_id="A",
        generation=1,
        category="SELECTABLE",
        eligible=True,
        permitted=True,
        t_start=Fraction(0),
        t_end=Fraction(100),
        x0_start=Fraction(0),
        y0_start=Fraction(0),
        width=Fraction(10),
        height=Fraction(10),
        vx=Fraction(0),
        vy=Fraction(0),
        depth=Fraction(2),
    )
    # Blocker B sweeps across query (5, 5) mid-interval [t=20..80], absent at t=0 and t=100!
    blocker = LinearBoxSegment(
        box_id="B",
        generation=1,
        category="BLOCKER",
        eligible=False,
        permitted=False,
        t_start=Fraction(0),
        t_end=Fraction(100),
        x0_start=Fraction(-4),
        y0_start=Fraction(2),
        width=Fraction(4),
        height=Fraction(6),
        vx=Fraction(1, 5),  # at t=0: [-4, 0); at t=45: [5, 9); at t=100: [16, 20)
        vy=Fraction(0),
        depth=Fraction(1),  # strictly closer than target
    )

    res = evaluate_continuous_point_oracle([target, blocker], "A", 1, 5, 5, 0, 100)
    assert res.endpoint_start_valid is True
    assert res.endpoint_end_valid is True
    assert res.interval_valid is False
    assert res.reason == "CANDIDATE_CONFLICT"


def test_depth_tie_permission_toggle_absent_target_and_exact_rational_boundary() -> None:
    target = LinearBoxSegment(
        box_id="A",
        generation=1,
        category="SELECTABLE",
        eligible=True,
        permitted=True,
        t_start=Fraction(0),
        t_end=Fraction(30),
        x0_start=Fraction(0),
        y0_start=Fraction(0),
        width=Fraction(10),
        height=Fraction(10),
        vx=Fraction(0),
        vy=Fraction(0),
        depth=Fraction(2),
    )
    tie_blocker = LinearBoxSegment(
        box_id="B-tie",
        generation=1,
        category="BLOCKER",
        eligible=False,
        permitted=False,
        t_start=Fraction(0),
        t_end=Fraction(30),
        x0_start=Fraction(4),
        y0_start=Fraction(4),
        width=Fraction(3),
        height=Fraction(3),
        vx=Fraction(0),
        vy=Fraction(0),
        depth=Fraction(2),  # exact depth tie fails closed
    )
    res_tie = evaluate_continuous_point_oracle([target, tie_blocker], "A", 1, 5, 5, 0, 30)
    assert res_tie.interval_valid is False

    # Permission toggle mid-interval: [0,10] ok -> [10,20] revoked -> [20,30] ok
    seg1 = LinearBoxSegment("A", 1, "SELECTABLE", True, True, Fraction(0), Fraction(10), Fraction(0), Fraction(0), Fraction(10), Fraction(10), Fraction(0), Fraction(0), Fraction(2))
    seg2 = LinearBoxSegment("A", 1, "SELECTABLE", True, False, Fraction(10), Fraction(20), Fraction(0), Fraction(0), Fraction(10), Fraction(10), Fraction(0), Fraction(0), Fraction(2))
    seg3 = LinearBoxSegment("A", 1, "SELECTABLE", True, True, Fraction(20), Fraction(30), Fraction(0), Fraction(0), Fraction(10), Fraction(10), Fraction(0), Fraction(0), Fraction(2))
    res_perm = evaluate_continuous_point_oracle([seg1, seg2, seg3], "A", 1, 5, 5, 0, 30)
    assert res_perm.endpoint_start_valid is True
    assert res_perm.endpoint_end_valid is True
    assert res_perm.interval_valid is False
    assert res_perm.reason == "PERMISSION_DENIED"

    # Absent target gap [10, 20]
    res_gap = evaluate_continuous_point_oracle([seg1, seg3], "A", 1, 5, 5, 0, 30)
    assert res_gap.interval_valid is False
    assert res_gap.reason == "EVENT_GAP"

    # Exact rational 1/3 boundary: target moves right at 1/3 px/ms from [0, 3) over [0, 3]
    # At t=0: [0, 3); at t=3: [1, 4). Query x=1 is covered on ALL t in [0, 3]. Query x=3 is NEVER covered ([1,4) at t=3 excludes x=3? Wait: x=3 < 4 is covered at t=3, not t=0).
    rat_target = LinearBoxSegment("A", 1, "SELECTABLE", True, True, Fraction(0), Fraction(3), Fraction(0), Fraction(0), Fraction(3), Fraction(3), Fraction(1, 3), Fraction(0), Fraction(2))
    res_rat_in = evaluate_continuous_point_oracle([rat_target], "A", 1, 1, 1, 0, 3)
    assert res_rat_in.interval_valid is True
    # Query x=1: at t=3, x0 = 1, so x=1 is on inclusive left edge [1, 4) -> still valid; at x=3, x0=0..1, x1=3..4 -> excluded at t=0!
    res_rat_out = evaluate_continuous_point_oracle([rat_target], "A", 1, 3, 1, 0, 3)
    assert res_rat_out.endpoint_start_valid is False
    assert res_rat_out.interval_valid is False
