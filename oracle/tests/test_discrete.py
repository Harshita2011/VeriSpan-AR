"""Tests for C19 Python independent discrete oracle."""

from oracle.discrete import (
    BACKGROUND,
    BLOCKER,
    HOLE,
    MIXED,
    SELECTABLE,
    UNKNOWN,
    evaluate_candidate_agreement,
    evaluate_realized_and_agreement,
)


def _make_grid(width: int, height: int, cells: list[dict]) -> dict:
    return {"width": width, "height": height, "complete": True, "cells": cells}


def _cell(category: str, obj_id: str | None = None, generation: int = 1, eligible: bool = False) -> dict:
    return {"category": category, "id": obj_id, "generation": generation, "eligible": eligible}


def _make_candidate(
    cid: str,
    frame_id: str,
    dx: float,
    dy: float,
    width: int,
    height: int,
    *,
    kind: str = "integer_shift",
    filter_kind: str = "nearest",
    radius_px: float = 0.0,
    complete: bool = True,
) -> dict:
    return {
        "candidateId": cid,
        "sourceFrameIds": [frame_id],
        "transformModel": {"kind": kind, "dx": dx, "dy": dy},
        "filterSupport": {"kind": filter_kind, "radiusPx": radius_px},
        "clippingRect": {"x0": 0, "y0": 0, "x1": width, "y1": height},
        "viewport": {"width": width, "height": height, "dpr": 1},
        "timingWindowMs": {"startMs": 0, "endMs": 16},
        "layerOrder": ["panel", "objects"],
        "complete": complete,
        "provenance": "simulated",
    }


def test_handwritten_tiny_grid_categories_and_realized_vs_agreement() -> None:
    # 4x1 strip: [A#1, A#1, BLOCKER, B#1]
    cells = [
        _cell(SELECTABLE, "A", 1, True),
        _cell(SELECTABLE, "A", 1, True),
        _cell(BLOCKER, "blk", 1, False),
        _cell(SELECTABLE, "B", 1, True),
    ]
    frames = {"f1": _make_grid(4, 1, cells)}
    cset = {
        "schemaVersion": "1.0.0",
        "signature": "sig-tiny",
        "sceneEpoch": 1,
        "taskEpoch": 1,
        "viewportEpoch": 1,
        "poseEpoch": 1,
        "complete": True,
        "uncertaintyModel": "controlled_discrete",
        "candidates": [
            _make_candidate("c0", "f1", 0, 0, 4, 1),
            _make_candidate("c1", "f1", 1, 0, 4, 1),
        ],
    }

    # x=1: c0->src(1)=A, c1->src(0)=A => ACCEPT A#1
    labels_1 = evaluate_realized_and_agreement(cset, "c1", frames, 1, 0)
    assert labels_1.candidate_agreement_eligible is True
    assert labels_1.candidate_agreement_identity_id == "A"
    assert labels_1.realized_eligible is True
    assert labels_1.realized_identity_id == "A"

    # x=0: c0->src(0)=A, c1->src(-1)=HOLE => agreement DEFER, realized c0 is valid A!
    labels_0 = evaluate_realized_and_agreement(cset, "c0", frames, 0, 0)
    assert labels_0.candidate_agreement_eligible is False
    assert labels_0.agreement_decision.reason == "UNKNOWN_PRESENTATION"
    assert labels_0.realized_eligible is True
    assert labels_0.realized_identity_id == "A"

    # x=2: c0->BLOCKER, c1->A => conflict DEFER
    labels_2 = evaluate_realized_and_agreement(cset, "c1", frames, 2, 0)
    assert labels_2.candidate_agreement_eligible is False
    assert labels_2.agreement_decision.reason == "CANDIDATE_CONFLICT"
    assert labels_2.realized_eligible is True


def test_mixed_unknown_background_incomplete_and_permission_revoke() -> None:
    cells = [
        _cell(MIXED),
        _cell(UNKNOWN),
        _cell(BACKGROUND),
        _cell(SELECTABLE, "A", 2, True),
    ]
    frames = {"f1": _make_grid(4, 1, cells)}
    base_cset = {
        "schemaVersion": "1.0.0",
        "signature": "sig-edge",
        "sceneEpoch": 1,
        "taskEpoch": 1,
        "viewportEpoch": 1,
        "poseEpoch": 1,
        "complete": True,
        "uncertaintyModel": "controlled_discrete",
        "candidates": [_make_candidate("c0", "f1", 0, 0, 4, 1)],
    }

    assert evaluate_candidate_agreement(base_cset, frames, 0, 0).reason == "UNKNOWN_PRESENTATION"
    assert evaluate_candidate_agreement(base_cset, frames, 1, 0).reason == "UNKNOWN_PRESENTATION"
    assert evaluate_candidate_agreement(base_cset, frames, 2, 0).reason == "CANDIDATE_CONFLICT"
    assert evaluate_candidate_agreement(base_cset, frames, 3, 0).outcome == "ACCEPT"
    assert evaluate_candidate_agreement(base_cset, frames, 3, 0, permissions={"A": False}).reason == "PERMISSION_DENIED"

    incomplete = {**base_cset, "complete": False}
    assert evaluate_candidate_agreement(incomplete, frames, 3, 0).outcome == "DEFER"

    unsupported_rot = {
        **base_cset,
        "candidates": [_make_candidate("c0", "f1", 0, 0, 4, 1, kind="affine_unsupported")],
    }
    assert evaluate_candidate_agreement(unsupported_rot, frames, 3, 0).reason == "UNSUPPORTED_GEOMETRY"


def test_exhaustive_1d_882_cases_independent_oracle() -> None:
    width = 7
    splits = (1, 2, 3, 4, 5, 6)
    configs = [
        ([0], 0, 0),
        ([-1], -1, -1),
        ([1], 1, 1),
        ([-1, 0], 0, -1),
        ([-1, 0], 0, 0),
        ([0, 1], 0, 0),
        ([0, 1], 0, 1),
        ([-1, 1], -1, -1),
        ([-1, 1], -1, 1),
        ([-1, 0, 1], 0, -1),
        ([-1, 0, 1], 0, 0),
        ([-1, 0, 1], 0, 1),
        ([0, 0, 1], 0, 0),
        ([0, 0, 1], 0, 0),
        ([0, 0, 1], 0, 1),
        ([-1, 0, 0], 0, -1),
        ([-1, 0, 0], 0, 0),
        ([-1, 0, 0], 0, 0),
        ([0, 1, 1], 1, 0),
        ([0, 1, 1], 1, 1),
        ([0, 1, 1], 1, 1),
    ]

    total = 0
    accepts = 0
    defers = 0
    wrong = 0

    for split in splits:
        cells = [
            _cell(SELECTABLE, "A" if i < split else "B", 1, True)
            for i in range(width)
        ]
        frames = {"f1": _make_grid(width, 1, cells)}
        for x in range(width):
            for shifts, _nom, realized in configs:
                total += 1
                cands = [
                    _make_candidate(f"c{idx}", "f1", s, 0, width, 1)
                    for idx, s in enumerate(shifts)
                ]
                cset = {
                    "schemaVersion": "1.0.0",
                    "signature": "sig-1d",
                    "sceneEpoch": 1,
                    "taskEpoch": 1,
                    "viewportEpoch": 1,
                    "poseEpoch": 1,
                    "complete": True,
                    "uncertaintyModel": "controlled_discrete",
                    "candidates": cands,
                }
                realized_idx = shifts.index(realized)
                labels = evaluate_realized_and_agreement(cset, f"c{realized_idx}", frames, x, 0)
                if labels.agreement_decision.outcome == "ACCEPT":
                    accepts += 1
                    if not labels.realized_eligible or labels.agreement_decision.identity_id != labels.realized_identity_id:
                        wrong += 1
                else:
                    defers += 1

    assert total == 882
    assert accepts + defers == 882
    assert wrong == 0
    assert accepts > 0 and defers > 0
