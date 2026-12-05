# VeriSpan-AR Paper Outline & Provenance Draft (`C59`)

> **PUBLICATION HOLD NOTICE:** Internal course/research manuscript draft. Do **NOT** upload to public preprint servers or submit externally until institutional IP review (`docs/ip/claim-chart.md`) and owner sign-off complete.

---

## Title
**VeriSpan-AR: Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality**

## Authors & Affiliation
School of Computer Science and Engineering (SCOPE), VIT Vellore (CSI4005 Augmented and Virtual Reality)

---

## 1. Abstract Outline
- **Problem:** Consumer camera-based AR selection relies on single-frame GPU ID picking or smoothed poses without modeling discrete presentation latency, spatial shift bounds, blocker sweeps, or asynchronous worker races—leading to unintended actions when UI/occluders move near selection time.
- **Approach:** We introduce **VeriSpan-AR**, a local CPU/WebGL architecture separating read-only spatial witness precomputation from a single synchronous atomic commit owner (`@verispan/core`), verified against independent Python discrete (`oracle/discrete.py`), NumPy batch (`oracle/batch.py`), and exact-rational continuous (`oracle/continuous.py`) oracles.
- **Key Measured Results (`evidence/heldout/heldout_v1` + `N07`):**
  - Across `5,760` held-out trials (`8` seeds × 2 resolutions × 3 candidate counts × 4 shift radii × 2 filter radii × 3 missing-candidate rates), nominal `latest`-frame picking produced **`81` (`1.41%`) wrong accepts** (`67 / 1,152 = 5.82%` in occluded `interior` regions), whereas Exact Candidate Consensus + completeness gating achieved **`0 / 5,760` (`0.00%`)** wrong accepts (`meanDeltaWrongReduction = 0.014063`, 95% bootstrap CI `[0.00955, 0.01875]`, one-sided paired Wilcoxon `p = 0.003906`) while retaining `89.89%` (`2,071 / 2,304`) of valid accepts.
  - Under controlled `128×96` witness maintenance (`evidence/repair/manifest.json`), incremental subtree repair reduced recomputed nodes `13.2×` at `dirtyFraction = 0.0127` (`56` vs `737` nodes, `0` mismatches vs full rebuild), while **negative regime measurement** showed uncached exact-per-click (`0.128`–`0.762 ms` per 40 queries) strictly dominates tree construction when sparse point clicks occur per epoch.

## 2. Planned Sections
1. **Introduction & Failure Taxonomy:** `NO_TRACKING`, `CANDIDATE_CONFLICT`, `UNKNOWN_PRESENTATION`, `STALE_EPOCH`, `EVENT_GAP`, A-B-A transient occlusion.
2. **Formal Model (`docs/proof.md`):** Outward-rounded inverse footprint `F_p(Q)`, associative conflict-preserving lattice (`geometry/identity.ts`), adaptive quadtree fallback equivalence (`witness/tree.ts`), and restricted rational continuous interval certificates (`witness/interval.ts`).
3. **Architecture & Isolation (`AGENTS.md`, S04):** Pure core (`packages/core`), schema freeze (`1.0.0`), synchronous atomic commit (`commit/store.ts`), bounded worker cache (`witnessWorkerClient.ts`).
4. **Empirical Evaluation (`N01`–`N07`):**
   - `N01`: Oracle differential (`8/8` shared fixtures, `882`-case 1D exhaustive).
   - `N02`/`N07`: Held-out wrong-accept reduction & acceptance retention across spatial strata + shift/missing-candidate sweeps.
   - `N03`–`N04`: Adaptive coverage compression vs sparse-query negative crossover disclosure.
   - `N05`–`N06`: Adversarial concurrency/A-B-A interval checks & explicit live hardware boundary.
5. **Threats to Validity & Limitations:** Synthetic planar marker & orthographic box assumptions; real hardware webcam residual evaluation (`N06`) still open manual work.
