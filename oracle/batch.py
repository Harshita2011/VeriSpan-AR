"""Independent NumPy batched vectorized discrete consensus baseline (C42).

Strictly separated from TypeScript core runtime and timings (Python-only reference).
Evaluates integer/outward consensus across a full (H, W) frame grid cleanly using NumPy.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import time
import numpy as np


@dataclass(frozen=True)
class VectorizedBatchResult:
    accepted_slots: np.ndarray  # int32 (H, W); 0 = DEFER/non-accept, >0 = agreed object slot
    build_ms: float


def evaluate_batch_discrete_numpy(
    source_slots: np.ndarray,
    slot_eligible: np.ndarray,
    shifts_dx_dy: list[tuple[int, int]],
    *,
    frame_complete: bool = True,
    tracking_valid: bool = True,
) -> VectorizedBatchResult:
    """Computes full-viewport discrete consensus using vectorized NumPy slicing.

    Args:
        source_slots: int32 array of shape (H, W); 0=background, -1=unknown, >=1=entry index (1-based).
        slot_eligible: bool array where slot_eligible[slot] is True iff slot >= 1 and selectable+eligible.
        shifts_dx_dy: list of integer candidate display-to-source shifts (dx, dy), where source x = qx - dx.
    """
    t0 = time.perf_counter()
    h, w = source_slots.shape
    out = np.zeros((h, w), dtype=np.int32)

    if not frame_complete or not tracking_valid or len(shifts_dx_dy) == 0:
        return VectorizedBatchResult(accepted_slots=out, build_ms=(time.perf_counter() - t0) * 1000.0)

    agreed = np.full((h, w), -2, dtype=np.int32)  # -2 sentinel = unset
    valid_mask = np.ones((h, w), dtype=bool)

    for dx, dy in shifts_dx_dy:
        if not isinstance(dx, int) or not isinstance(dy, int):
            raise ValueError("Vectorized batch baseline supports integer shifts only; unsupported transform")
        # Inverse sampling: display [0..h, 0..w) reads source [y - dy, x - dx)
        shifted = np.full((h, w), -1, dtype=np.int32)
        qy0 = max(0, dy)
        qy1 = min(h, h + dy)
        qx0 = max(0, dx)
        qx1 = min(w, w + dx)
        if qy1 > qy0 and qx1 > qx0:
            shifted[qy0:qy1, qx0:qx1] = source_slots[(qy0 - dy):(qy1 - dy), (qx0 - dx):(qx1 - dx)]

        # Must map to eligible slot (> 0 and slot_eligible[slot])
        in_range = shifted > 0
        elig = np.zeros((h, w), dtype=bool)
        if np.any(in_range):
            elig[in_range] = slot_eligible[shifted[in_range]]
        valid_mask &= elig

        unset = agreed == -2
        agreed = np.where(unset, shifted, np.where(agreed == shifted, agreed, -1))
        valid_mask &= agreed > 0

    out = np.where(valid_mask & (agreed > 0), agreed, 0).astype(np.int32)
    elapsed_ms = max(0.0, (time.perf_counter() - t0) * 1000.0)
    return VectorizedBatchResult(accepted_slots=out, build_ms=elapsed_ms)
