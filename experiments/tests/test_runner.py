"""Tests for C46 reproducible experiment runner and manifests."""

import json
from pathlib import Path
import pandas as pd
import pytest

from experiments.manifest import validate_config
from experiments.run import execute_experiment


LOGICAL_COLUMNS = [
    "seed",
    "grid_w",
    "grid_h",
    "candidate_count",
    "shift_radius_px",
    "filter_radius_px",
    "missing_rate",
    "trial_idx",
    "stratum",
    "realized_eligible",
    "realized_id",
    "realized_category",
    "latest_outcome",
    "latest_id",
    "latest_wrong",
    "exact_outcome",
    "exact_id",
    "exact_reason",
    "exact_wrong",
    "incomplete_candidate_set",
]


def test_smoke_runner_determinism_and_fail_loud(tmp_path: Path) -> None:
    cfg_path = Path("configs/smoke.json")
    run1 = execute_experiment(config_path=cfg_path, out_base=tmp_path, run_id="smoke-a")
    run2 = execute_experiment(config_path=cfg_path, out_base=tmp_path, run_id="smoke-b")

    # Logical columns must be byte-for-byte equal between two deterministic runs
    df1 = pd.read_csv(run1 / "raw_attempts.csv")[LOGICAL_COLUMNS]
    df2 = pd.read_csv(run2 / "raw_attempts.csv")[LOGICAL_COLUMNS]
    pd.testing.assert_frame_equal(df1, df2)

    m1 = json.loads((run1 / "manifest.json").read_text(encoding="utf-8"))
    assert m1["mode"] == "smoke"
    assert m1["summary"]["logicalMetrics"]["exactWrongAcceptCount"] == 0
    assert m1["summary"]["logicalMetrics"]["batchScalarMismatches"] == 0
    assert "raw_attempts.csv" in m1["checksums"]
    assert m1["environment"]["timingDomain"] == "python_cpu_oracle_and_numpy_only_not_browser"

    # Overwriting an existing run directory must fail loud
    with pytest.raises(FileExistsError):
        execute_experiment(config_path=cfg_path, out_base=tmp_path, run_id="smoke-a")

    # Missing required config keys must fail loud
    with pytest.raises(ValueError):
        validate_config({"schemaVersion": "1.0.0", "mode": "smoke"})


def test_heldout_seeds_are_disjoint_from_smoke_pilot_and_ui_tuning() -> None:
    smoke = json.loads(Path("configs/smoke.json").read_text(encoding="utf-8"))
    pilot = json.loads(Path("configs/pilot/pilot.json").read_text(encoding="utf-8"))
    heldout = json.loads(Path("experiments/configs/heldout.json").read_text(encoding="utf-8"))

    excluded = {42, 77, 108, 201, 202, 203}
    smoke_seeds = set(smoke["seeds"])
    pilot_seeds = set(pilot["seeds"])
    heldout_seeds = set(heldout["seeds"])

    assert heldout_seeds.isdisjoint(excluded)
    assert heldout_seeds.isdisjoint(smoke_seeds)
    assert heldout_seeds.isdisjoint(pilot_seeds)
    assert validate_config(heldout)["mode"] == "heldout"
