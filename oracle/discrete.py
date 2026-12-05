"""Independent Python discrete ground-truth oracle (C19 / S15).

Strict independence invariants:
- Never imports TypeScript core code, witness caches, or production transforms.
- Parses schema-compatible dictionaries/JSON directly.
- Evaluates realized presentation truth and exact candidate agreement by direct
  enumeration over every permitted source sample.
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
import math
from typing import Any, Mapping, Sequence


SUPPORTED_SCHEMA_VERSION = "1.0.0"

SELECTABLE = "SELECTABLE"
BACKGROUND = "BACKGROUND"
BLOCKER = "BLOCKER"
HOLE = "HOLE"
MIXED = "MIXED"
UNKNOWN = "UNKNOWN"

VALID_CATEGORIES = frozenset({SELECTABLE, BACKGROUND, BLOCKER, HOLE, MIXED, UNKNOWN})


@dataclass(frozen=True)
class OracleObjectIdentity:
    id: str
    generation: int
    category: str
    eligible: bool


@dataclass(frozen=True)
class OracleDecision:
    outcome: str  # "ACCEPT" | "DEFER" | "REJECT"
    reason: str
    identity_id: str | None = None
    generation: int | None = None
    category: str | None = None


@dataclass(frozen=True)
class OracleAttemptLabels:
    realized_eligible: bool
    realized_identity_id: str | None
    realized_generation: int | None
    realized_category: str
    candidate_agreement_eligible: bool
    candidate_agreement_identity_id: str | None
    candidate_agreement_generation: int | None
    agreement_decision: OracleDecision


def _is_finite_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(val)


def _to_fraction(val: Any) -> Fraction:
    if isinstance(val, int) and not isinstance(val, bool):
        return Fraction(val)
    if isinstance(val, float):
        if not math.isfinite(val):
            raise ValueError(f"Non-finite float: {val}")
        return Fraction(str(val))
    raise TypeError(f"Unsupported numeric value: {val!r}")


def _sample_source_cell(
    source_grid: Mapping[str, Any],
    sx: int,
    sy: int,
    permissions: Mapping[str, bool] | None = None,
) -> tuple[str, bool, str | None, int | None]:
    """Reads a single integer source pixel (sx, sy) from a schema-compatible grid."""
    width = source_grid["width"]
    height = source_grid["height"]
    if sx < 0 or sx >= width or sy < 0 or sy >= height:
        return (HOLE, False, None, None)

    cell = source_grid["cells"][sy * width + sx]
    category = cell["category"]
    if category not in VALID_CATEGORIES:
        return (UNKNOWN, False, None, None)

    if category != SELECTABLE:
        return (category, False, None, None)

    obj_id = cell.get("id")
    gen = cell.get("generation")
    eligible = bool(cell.get("eligible", False))
    if not isinstance(obj_id, str) or not obj_id or not isinstance(gen, int) or gen < 0:
        return (UNKNOWN, False, None, None)

    if permissions is not None and permissions.get(obj_id) is False:
        return (SELECTABLE, False, obj_id, gen)

    return (SELECTABLE, eligible, obj_id, gen)


def _permitted_source_indices_for_candidate(
    candidate: Mapping[str, Any],
    query_x: int,
    query_y: int,
) -> tuple[str | None, list[tuple[int, int]]]:
    """Directly enumerates every integer source pixel contributing to display pixel (query_x, query_y)."""
    if not candidate.get("complete", False):
        return ("UNKNOWN_PRESENTATION", [])

    vp = candidate.get("viewport")
    clip = candidate.get("clippingRect")
    if not isinstance(vp, Mapping) or not isinstance(clip, Mapping):
        return ("UNKNOWN_PRESENTATION", [])

    qx_center = Fraction(query_x) + Fraction(1, 2)
    qy_center = Fraction(query_y) + Fraction(1, 2)

    # Display pixel center must lie inside half-open clippingRect and viewport [0, w) x [0, h).
    try:
        cx0 = _to_fraction(clip["x0"])
        cy0 = _to_fraction(clip["y0"])
        cx1 = _to_fraction(clip["x1"])
        cy1 = _to_fraction(clip["y1"])
    except (KeyError, TypeError, ValueError):
        return ("INVALID_COORDINATE", [])

    if (
        query_x < 0
        or query_x >= vp["width"]
        or query_y < 0
        or query_y >= vp["height"]
        or qx_center < cx0
        or qx_center >= cx1
        or qy_center < cy0
        or qy_center >= cy1
    ):
        return ("INVALID_COORDINATE", [])

    tm = candidate.get("transformModel", {})
    kind = tm.get("kind")
    if kind not in ("integer_shift", "fractional_translation"):
        return ("UNSUPPORTED_GEOMETRY", [])

    try:
        dx = _to_fraction(tm["dx"])
        dy = _to_fraction(tm["dy"])
    except (KeyError, TypeError, ValueError):
        return ("INVALID_COORDINATE", [])

    if kind == "integer_shift" and (dx.denominator != 1 or dy.denominator != 1):
        return ("INVALID_COORDINATE", [])

    fs = candidate.get("filterSupport", {})
    fkind = fs.get("kind")
    if fkind not in ("nearest", "bilinear", "custom"):
        return ("UNSUPPORTED_GEOMETRY", [])

    try:
        radius = _to_fraction(fs["radiusPx"])
    except (KeyError, TypeError, ValueError):
        return ("INVALID_COORDINATE", [])
    if radius < 0:
        return ("INVALID_COORDINATE", [])

    # Continuous source region mapped from display pixel [query_x, query_x + 1) x [query_y, query_y + 1)
    # expanded by filter radius using exact rational arithmetic.
    min_sx = Fraction(query_x) - dx - radius
    max_sx = Fraction(query_x + 1) - dx + radius
    min_sy = Fraction(query_y) - dy - radius
    max_sy = Fraction(query_y + 1) - dy + radius

    if kind == "integer_shift" and radius == 0:
        sx_int = int(Fraction(query_x) - dx)
        sy_int = int(Fraction(query_y) - dy)
        return (None, [(sx_int, sy_int)])

    sx_start = math.floor(min_sx)
    sx_end = math.ceil(max_sx)
    sy_start = math.floor(min_sy)
    sy_end = math.ceil(max_sy)

    coords: list[tuple[int, int]] = []
    for sy in range(sy_start, sy_end):
        for sx in range(sx_start, sx_end):
            # Include pixel (sx, sy) iff its square [sx, sx+1) x [sy, sy+1) overlaps support.
            if Fraction(sx + 1) > min_sx and Fraction(sx) < max_sx and Fraction(sy + 1) > min_sy and Fraction(sy) < max_sy:
                coords.append((sx, sy))

    if not coords:
        return ("UNKNOWN_PRESENTATION", [])
    return (None, coords)


def evaluate_candidate_agreement(
    candidate_set: Mapping[str, Any],
    frames_by_id: Mapping[str, Mapping[str, Any]],
    query_x: int,
    query_y: int,
    permissions: Mapping[str, bool] | None = None,
) -> OracleDecision:
    """Computes exact ground-truth candidate consensus across all permitted candidates & samples."""
    if candidate_set.get("schemaVersion") != SUPPORTED_SCHEMA_VERSION:
        return OracleDecision(outcome="REJECT", reason="UNKNOWN_PRESENTATION")

    if not candidate_set.get("signature") or not isinstance(candidate_set.get("signature"), str):
        return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")

    if not candidate_set.get("complete", False):
        return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")

    candidates: Sequence[Mapping[str, Any]] = candidate_set.get("candidates", [])
    if not candidates:
        return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")

    seen_cand_ids: set[str] = set()
    agreed: tuple[str, int] | None = None

    for cand in candidates:
        cid = cand.get("candidateId")
        if not isinstance(cid, str) or not cid or cid in seen_cand_ids:
            return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")
        seen_cand_ids.add(cid)

        source_ids = cand.get("sourceFrameIds", [])
        if len(source_ids) != 1:
            return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")
        frame_id = source_ids[0]
        if frame_id not in frames_by_id:
            return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")
        frame_grid = frames_by_id[frame_id]
        if not frame_grid.get("complete", False):
            return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")

        err_reason, coords = _permitted_source_indices_for_candidate(cand, query_x, query_y)
        if err_reason is not None:
            return OracleDecision(outcome="DEFER", reason=err_reason)

        for sx, sy in coords:
            cat, eligible, obj_id, gen = _sample_source_cell(frame_grid, sx, sy, permissions)
            if cat in (UNKNOWN, HOLE, MIXED):
                return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION", category=cat)
            if cat in (BACKGROUND, BLOCKER):
                return OracleDecision(outcome="DEFER", reason="CANDIDATE_CONFLICT", category=cat)
            if not eligible or obj_id is None or gen is None:
                return OracleDecision(outcome="DEFER", reason="PERMISSION_DENIED", category=cat)

            pair = (obj_id, gen)
            if agreed is None:
                agreed = pair
            elif agreed != pair:
                return OracleDecision(outcome="DEFER", reason="CANDIDATE_CONFLICT", category=MIXED)

    if agreed is None:
        return OracleDecision(outcome="DEFER", reason="UNKNOWN_PRESENTATION")

    return OracleDecision(
        outcome="ACCEPT",
        reason="EXACT_AGREEMENT",
        identity_id=agreed[0],
        generation=agreed[1],
        category=SELECTABLE,
    )


def evaluate_realized_and_agreement(
    candidate_set: Mapping[str, Any],
    realized_candidate_id: str,
    frames_by_id: Mapping[str, Mapping[str, Any]],
    query_x: int,
    query_y: int,
    permissions: Mapping[str, bool] | None = None,
) -> OracleAttemptLabels:
    """Computes both realized ground truth and candidate-agreement labels for offline audit."""
    agreement = evaluate_candidate_agreement(
        candidate_set=candidate_set,
        frames_by_id=frames_by_id,
        query_x=query_x,
        query_y=query_y,
        permissions=permissions,
    )

    realized_cand = next(
        (c for c in candidate_set.get("candidates", []) if c.get("candidateId") == realized_candidate_id),
        None,
    )
    if realized_cand is None:
        return OracleAttemptLabels(
            realized_eligible=False,
            realized_identity_id=None,
            realized_generation=None,
            realized_category=UNKNOWN,
            candidate_agreement_eligible=(agreement.outcome == "ACCEPT"),
            candidate_agreement_identity_id=agreement.identity_id,
            candidate_agreement_generation=agreement.generation,
            agreement_decision=agreement,
        )

    single_cand_set = {
        **candidate_set,
        "complete": True,
        "candidates": [realized_cand],
    }
    realized_eval = evaluate_candidate_agreement(
        candidate_set=single_cand_set,
        frames_by_id=frames_by_id,
        query_x=query_x,
        query_y=query_y,
        permissions=permissions,
    )

    return OracleAttemptLabels(
        realized_eligible=(realized_eval.outcome == "ACCEPT"),
        realized_identity_id=realized_eval.identity_id,
        realized_generation=realized_eval.generation,
        realized_category=realized_eval.category or UNKNOWN,
        candidate_agreement_eligible=(agreement.outcome == "ACCEPT"),
        candidate_agreement_identity_id=agreement.identity_id,
        candidate_agreement_generation=agreement.generation,
        agreement_decision=agreement,
    )
