"""CLI runner for VeriSpan-AR offline CPU experiments (C46 / C54).

Usage:
    python -m experiments.run --config configs/smoke.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
import pandas as pd

from experiments.manifest import (
    prepare_unique_output_dir,
    validate_config,
    write_run_manifest,
)
from experiments.workloads import run_workloads


def execute_experiment(
    *,
    config_path: Path,
    out_base: Path | None = None,
    run_id: str | None = None,
) -> Path:
    repo_root = Path(__file__).resolve().parent.parent
    if not config_path.exists():
        raise FileNotFoundError(f"Experiment config not found: {config_path}")

    raw_cfg = json.loads(config_path.read_text(encoding="utf-8"))
    cfg = validate_config(raw_cfg)

    default_base = (
        repo_root / "evidence" / "heldout"
        if cfg["mode"] == "heldout"
        else repo_root / "evidence" / "runs" / str(cfg["mode"])
    )
    target_dir = prepare_unique_output_dir(out_base or default_base, run_id=run_id)

    attempt_rows, batch_rows, adverse_rows = run_workloads(cfg)
    df_attempts = pd.DataFrame(attempt_rows)
    df_batch = pd.DataFrame(batch_rows)
    df_adverse = pd.DataFrame(adverse_rows)

    attempts_csv = target_dir / "raw_attempts.csv"
    batch_csv = target_dir / "raw_repair_batch.csv"
    adverse_csv = target_dir / "raw_adverse_events.csv"
    df_attempts.to_csv(attempts_csv, index=False)
    df_batch.to_csv(batch_csv, index=False)
    df_adverse.to_csv(adverse_csv, index=False)

    total_attempts = int(len(df_attempts))
    latest_wrong = int(df_attempts["latest_wrong"].sum()) if total_attempts > 0 else 0
    exact_wrong = int(df_attempts["exact_wrong"].sum()) if total_attempts > 0 else 0
    latest_accepts = int((df_attempts["latest_outcome"] == "ACCEPT").sum()) if total_attempts > 0 else 0
    exact_accepts = int((df_attempts["exact_outcome"] == "ACCEPT").sum()) if total_attempts > 0 else 0
    batch_mismatches = int(df_batch["batch_scalar_mismatches"].sum()) if len(df_batch) > 0 else 0

    summary = {
        "totalAttempts": total_attempts,
        "batchGridChecks": int(len(df_batch)),
        "adverseEventChecks": int(len(df_adverse)),
        "logicalMetrics": {
            "latestAcceptCount": latest_accepts,
            "latestWrongAcceptCount": latest_wrong,
            "latestWrongRate": round(latest_wrong / total_attempts, 6) if total_attempts else 0.0,
            "exactAcceptCount": exact_accepts,
            "exactWrongAcceptCount": exact_wrong,
            "exactWrongRate": round(exact_wrong / total_attempts, 6) if total_attempts else 0.0,
            "batchScalarMismatches": batch_mismatches,
        },
        "pythonTimingMetricsMs": {
            "medianExactEvalMs": float(df_attempts["exact_eval_ms"].median()) if total_attempts else 0.0,
            "p95ExactEvalMs": float(df_attempts["exact_eval_ms"].quantile(0.95)) if total_attempts else 0.0,
            "medianBatchNumpyMs": float(df_batch["batch_numpy_ms"].median()) if len(df_batch) else 0.0,
        },
    }

    summary_json = target_dir / "summary.json"
    summary_json.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    write_run_manifest(
        out_dir=target_dir,
        repo_root=repo_root,
        config_path=config_path,
        config=cfg,
        summary=summary,
        artifact_files=[attempts_csv, batch_csv, adverse_csv, summary_json],
    )
    return target_dir


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run VeriSpan-AR reproducible CPU experiment.")
    parser.add_argument("--config", required=True, help="Path to JSON experiment config")
    parser.add_argument("--out-base", default=None, help="Optional base output directory")
    parser.add_argument("--run-id", default=None, help="Optional unique run directory name")
    args = parser.parse_args(argv)

    out_dir = execute_experiment(
        config_path=Path(args.config),
        out_base=Path(args.out_base) if args.out_base else None,
        run_id=args.run_id,
    )
    print(json.dumps({"status": "PASS", "outputDir": str(out_dir)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
