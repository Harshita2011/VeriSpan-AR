# Gate 6 Review — Research Gate & Reproducibility Audit (`C46`–`C56`)

- **Gate:** Gate 6 (`Research Gate & Independent Reproducibility Audit`)
- **Milestone / Tickets Covered:** `C46`–`C56`
- **Status:** **`PASS` (Conditional on Synthetic/Bounded Scope & Disclosed Negative Strata)**

---

## 1. Frozen Protocol & Reproducibility Audit (`C53`, `C54`, `C56`)
- **Frozen Protocol:** [`docs/protocol.md`](../protocol.md) (`experiments/configs/heldout.json`)
- **Pre-Run Canonical Config SHA-256:** `4900ff1870bf92598738829f02ead9b2ade721f0094cd0b4eb7e598854ee3754`
- **Held-Out Run (`evidence/heldout/heldout_v1`):** `5,760` attempts across `8` independent seeds (`701`–`708`), `16` vectorized batch grid checks, `8` continuous A-B-A probes — `0` skipped rows.
- **Clean Reproduction Verification (`evidence/audit/clean_repro_v1` + `audit_check.json`):** Re-running `experiments/configs/heldout.json` from scratch into a separate audit directory reproduced all **`5,760`** logical attempt rows bit-for-bit (`logicalIdentical: true`, `configSha256Match: true`).
- **Fresh-Kernel Notebooks (`N01`–`N07`):** All 7 CPU notebooks (`notebooks/N01_oracle.ipynb` through `N07_statistics.ipynb`) executed cleanly top-to-bottom on fresh IPython `.venv` kernels with zero errors.

---

## 2. Primary Go / No-Go Findings (Recomputed from Raw Rows in `N07`)
1. **GO — Wrong-Accept Elimination Within Modeled Uncertainty (`H1`–`H3`):**
   - `latest` / nominal baseline committed **`81 / 5,760`** wrong accepts (`1.41%` overall; up to `~5%` at `shift_radius_px = 4`, and **`67 / 1,152` (`5.82%`)** on `interior` occluded regions + `14 / 1,152` on `secondary_target`).
   - **Exact Candidate Consensus (`exact`):** committed **`0 / 5,760`** wrong accepts (`0.00%`) across all `8` seeds, while retaining **`89.89%`** (`2,071 / 2,304`) of valid accepts (`meanDeltaWrongReduction = 0.014063`, bootstrap 95% CI `[0.009549, 0.01875]`, one-sided paired Wilcoxon `p = 0.003906`).
   - **Missing-Candidate Negative Control (`incomplete_candidate_set`):** `0` wrong accepts under `exact` (`UNKNOWN_PRESENTATION` deferred 100%).
   - **Vectorized NumPy Batch Parity:** `0 / 16` mismatches vs scalar Python discrete oracle (`oracle/batch.py` vs `oracle/discrete.py`).
   - **Adverse A-B-A Continuous Intervals:** `8 / 8` endpoint-passing transient-blocker cases properly rejected by exact rational `oracle/continuous.py`.
2. **NO-GO ON UNIVERSAL CACHE SPEEDUP (`H4` — Explicit Negative Result Preserved):**
   - Under low per-epoch query density (`1`–`40` queries at small `K`), uncached `ExactClickBaseline` (`0.128`–`0.762 ms` per 40 queries in Node `128×96`) and `LazyPointMemoBaseline` (`0.122`–`0.811 ms`) are strictly faster than rebuilding or repairing full-viewport witness trees (`8.969`–`46.026 ms`). Incremental witness repair is justified strictly for continuous full-frame witness overlay maintenance (`56 / 737` recomputed nodes at `1.27%` dirty fraction), NOT as a general acceleration claim for sparse point clicks.
3. **LIVE WEBCAM EVIDENCE BOUNDARY (`N06`):**
   - Zero real physical webcam telemetry captures exist yet (`evidence/live_ar` empty -> `N06` explicitly rejected mocked/synthetic logs as live camera proof). Real webcam capture remains pending manual owner test (`docs/checklists/camera-manual.md`).
