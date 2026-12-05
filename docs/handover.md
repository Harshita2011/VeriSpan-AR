# VeriSpan-AR Project Handover & Operations Guide (`C60`)

## 1. Quick Start Commands (Local Offline Machine)
- **Verify toolchain environment:** `npm run check:env` & `pwsh -File scripts/check-env.ps1`
- **Lint & typecheck:** `npm run lint && npm run typecheck`
- **Run all JS/TS tests (71 tests across 28 files):** `npm test`
- **Run Python oracle & runner tests (10 tests):** `.\.venv\Scripts\python.exe -m pytest -v`
- **Build web app & run Playwright E2E:** `npm run build && npm run test:e2e`
- **Re-run deterministic CPU smoke experiment:** `.\.venv\Scripts\python.exe -m experiments.run --config configs/smoke.json`
- **Re-execute all 7 notebooks on fresh IPython kernels:**
  ```pwsh
  .\.venv\Scripts\python.exe -m experiments.build_n01_n06
  .\.venv\Scripts\python.exe -m experiments.build_n07
  ```

---

## 2. Dependency & License Audit Summary (Zero Paid / Proprietary Stack)
- **JavaScript / TypeScript (`package.json`, `package-lock.json`):**
  - Runtime: `react`, `react-dom`, `three`, `js-aruco2@2.0.0` (MIT).
  - Tooling/Tests: `typescript`, `vite`, `vitest`, `@playwright/test`, `eslint`, `fast-check` (MIT / Apache-2.0 FOSS tooling).
- **Python (`.venv`, `pyproject.toml`):**
  - `numpy`, `scipy`, `pandas`, `matplotlib`, `pytest`, `ipykernel` (BSD-3-Clause / PSF / MIT FOSS packages).
- **Hardware & Runtime Verification:** Zero cloud APIs, zero remote endpoints, zero ML model training, zero headsets/LiDAR/depth sensors, zero paid datasets.

---

## 3. Security, Privacy & Open Action Items for Owner
1. **Make GitHub Repo Private Before Pushing:** `https://github.com/Harshita2011/VeriSpan.git` currently tested readable without credentials (`exit 0`). Switch visibility to **Private** in GitHub Settings before committing/pushing `C10`–`C60` (especially `docs/ip/` confidential drafts!).
2. **Physical Webcam Smoke Test:** Complete [`docs/checklists/camera-manual.md`](checklists/camera-manual.md) on a real laptop webcam with printed `ARUCO_MIP_36h12` ID `7`, export genuine JSONL telemetry into `evidence/live_ar/`, and re-run `notebooks/N06_live_ar.ipynb`.
3. **Institutional IP Cell Review:** Review internal drafts in `docs/ip/{claim-chart,search-log,disclosure}.md` prior to any external publication or presentation.
4. **Conditional Scope Sign-Off:** Review Gate docs ([g1-g2.md](gates/g1-g2.md), [mvp.md](gates/mvp.md), [g3-g4.md](gates/g3-g4.md), [research.md](gates/research.md)) confirming explicit separation between synthetic/CPU findings, sparse-query negative cost findings, and pending real webcam telemetry.
