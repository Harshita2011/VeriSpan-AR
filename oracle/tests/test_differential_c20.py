"""Differential verification of C19 independent Python oracle against shared C19/C20 fixtures."""

import json
from pathlib import Path

from oracle.discrete import evaluate_candidate_agreement


FIXTURE_PATH = Path(__file__).resolve().parents[2] / "fixtures" / "public_synthetic" / "c19_c20_differential.json"


def test_shared_differential_fixture_matches_oracle() -> None:
    data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    frames = data["frames"]

    for case in data["cases"]:
        res = evaluate_candidate_agreement(
            candidate_set=case["candidateSet"],
            frames_by_id=frames,
            query_x=case["query"]["x"],
            query_y=case["query"]["y"],
            permissions=case["permissions"],
        )
        expected = case["expected"]
        assert res.outcome == expected["outcome"], case["name"]
        assert res.reason == expected["reason"], case["name"]
        if "id" in expected:
            assert res.identity_id == expected["id"], case["name"]
            assert res.generation == expected["generation"], case["name"]
