"""Tests for C42 Python NumPy vectorized batch baseline."""

import numpy as np

from oracle.batch import evaluate_batch_discrete_numpy
from oracle.discrete import evaluate_candidate_agreement


def test_vectorized_numpy_batch_matches_scalar_discrete_oracle() -> None:
    h, w = 12, 16
    slots = np.zeros((h, w), dtype=np.int32)
    # Slot 1: SELECTABLE [2..8, 2..7)
    slots[2:7, 2:8] = 1
    # Slot 2: BLOCKER [5..10, 4..9)
    slots[4:9, 5:10] = 2

    slot_eligible = np.array([False, True, False], dtype=bool)
    shifts = [(0, 0), (1, 0), (0, 1)]

    batch = evaluate_batch_discrete_numpy(slots, slot_eligible, shifts)
    assert batch.accepted_slots.shape == (h, w)
    assert batch.build_ms >= 0.0

    # Build equivalent scalar oracle payload and verify pixel-for-pixel agreement
    cells = []
    for y in range(h):
        for x in range(w):
            v = int(slots[y, x])
            if v == 1:
                cells.append({"category": "SELECTABLE", "id": "part-a", "generation": 1, "eligible": True})
            elif v == 2:
                cells.append({"category": "BLOCKER", "eligible": False})
            else:
                cells.append({"category": "BACKGROUND", "eligible": False})

    frame_grid = {"width": w, "height": h, "complete": True, "cells": cells}
    cset = {
        "schemaVersion": "1.0.0",
        "signature": "sig-batch",
        "sceneEpoch": 1,
        "taskEpoch": 1,
        "viewportEpoch": 1,
        "poseEpoch": 1,
        "complete": True,
        "uncertaintyModel": "controlled_discrete",
        "candidates": [
            {
                "candidateId": f"c{idx}",
                "sourceFrameIds": ["f1"],
                "transformModel": {"kind": "integer_shift", "dx": dx, "dy": dy},
                "filterSupport": {"kind": "nearest", "radiusPx": 0},
                "clippingRect": {"x0": 0, "y0": 0, "x1": w, "y1": h},
                "viewport": {"width": w, "height": h, "dpr": 1},
                "timingWindowMs": {"startMs": 0, "endMs": 50},
                "layerOrder": ["objects"],
                "complete": True,
                "provenance": "simulated",
            }
            for idx, (dx, dy) in enumerate(shifts)
        ],
    }

    for y in range(h):
        for x in range(w):
            scalar = evaluate_candidate_agreement(cset, {"f1": frame_grid}, x, y)
            b_slot = int(batch.accepted_slots[y, x])
            if scalar.outcome == "ACCEPT":
                assert b_slot == 1
            else:
                assert b_slot == 0
