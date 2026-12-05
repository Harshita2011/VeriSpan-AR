# VeriSpan-AR v1.0.0-rc1 Release Notes (`C60`)

**VeriSpan-AR** (*Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality*) completes its Gate 1–7 engineering, verification, and reproducible CPU experiment pipeline (`C01`–`C60`).

---

## Highlights & Delivered Capabilities
- **Pure Computational Core (`packages/core`, `@verispan/schema` v`1.0.0`):**
  - Strictly decoupled from React, Three.js, DOM, and browser `MediaDevices`.
  - Exact discrete presentation consensus (`exact.ts`), outward-rounded inverse source footprints (`footprint.ts`), associative conflict-preserving identity lattice (`identity.ts`), adaptive quadtree witnesses + exact fallback (`tree.ts`), restricted continuous interval certificates (`interval.ts`), incremental subtree repair (`repair.ts`, `dirty.ts`, `dependencies.ts`), and synchronous atomic commit owner + worker fencing (`store.ts`, `events.ts`, `workerProtocol.ts`, `policies.ts`, `cacheBudget.ts`).
- **Local Web Application (`apps/web`):**
  - **AR Studio (`/studio`):** Explicit permission-gated webcam lifecycle (`camera.ts`), `js-aruco2@2.0.0` (`ARUCO_MIP_36h12`) planar marker detection (`markerAdapter.ts`), planar homography calibration/projection (`calibration.ts`, `projection.ts`), pose-epoch anchoring (`anchor.ts`), and `experimental_live` candidate bounds (`candidateBuilder.ts`).
  - **Research Lab (`/lab`):** Three.js procedural `Assembly` and `Dense Shelving` (`shelving.ts`) scenes, deterministic timeline, interactive SVG-patterned `WitnessOverlay`, arrow-key `Inspector`, and strict post-evaluation oracle separation.
  - **Replay Studio (`/replay`):** Schema-validated offline `.jsonl` import/export rejecting malformed JSON, unknown events, raw imagery (`rawImageryIncluded: false`), and oversized payloads (>2 MiB).
  - **Worker Cache (`apps/web/src/workers/`):** `FencedWitnessWorkerClient` with bounded LRU memory cap and context-loss reset.
- **Independent Python Oracles & Reproducible Research (`oracle/`, `experiments/`, `notebooks/`):**
  - Independent `oracle/discrete.py`, `oracle/continuous.py` (`fractions.Fraction`), and `oracle/batch.py` (NumPy).
  - Reproducible CLI runner (`experiments/run.py`) + frozen held-out protocol (`docs/protocol.md`, `5,760` held-out attempts) + 7 fresh-kernel CPU notebooks (`N01`–`N07`).

---

## Explicit Scope & Limitations (Mandatory Conditional Disclosure)
1. **Modeled Uncertainty Boundaries:** Guarantees hold within explicitly declared `controlled_discrete` candidate sets and piecewise-linear orthographic box geometry. Unmodeled physical occluders, unconstrained camera motion, or lost tracking fail closed to `DEFER` / `UNKNOWN`.
2. **Negative Cost Stratum Disclosed:** For sparse per-epoch clicks (`1`–`40` queries at small `K`), uncached `ExactClickBaseline` (`0.128`–`0.762 ms` in Node `128×96`) is strictly faster than building/repairing full witness trees (`8.969`–`46.026 ms`). Cached witness trees amortize primarily when maintaining continuous full-viewport spatial overlays across small local edits.
3. **Hardware & Legal Pending Items:** Physical laptop webcam marker captures ([docs/checklists/camera-manual.md](docs/checklists/camera-manual.md)), assistive screen-reader audit, formal institutional IP search/authorization (`docs/ip/`), and switching the GitHub remote to **Private** before pushing remain required manual owner steps.
