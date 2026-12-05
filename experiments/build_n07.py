"""Generates and executes C55 N07_statistics.ipynb on a fresh kernel and exports held-out figures/tables."""

from __future__ import annotations

import json
from pathlib import Path
from experiments.notebooks_runner import (
    build_notebook_dict,
    execute_notebook_fresh_kernel,
    make_code_cell,
    make_markdown_cell,
)


def main() -> None:
    repo = Path(__file__).resolve().parent.parent
    nb_path = repo / "notebooks" / "N07_statistics.ipynb"

    cells = [
        make_markdown_cell(
            "# N07 — Held-Out Statistical Inference, Effect Sizes & Figures (C55)\n"
            "Recomputes all held-out summaries from raw CSVs in `evidence/heldout/heldout_v1/`, reconciles SHA-256 manifests, and runs scene-clustered paired bootstrap CIs (`n=8` independent seeds)."
        ),
        make_code_cell(
            "import hashlib, json, math\n"
            "from pathlib import Path\n"
            "import numpy as np\n"
            "import pandas as pd\n"
            "from scipy import stats\n"
            "import matplotlib\n"
            "matplotlib.use('Agg')\n"
            "import matplotlib.pyplot as plt\n\n"
            "repo = Path('.').resolve()\n"
            "hdir = repo / 'evidence' / 'heldout' / 'heldout_v1'\n"
            "manifest = json.loads((hdir / 'manifest.json').read_text())\n"
            "for fname, expected_sha in manifest['checksums'].items():\n"
            "    actual_sha = hashlib.sha256((hdir / fname).read_bytes()).hexdigest()\n"
            "    assert actual_sha == expected_sha, f'Checksum mismatch for {fname}'\n\n"
            "df = pd.read_csv(hdir / 'raw_attempts.csv')\n"
            "df_batch = pd.read_csv(hdir / 'raw_repair_batch.csv')\n"
            "df_adv = pd.read_csv(hdir / 'raw_adverse_events.csv')\n"
            "assert len(df) == 5760, f'Expected 5760 rows, got {len(df)}'\n"
            "print('Reconciled raw rows:', len(df), '| Checksums verified:', len(manifest['checksums']))"
        ),
        make_code_cell(
            "# Scene-clustered paired comparison: latest_wrong vs exact_wrong across independent seeds (n=8)\n"
            "scene_df = df.groupby('seed').agg(\n"
            "    attempts=('exact_wrong', 'count'),\n"
            "    latest_wrong=('latest_wrong', 'sum'),\n"
            "    exact_wrong=('exact_wrong', 'sum'),\n"
            "    latest_accept=('latest_outcome', lambda s: int((s == 'ACCEPT').sum())),\n"
            "    exact_accept=('exact_outcome', lambda s: int((s == 'ACCEPT').sum())),\n"
            ").reset_index()\n"
            "scene_df['latest_wrong_rate'] = scene_df['latest_wrong'] / scene_df['attempts']\n"
            "scene_df['exact_wrong_rate'] = scene_df['exact_wrong'] / scene_df['attempts']\n"
            "scene_df['delta_wrong_reduction'] = scene_df['latest_wrong_rate'] - scene_df['exact_wrong_rate']\n"
            "scene_df['accept_retention'] = scene_df['exact_accept'] / scene_df['latest_accept']\n\n"
            "rng = np.random.default_rng(20261205)\n"
            "deltas = scene_df['delta_wrong_reduction'].to_numpy()\n"
            "boot_means = np.array([\n"
            "    rng.choice(deltas, size=len(deltas), replace=True).mean()\n"
            "    for _ in range(10000)\n"
            "])\n"
            "ci_low, ci_high = float(np.percentile(boot_means, 2.5)), float(np.percentile(boot_means, 97.5))\n"
            "wilcoxon_stat, wilcoxon_p = stats.wilcoxon(scene_df['latest_wrong'], scene_df['exact_wrong'], alternative='greater')\n\n"
            "# Stratified breakdown across the 5 spatial strata with Bonferroni alpha = 0.05/5 = 0.01\n"
            "strata_rows = {}\n"
            "for stratum, grp in df.groupby('stratum'):\n"
            "    lw = int(grp['latest_wrong'].sum())\n"
            "    ew = int(grp['exact_wrong'].sum())\n"
            "    n = int(len(grp))\n"
            "    _, fisher_p = stats.fisher_exact([[lw, n - lw], [ew, n - ew]], alternative='greater')\n"
            "    strata_rows[str(stratum)] = {\n"
            "        'attempts': n,\n"
            "        'latestWrong': lw,\n"
            "        'exactWrong': ew,\n"
            "        'exactAccepts': int((grp['exact_outcome'] == 'ACCEPT').sum()),\n"
            "        'latestAccepts': int((grp['latest_outcome'] == 'ACCEPT').sum()),\n"
            "        'fisherP': float(fisher_p),\n"
            "        'significantAtBonferroni0_01': bool(fisher_p < 0.01),\n"
            "    }\n\n"
            "print(scene_df[['seed', 'attempts', 'latest_wrong', 'exact_wrong', 'delta_wrong_reduction', 'accept_retention']].to_string(index=False))"
        ),
        make_code_cell(
            "# Plot held-out scene wrong-accept comparison & shift/missing-rate sensitivity\n"
            "fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.0))\n"
            "x = np.arange(len(scene_df))\n"
            "axes[0].bar(x - 0.18, scene_df['latest_wrong_rate'] * 100, width=0.36, label='Latest/Nominal (%)', color='#b86b00')\n"
            "axes[0].bar(x + 0.18, scene_df['exact_wrong_rate'] * 100, width=0.36, label='Exact Consensus (%)', color='#087e83')\n"
            "axes[0].set_xticks(x)\n"
            "axes[0].set_xticklabels([str(s) for s in scene_df['seed']])\n"
            "axes[0].set_xlabel('Held-Out Seed')\n"
            "axes[0].set_ylabel('Wrong-Accept Rate (%)')\n"
            "axes[0].set_title('Held-Out Wrong-Accepts per Independent Seed')\n"
            "axes[0].legend()\n\n"
            "shift_grp = df.groupby('shift_radius_px').agg(\n"
            "    latest_wrong_pct=('latest_wrong', lambda s: 100.0 * s.mean()),\n"
            "    exact_wrong_pct=('exact_wrong', lambda s: 100.0 * s.mean()),\n"
            "    exact_accept_pct=('exact_outcome', lambda s: 100.0 * (s == 'ACCEPT').mean()),\n"
            ").reset_index()\n"
            "axes[1].plot(shift_grp['shift_radius_px'], shift_grp['latest_wrong_pct'], marker='o', label='Latest Wrong %', color='#b86b00')\n"
            "axes[1].plot(shift_grp['shift_radius_px'], shift_grp['exact_wrong_pct'], marker='s', label='Exact Wrong %', color='#087e83')\n"
            "axes[1].set_xlabel('Shift Uncertainty Radius (px)')\n"
            "axes[1].set_ylabel('Rate (%)')\n"
            "axes[1].set_title('Wrong-Accept Sensitivity Across Shift Bounds')\n"
            "axes[1].legend()\n\n"
            "fig.tight_layout()\n"
            "(repo / 'evidence' / 'notebooks').mkdir(parents=True, exist_ok=True)\n"
            "fig.savefig(repo / 'evidence' / 'notebooks' / 'n07_heldout_effects.png', dpi=140)\n"
            "plt.close(fig)\n\n"
            "summary_out = {\n"
            "    'heldoutAttempts': int(len(df)),\n"
            "    'independentSeeds': int(len(scene_df)),\n"
            "    'meanDeltaWrongReduction': round(float(deltas.mean()), 6),\n"
            "    'bootstrap95CI': [round(ci_low, 6), round(ci_high, 6)],\n"
            "    'wilcoxonStat': float(wilcoxon_stat),\n"
            "    'wilcoxonOneSidedP': round(float(wilcoxon_p), 6),\n"
            "    'overallAcceptRetention': round(float(scene_df['exact_accept'].sum() / scene_df['latest_accept'].sum()), 5),\n"
            "    'batchParityMismatches': int(df_batch['batch_scalar_mismatches'].sum()),\n"
            "    'adverseAbaRejectedAll': bool((df_adv['interval_valid'] == False).all()),\n"
            "    'strata': strata_rows,\n"
            "    'adverseMissingCandidateExactWrong': int(df[df['incomplete_candidate_set'] == True]['exact_wrong'].sum()),\n"
            "}\n"
            "(repo / 'evidence' / 'notebooks' / 'n07_summary.json').write_text(json.dumps(summary_out, indent=2) + '\\n')\n"
            "print(json.dumps(summary_out, indent=2))"
        ),
    ]

    nb_path.write_text(json.dumps(build_notebook_dict(cells), indent=2) + "\n", encoding="utf-8")
    print("Executing N07_statistics.ipynb on fresh kernel...")
    execute_notebook_fresh_kernel(nb_path, cwd=repo)
    print("OK: N07_statistics.ipynb")


if __name__ == "__main__":
    main()
