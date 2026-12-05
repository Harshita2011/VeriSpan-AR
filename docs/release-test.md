# Release Hardening & Visual QA Report (`C57`)

- **Scope:** Web application (`apps/web`), pure core (`@verispan/core`), shared schemas (`@verispan/schema`), offline Python oracle & experiment runner (`oracle/`, `experiments/`).
- **Date:** `2026-12-05`
- **Status:** **`PASS (Automated CI / Headless Browser E2E); Manual Physical Webcam & Assistive Device Walkthrough Pending`**

---

## 1. Defect Fixes & Hardening History Verified
- **Witness Window Intersection (`tile.ts`):** Derived default witness validity windows by intersecting candidate `timingWindowMs` intervals and failing closed (`EXPIRED`) on disjoint windows.
- **Boundary Tile Handling (`tile.ts`):** OOB/viewport-edge straddling tiles mark `AMBIGUOUS` rather than `UNKNOWN` so quadtree subdivision + exact fallback resolves valid interior pixels (`100%` exact equivalence).
- **Replay Accessibility (`Replay.tsx`):** Eliminated duplicate button labels between toolbar and empty state (`Load Built-In A-B-A Trace` vs `Load Sample A-B-A Trace`); strict JSONL/manifest validation rejects malformed JSON, unknown event types, raw imagery (`rawImageryIncluded: true`), and >2 MiB files.
- **Worker Crash / Stale Recovery (`witnessWorkerClient.ts`):** Bounded queue depth + LRU byte budget (`BoundedCacheBudget`) and `WorkerJobFence` drop stale responses and reset cleanly on simulated context loss (`handleContextLost`).

---

## 3. Verified QA Matrix
- **Responsive Visual Layout (`Playwright`):**
  - Desktop `1440×900`: zero horizontal overflow, `/studio`, `/lab` (`WitnessOverlay` + `Inspector` + `Assembly` & `Dense Shelving`), `/replay`, `/benchmarks`, `/settings` -> [c06-desktop-1440x900.png](../test-results/c06-desktop-1440x900.png), [c33-lab-witness-1440x900.png](../test-results/c33-lab-witness-1440x900.png), [c35-shelving-1440x900.png](../test-results/c35-shelving-1440x900.png).
  - 200% Zoom Equivalent (`720×450`): zero overflow -> [c37-zoom200-720x450.png](../test-results/c37-zoom200-720x450.png).
  - Narrow Mobile (`390×844` dark theme): drawer nav/inspector, zero overflow -> [c06-mobile-390x844.png](../test-results/c06-mobile-390x844.png).
- **Explicit Untested / Manual Configurations:**
  1. Physical USB/integrated laptop webcam hardware capture + physical printed `ARUCO_MIP_36h12` marker detection ([camera-manual.md](checklists/camera-manual.md)).
  2. Standalone screen-reader narration verification on Windows Narrator / NVDA.
  3. Non-Chromium browsers (Firefox/Safari) — automated E2E runs Chromium headless only on Windows `win32`.
