# VeriSpan-AR Frozen Held-Out Experimental Protocol (`C53`)

- **Protocol Version:** `1.0.0` (Frozen prior to executing `C54`)
- **Frozen Config Path:** [`experiments/configs/heldout.json`](../experiments/configs/heldout.json)
- **Pre-Run File SHA-256:** `b44fff420d1f4acb09a109a4ef345e02da859915615355055d7b376ffa630bfc`
- **Pre-Run Canonical JSON SHA-256:** `4900ff1870bf92598738829f02ead9b2ade721f0094cd0b4eb7e598854ee3754`
- **Frozen Baseline & Repair Revisions:**
  - Schema v`1.0.0` (`packages/schema/src/`)
  - Gate 5 Pilot Policy (`configs/pilot/repair_policy.json`)

---

## 1. Disjoint Seed Allocation
- **Assembly UI tuning seeds (excluded):** `42, 77, 108`
- **Shelving tuning seeds (excluded):** `201, 202, 203`
- **Shelving UI heldout seeds:** `301, 302, 303, 304`
- **Runner smoke seeds (excluded):** `501, 502`
- **Runner pilot seeds (excluded):** `601, 602, 603, 604, 605`
- **Frozen Held-Out Seeds (`C53`–`C54`):** **`701, 702, 703, 704, 705, 706, 707, 708`** (strictly zero overlap with tuning/smoke/pilot sets).

---

## 2. Predeclared Hypotheses & Primary Comparisons
1. **H1 (Wrong-Accept Elimination Within Modeled Uncertainty):**
   - Primary paired comparison: `exact` (`Exact Candidate Consensus` + completeness gate) vs. `latest`/`nominal` baseline evaluated on identical scenes (`seeds 701..708`, `gridSizes [[32,24],[48,36]]`, `candidateCounts [1,3,5]`, `shiftRadiiPx [0,1,2,4]`, `filterRadiiPx [0,1]`, `missingCandidateRates [0.0,0.05,0.20]`, `trialsPerConfig=5` = **5,760 expected attempt rows**).
   - Metric: scene-clustered paired difference in wrong-accept rate (`latest_wrong - exact_wrong`), stratified Wilson 95% CIs, and valid acceptance coverage.
2. **H2 (Vectorized Batch Differential Parity):**
   - NumPy batched discrete oracle (`oracle/batch.py`) produces `0` mismatches against scalar `oracle/discrete.py` across all held-out grid samples (`16` grid evaluations).
3. **H3 (Adverse Continuous Interval Counterexamples):**
   - Transient A-B-A blocker sweep probes (`8` seeds) pass both endpoint checks yet reject interval consensus under `interval_optional_policy`.
4. **H4 (Amortization Scope Discipline):**
   - No universal speedup is claimed for cached trees over single-point exact evaluation (`N04` negative sparse-query regime already disclosed in Gate 5).

---

## 3. Sample Budget, Multiplicity & Failure Handling
- **Total Held-Out Sample Budget:** `8 seeds × 2 grids × 3 cand_counts × 4 shifts × 2 filters × 3 missing_rates × 5 trials = 5,760` attempts.
- **Multiplicity Control:** Paired primary endpoint is H1 overall scene-mean delta (`exact_wrong` vs `latest_wrong`, 1 primary test); stratum-level CIs (`interior`, `boundary`, `blocker`, `empty`, `secondary_target`) use Holm-Bonferroni / Bonferroni reporting (`α = 0.05 / 5 = 0.01`).
- **Failure Handling & Anti-cherry-picking Rule:** All raw rows (`raw_attempts.csv`, `raw_repair_batch.csv`, `raw_adverse_events.csv`) are preserved inside `evidence/heldout/heldout_v1/` with SHA-256 checksums. Any failed run or wrong-accept discrepancy must stop downstream claims and be reported verbatim; no rerun overwrites an existing output directory.
