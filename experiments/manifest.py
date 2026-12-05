"""Manifest generation, SHA-256 verification, environment capture, and config guards (C46)."""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import platform
import subprocess
import sys
from typing import Any, Mapping

import numpy as np
import pandas as pd
import scipy


ALLOWED_MODES = frozenset({"smoke", "pilot", "heldout"})


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def canonical_json_hash(obj: Any) -> str:
    encoded = json.dumps(obj, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return sha256_bytes(encoded)


def capture_git_info(repo_root: Path) -> dict[str, Any]:
    def _run(args: list[str]) -> str:
        res = subprocess.run(
            args,
            cwd=str(repo_root),
            capture_output=True,
            text=True,
            check=False,
        )
        return res.stdout.strip() if res.returncode == 0 else "unknown"

    head = _run(["git", "rev-parse", "HEAD"])
    branch = _run(["git", "rev-parse", "--abbrev-ref", "HEAD"])
    status_out = _run(["git", "status", "--porcelain"])
    return {
        "commit": head,
        "branch": branch,
        "workingTreeDirty": len(status_out) > 0,
    }


def capture_environment(repo_root: Path) -> dict[str, Any]:
    return {
        "os": f"{platform.system()} {platform.release()} ({platform.machine()})",
        "python": sys.version.split()[0],
        "numpy": np.__version__,
        "scipy": scipy.__version__,
        "pandas": pd.__version__,
        "timingDomain": "python_cpu_oracle_and_numpy_only_not_browser",
        "git": capture_git_info(repo_root),
    }


def validate_config(raw: Mapping[str, Any]) -> dict[str, Any]:
    required_keys = [
        "schemaVersion",
        "mode",
        "studyPartition",
        "seeds",
        "gridSizes",
        "candidateCounts",
        "shiftRadiiPx",
        "filterRadiiPx",
        "missingCandidateRates",
        "trialsPerConfig",
    ]
    for key in required_keys:
        if key not in raw:
            raise ValueError(f"Missing required experiment config key: '{key}'")

    mode = raw["mode"]
    if mode not in ALLOWED_MODES:
        raise ValueError(f"Unsupported experiment mode '{mode}'; expected one of {sorted(ALLOWED_MODES)}")

    seeds = raw["seeds"]
    if not isinstance(seeds, list) or len(seeds) == 0 or not all(isinstance(s, int) for s in seeds):
        raise ValueError("'seeds' must be a non-empty list of integers")
    if len(set(seeds)) != len(seeds):
        raise ValueError("'seeds' contains duplicate entries")

    for arr_key in ("candidateCounts", "shiftRadiiPx", "filterRadiiPx"):
        arr = raw[arr_key]
        if not isinstance(arr, list) or len(arr) == 0 or not all(isinstance(v, int) and v >= 0 for v in arr):
            raise ValueError(f"'{arr_key}' must be a non-empty list of non-negative integers")

    rates = raw["missingCandidateRates"]
    if (
        not isinstance(rates, list)
        or len(rates) == 0
        or not all(isinstance(r, (int, float)) and 0.0 <= float(r) <= 1.0 for r in rates)
    ):
        raise ValueError("'missingCandidateRates' must be values in [0, 1]")

    grids = raw["gridSizes"]
    if not isinstance(grids, list) or len(grids) == 0:
        raise ValueError("'gridSizes' must be a non-empty list of [width, height] pairs")
    for g in grids:
        if not isinstance(g, list) or len(g) != 2 or g[0] <= 0 or g[1] <= 0:
            raise ValueError(f"Invalid grid size entry: {g!r}")

    trials = raw["trialsPerConfig"]
    if not isinstance(trials, int) or trials <= 0:
        raise ValueError("'trialsPerConfig' must be a positive integer")

    return dict(raw)


def prepare_unique_output_dir(base_dir: Path, run_id: str | None = None) -> Path:
    if run_id:
        candidate = base_dir / run_id
    else:
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        candidate = base_dir / stamp
        suffix = 1
        while candidate.exists():
            candidate = base_dir / f"{stamp}_{suffix:02d}"
            suffix += 1

    if candidate.exists() and (candidate / "manifest.json").exists():
        raise FileExistsError(
            f"Refusing to overwrite frozen evidence directory: {candidate}"
        )
    candidate.mkdir(parents=True, exist_ok=False)
    return candidate


def write_run_manifest(
    *,
    out_dir: Path,
    repo_root: Path,
    config_path: Path,
    config: Mapping[str, Any],
    summary: Mapping[str, Any],
    artifact_files: list[Path],
) -> Path:
    checksums = {p.name: sha256_file(p) for p in artifact_files if p.exists()}
    manifest = {
        "schemaVersion": "1.0.0",
        "mode": config["mode"],
        "studyPartition": config["studyPartition"],
        "createdAtUtc": datetime.now(timezone.utc).isoformat(),
        "configPath": str(config_path),
        "configSha256": canonical_json_hash(config),
        "environment": capture_environment(repo_root),
        "summary": summary,
        "checksums": checksums,
    }
    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest_path
