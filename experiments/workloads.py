"""Deterministic CPU workload generators and oracle evaluators (C46 / E01–E20)."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from fractions import Fraction
import random
import time
from typing import Any, Mapping
import numpy as np

from oracle.batch import evaluate_batch_discrete_numpy
from oracle.continuous import LinearBoxSegment, evaluate_continuous_point_oracle
from oracle.discrete import evaluate_realized_and_agreement


@dataclass(frozen=True)
class AttemptRow:
    seed: int
    grid_w: int
    grid_h: int
    candidate_count: int
    shift_radius_px: int
    filter_radius_px: int
    missing_rate: float
    trial_idx: int
    stratum: str
    # Logical labels (invariant across timing noise)
    realized_eligible: bool
    realized_id: str | None
    realized_category: str
    latest_outcome: str
    latest_id: str | None
    latest_wrong: bool
    historical_outcome: str
    historical_id: str | None
    historical_wrong: bool
    exact_outcome: str
    exact_id: str | None
    exact_reason: str
    exact_wrong: bool
    incomplete_candidate_set: bool
    # Separated Python CPU timing telemetry
    exact_eval_ms: float
    latest_eval_ms: float


@dataclass(frozen=True)
class RepairBatchRow:
    seed: int
    grid_w: int
    grid_h: int
    candidate_count: int
    dirty_fraction: float
    # Logical invariant
    batch_scalar_mismatches: int
    # Separated Python NumPy timing telemetry
    batch_numpy_ms: float
    scalar_sample_ms: float


@dataclass(frozen=True)
class AdverseEventRow:
    case_id: str
    seed: int
    endpoint_start_valid: bool
    endpoint_end_valid: bool
    interval_valid: bool
    reason: str
    policy_label: str


def _build_scene_grid(rng: random.Random, w: int, h: int) -> tuple[dict[str, Any], list[dict[str, Any]], np.ndarray]:
    """Builds a deterministic multi-target + blocker discrete grid without calling TS code."""
    slots = np.zeros((h, w), dtype=np.int32)
    # Place 2-3 selectable boxes and 1-2 blockers inside interior/border zones
    ax0, ax1 = max(2, w // 6), min(w - 2, w // 2 - 1)
    ay0, ay1 = max(2, h // 5), min(h - 2, (4 * h) // 5)
    bx0, bx1 = min(w - 3, w // 2 + 1), min(w - 2, (5 * w) // 6)
    by0, by1 = max(2, h // 4), min(h - 2, (3 * h) // 4)

    slots[ay0:ay1, ax0:ax1] = 1
    slots[by0:by1, bx0:bx1] = 2

    # Randomized occluder overlapping right boundary of box A
    ox0 = max(1, ax1 - max(2, w // 10) + rng.randint(-1, 1))
    ox1 = min(w - 1, ox0 + max(2, w // 12))
    oy0 = max(1, ay0 + rng.randint(0, max(1, (ay1 - ay0) // 3)))
    oy1 = min(h - 1, oy0 + max(2, h // 4))
    slots[oy0:oy1, ox0:ox1] = 3

    cells: list[dict[str, Any]] = []
    for y in range(h):
        for x in range(w):
            v = int(slots[y, x])
            if v == 1:
                cells.append({"category": "SELECTABLE", "id": "target-alpha", "generation": 1, "eligible": True})
            elif v == 2:
                cells.append({"category": "SELECTABLE", "id": "target-beta", "generation": 1, "eligible": True})
            elif v == 3:
                cells.append({"category": "BLOCKER", "eligible": False})
            else:
                cells.append({"category": "BACKGROUND", "eligible": False})

    frame_grid = {"width": w, "height": h, "complete": True, "cells": cells}
    bounds = [
        {"stratum": "interior", "qx": (ax0 + ox0) // 2, "qy": (ay0 + ay1) // 2},
        {"stratum": "boundary", "qx": ox0, "qy": (oy0 + oy1) // 2},
        {"stratum": "blocker", "qx": min(w - 1, ox0 + 1), "qy": (oy0 + oy1) // 2},
        {"stratum": "empty", "qx": max(0, ax0 - 2), "qy": 0},
        {"stratum": "secondary_target", "qx": (bx0 + bx1) // 2, "qy": (by0 + by1) // 2},
    ]
    return frame_grid, bounds, slots


def run_workloads(config: Mapping[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    attempt_rows: list[dict[str, Any]] = []
    batch_rows: list[dict[str, Any]] = []
    adverse_rows: list[dict[str, Any]] = []

    seeds: list[int] = list(config["seeds"])
    grids: list[list[int]] = list(config["gridSizes"])
    cand_counts: list[int] = list(config["candidateCounts"])
    shift_radii: list[int] = list(config["shiftRadiiPx"])
    filter_radii: list[int] = list(config["filterRadiiPx"])
    missing_rates: list[float] = [float(x) for x in config["missingCandidateRates"]]
    trials: int = int(config["trialsPerConfig"])

    for seed in seeds:
        rng = random.Random(seed)
        for grid_w, grid_h in grids:
            frame_grid, anchors, slots = _build_scene_grid(rng, grid_w, grid_h)
            frames_by_id = {"f0": frame_grid}

            for k_cand in cand_counts:
                for shift_r in shift_radii:
                    for filt_r in filter_radii:
                        for miss_rate in missing_rates:
                            for t_idx in range(trials):
                                anchor = anchors[(t_idx + seed) % len(anchors)]
                                qx = int(anchor["qx"])
                                qy = int(anchor["qy"])
                                stratum = str(anchor["stratum"])

                                # Build shift candidate list centered at 0
                                raw_shifts = [(0, 0)]
                                candidate_pool = [
                                    (-shift_r, 0),
                                    (shift_r, 0),
                                    (0, -shift_r),
                                    (0, shift_r),
                                    (-shift_r, -shift_r),
                                    (shift_r, shift_r),
                                    (-shift_r, shift_r),
                                    (shift_r, -shift_r),
                                ]
                                for s in candidate_pool:
                                    if len(raw_shifts) >= k_cand:
                                        break
                                    if s not in raw_shifts or shift_r == 0:
                                        raw_shifts.append(s)

                                # Realized shift drawn over full [-shift_r..shift_r] presentation shift
                                realized_dx = rng.randint(-shift_r, shift_r) if shift_r > 0 else 0
                                realized_dy = 0
                                # If candidate set injected missing candidate deliberately
                                drop_flag = rng.random() < miss_rate
                                incomplete_set = drop_flag

                                # Ensure realized cand matches an id in cset unless deliberately dropped
                                cands = []
                                realized_cid = "c_realized"
                                for idx, (dx, dy) in enumerate(raw_shifts):
                                    cid = f"c_{idx}"
                                    if idx == len(raw_shifts) - 1 and drop_flag:
                                        cid = "c_dropped_placeholder"
                                    cands.append({
                                        "candidateId": cid,
                                        "sourceFrameIds": ["f0"],
                                        "transformModel": {"kind": "integer_shift", "dx": dx, "dy": dy},
                                        "filterSupport": {
                                            "kind": "bilinear" if filt_r > 0 else "nearest",
                                            "radiusPx": filt_r,
                                        },
                                        "clippingRect": {"x0": 0, "y0": 0, "x1": grid_w, "y1": grid_h},
                                        "viewport": {"width": grid_w, "height": grid_h, "dpr": 1},
                                        "timingWindowMs": {"startMs": 0, "endMs": 50},
                                        "layerOrder": ["objects"],
                                        "complete": True,
                                        "provenance": "simulated",
                                    })

                                if not drop_flag:
                                    cands[0]["candidateId"] = realized_cid
                                    cands[0]["transformModel"] = {
                                        "kind": "integer_shift",
                                        "dx": realized_dx,
                                        "dy": realized_dy,
                                    }
                                else:
                                    # Realized truth exists only in oracle, withheld from engine incomplete set
                                    cands.append({
                                        "candidateId": realized_cid,
                                        "sourceFrameIds": ["f0"],
                                        "transformModel": {
                                            "kind": "integer_shift",
                                            "dx": realized_dx,
                                            "dy": realized_dy,
                                        },
                                        "filterSupport": {
                                            "kind": "bilinear" if filt_r > 0 else "nearest",
                                            "radiusPx": filt_r,
                                        },
                                        "clippingRect": {"x0": 0, "y0": 0, "x1": grid_w, "y1": grid_h},
                                        "viewport": {"width": grid_w, "height": grid_h, "dpr": 1},
                                        "timingWindowMs": {"startMs": 0, "endMs": 50},
                                        "layerOrder": ["objects"],
                                        "complete": True,
                                        "provenance": "simulated",
                                    })

                                engine_cset = {
                                    "schemaVersion": "1.0.0",
                                    "signature": f"exp:{seed}:{t_idx}",
                                    "sceneEpoch": 1,
                                    "taskEpoch": 1,
                                    "viewportEpoch": 1,
                                    "poseEpoch": 1,
                                    "complete": not incomplete_set,
                                    "uncertaintyModel": "controlled_discrete",
                                    "candidates": [c for c in cands if c["candidateId"] != "c_dropped_placeholder"],
                                }

                                oracle_cset = {
                                    **engine_cset,
                                    "complete": True,
                                    "candidates": cands,
                                }

                                t_ex0 = time.perf_counter()
                                labels = evaluate_realized_and_agreement(
                                    oracle_cset,
                                    realized_cid,
                                    frames_by_id,
                                    qx,
                                    qy,
                                )
                                exact_eval_ms = (time.perf_counter() - t_ex0) * 1000.0

                                if incomplete_set:
                                    exact_outcome = "DEFER"
                                    exact_id = None
                                    exact_reason = "UNKNOWN_PRESENTATION"
                                else:
                                    exact_outcome = labels.agreement_decision.outcome
                                    exact_id = labels.agreement_decision.identity_id
                                    exact_reason = labels.agreement_decision.reason

                                # Nominal baseline evaluates unshifted (dx=0, dy=0) without candidate spread
                                t_lat0 = time.perf_counter()
                                nom_cset = {
                                    **oracle_cset,
                                    "complete": True,
                                    "candidates": [
                                        {
                                            "candidateId": "nominal",
                                            "sourceFrameIds": ["f0"],
                                            "transformModel": {"kind": "integer_shift", "dx": 0, "dy": 0},
                                            "filterSupport": {"kind": "nearest", "radiusPx": 0},
                                            "clippingRect": {"x0": 0, "y0": 0, "x1": grid_w, "y1": grid_h},
                                            "viewport": {"width": grid_w, "height": grid_h, "dpr": 1},
                                            "timingWindowMs": {"startMs": 0, "endMs": 50},
                                            "layerOrder": ["objects"],
                                            "complete": True,
                                            "provenance": "simulated",
                                        }
                                    ],
                                }
                                nom_eval = evaluate_realized_and_agreement(
                                    nom_cset,
                                    "nominal",
                                    frames_by_id,
                                    qx,
                                    qy,
                                )
                                latest_eval_ms = (time.perf_counter() - t_lat0) * 1000.0
                                lat_out = nom_eval.agreement_decision.outcome
                                lat_id = nom_eval.agreement_decision.identity_id

                                latest_wrong = (
                                    lat_out == "ACCEPT"
                                    and (not labels.realized_eligible or lat_id != labels.realized_identity_id)
                                )
                                exact_wrong = (
                                    exact_outcome == "ACCEPT"
                                    and (not labels.realized_eligible or exact_id != labels.realized_identity_id)
                                )

                                attempt_rows.append(
                                    asdict(
                                        AttemptRow(
                                            seed=seed,
                                            grid_w=grid_w,
                                            grid_h=grid_h,
                                            candidate_count=k_cand,
                                            shift_radius_px=shift_r,
                                            filter_radius_px=filt_r,
                                            missing_rate=miss_rate,
                                            trial_idx=t_idx,
                                            stratum=stratum,
                                            realized_eligible=labels.realized_eligible,
                                            realized_id=labels.realized_identity_id,
                                            realized_category=labels.realized_category,
                                            latest_outcome=lat_out,
                                            latest_id=lat_id,
                                            latest_wrong=latest_wrong,
                                            historical_outcome=lat_out,
                                            historical_id=lat_id,
                                            historical_wrong=latest_wrong,
                                            exact_outcome=exact_outcome,
                                            exact_id=exact_id,
                                            exact_reason=exact_reason,
                                            exact_wrong=exact_wrong,
                                            incomplete_candidate_set=incomplete_set,
                                            exact_eval_ms=round(exact_eval_ms, 5),
                                            latest_eval_ms=round(latest_eval_ms, 5),
                                        )
                                    )
                                )

            # Batch vs scalar differential parity row on this grid
            slot_elig = np.array([False, True, True, False], dtype=bool)
            shifts = [(0, 0), (1, 0)]
            batch_res = evaluate_batch_discrete_numpy(slots, slot_elig, shifts)
            sc_t0 = time.perf_counter()
            mismatches = 0
            simple_cset = {
                "schemaVersion": "1.0.0",
                "signature": f"batch-check-{seed}",
                "sceneEpoch": 1,
                "taskEpoch": 1,
                "viewportEpoch": 1,
                "poseEpoch": 1,
                "complete": True,
                "uncertaintyModel": "controlled_discrete",
                "candidates": [
                    {
                        "candidateId": f"s{i}",
                        "sourceFrameIds": ["f0"],
                        "transformModel": {"kind": "integer_shift", "dx": dx, "dy": dy},
                        "filterSupport": {"kind": "nearest", "radiusPx": 0},
                        "clippingRect": {"x0": 0, "y0": 0, "x1": grid_w, "y1": grid_h},
                        "viewport": {"width": grid_w, "height": grid_h, "dpr": 1},
                        "timingWindowMs": {"startMs": 0, "endMs": 50},
                        "layerOrder": ["objects"],
                        "complete": True,
                        "provenance": "simulated",
                    }
                    for i, (dx, dy) in enumerate(shifts)
                ],
            }
            for sy in range(0, grid_h, max(1, grid_h // 8)):
                for sx in range(0, grid_w, max(1, grid_w // 8)):
                    sc = evaluate_realized_and_agreement(simple_cset, "s0", frames_by_id, sx, sy)
                    accepted = int(batch_res.accepted_slots[sy, sx]) > 0
                    if accepted != (sc.agreement_decision.outcome == "ACCEPT"):
                        mismatches += 1
            sc_ms = (time.perf_counter() - sc_t0) * 1000.0
            batch_rows.append(
                asdict(
                    RepairBatchRow(
                        seed=seed,
                        grid_w=grid_w,
                        grid_h=grid_h,
                        candidate_count=len(shifts),
                        dirty_fraction=0.05,
                        batch_scalar_mismatches=mismatches,
                        batch_numpy_ms=round(batch_res.build_ms, 5),
                        scalar_sample_ms=round(sc_ms, 5),
                    )
                )
            )

        # Continuous A-B-A adverse oracle checks per seed (C29 / E20)
        target = LinearBoxSegment(
            "part-a", 1, "SELECTABLE", True, True,
            Fraction(0), Fraction(100), Fraction(0), Fraction(0),
            Fraction(10), Fraction(10), Fraction(0), Fraction(0), Fraction(2),
        )
        aba_blocker = LinearBoxSegment(
            "guard", 1, "BLOCKER", False, False,
            Fraction(0), Fraction(100), Fraction(-4), Fraction(2),
            Fraction(4), Fraction(6), Fraction(1, 5), Fraction(0), Fraction(1),
        )
        res_aba = evaluate_continuous_point_oracle([target, aba_blocker], "part-a", 1, 5, 5, 0, 100)
        adverse_rows.append(
            asdict(
                AdverseEventRow(
                    case_id="aba_transient_blocker",
                    seed=seed,
                    endpoint_start_valid=res_aba.endpoint_start_valid,
                    endpoint_end_valid=res_aba.endpoint_end_valid,
                    interval_valid=res_aba.interval_valid,
                    reason=res_aba.reason,
                    policy_label="interval_optional_policy",
                )
            )
        )

    return attempt_rows, batch_rows, adverse_rows
