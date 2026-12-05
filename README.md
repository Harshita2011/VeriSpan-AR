# VeriSpan-AR

**Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality**

> **Institution:** VIT Vellore · School of Computer Science and Engineering (SCOPE) · CSI4005 — Augmented and Virtual Reality
> **Status:** Gates 1–7 Complete (**`C01`–`C60`** Verified under Bounded Synthetic/CPU Scope — `71` Vitest tests, `10` Pytest tests, `2` Playwright E2E suites, `7` fresh-kernel notebooks `N01`–`N07`, and `5,760` held-out attempts; manual physical webcam capture & institutional IP review pending).
> **Confidentiality:** Private internal research and coursework repository. Do not publish enabling details, create a public repository, or submit manuscripts/patents without explicit owner and institutional IP authorization.

---

## Overview

VeriSpan-AR is a local-first, camera-based augmented reality software system and deterministic computational geometry laboratory designed to prevent incorrect virtual-object selections under bounded frame and spatial uncertainty.

Core research and engineering objectives:
1. Build a genuine local-first RGB webcam AR application using planar marker registration and virtual controls.
2. Prevent erroneous object selections when displayed frame association is uncertain or stale under bounded presentation candidates.
3. Compute reusable geometric interaction witnesses (pixel maps, fixed tiles, adaptive quadtrees, and optional restricted interval certificates).
4. Implement dependency-aware witness invalidation and incremental repair with exact-equivalent semantics.
5. Validate correctness via an independent Python oracle and single-owner atomic commit guards.
6. Produce reproducible CPU-executable empirical evidence while preserving negative results and explicit assumption boundaries.

---

## Implemented Product & UI (`C06`–`C38`)

The local web application (`apps/web`) provides an accessible light/dark spatial-computing interface (teal `#087E83` accent, 8 px grid, non-color status indicators and SVG patterns, keyboard navigation):

1. **AR Studio (`/studio`):** Permission-gated webcam lifecycle (`getUserMedia`), `js-aruco2` planar marker tracking (`ARUCO_MIP_36h12`), homography calibration residual, pose-epoch anchored controls, and `experimental_live` candidate bounds (`candidateBuilder.ts`).
2. **Research Lab (`/lab`):** Controlled synthetic scenes (`Assembly A-B-A` and `Dense Shelving 3×4`) with configurable delays/shifts, exact vs witness policies, interactive SVG-patterned `WitnessOverlay`, and isolated oracle truth verification (`SIMULATED`).
3. **Replay Studio (`/replay`):** Schema-validated offline JSONL trace and manifest import/export (`rawImageryIncluded: false` enforced by default, 2 MiB safety cap).
4. **Benchmarks (`/benchmarks`):** Preserves an honest empty state when no benchmark artifact is loaded (no placeholder or fabricated charts).
5. **Witness Inspector (`Inspector.tsx`):** Arrow-key navigation across quadtree leaves showing `witnessId`, bounds, object ID/generation, candidate signature, provenance, validity window, and dependency keys.
6. **Settings & Documentation (`/settings`, `/about`):** Theme switcher, schema/numerical-policy diagnostics (`1.0.0`, `v1_outward_exact`), privacy guarantees, and scope limits.

---

## Architecture (`C01`–`C60` Implemented)

```text
VeriSpan-AR/
├── apps/web/src/           # React + TypeScript + Vite + Three.js + Browser MediaDevices AR adapter
│   ├── ui/                 # AppShell, Studio, Lab, Replay, Benchmarks, WitnessOverlay, Inspector, Settings
│   ├── ar/                 # Camera lifecycle, calibration, projection, marker tracking, live candidate builder
│   ├── render/             # Assembly & Dense Shelving scenes and deterministic ID/depth buffer passes
│   ├── workers/            # Generation-fenced Web Worker pixel-map precomputation & LRU cache client
│   └── replay/             # JSONL trace validation and deterministic replay IO
├── packages/
│   ├── core/src/           # Pure TS mathematical engine (zero React/Three.js/DOM dependencies)
│   │   ├── baselines/      # Matched ExactClick, VectorizedGrid, and LazyPointMemo baselines
│   │   ├── geometry/       # Coordinates, finite checks, fractional footprints, sound source lattice
│   │   ├── presentation/   # Immutable frame snapshots, picking, simulator, exact consensus
│   │   ├── witness/        # Pixel maps, tiles, adaptive trees, interval certificates, repair & strategy
│   │   ├── commit/         # Synchronous atomic state owner, dedup ledger, worker job fencing
│   │   └── cacheBudget.ts  # Deterministic LRU byte/entry/queue bounds
│   └── schema/             # Frozen v1.0.0 data contracts and strict runtime validators
├── oracle/                 # Independent Python discrete, rational-interval, and NumPy batch oracles
├── experiments/            # Reproducible CPU benchmark runner, workload generator & notebook runners
├── notebooks/              # Seven fresh-kernel CPU Jupyter notebooks (N01–N07)
├── fixtures/               # Synthetic differential, A-B-A replay, and adversarial O1-O3 counterexamples
├── configs/                # Smoke, pilot, repair policy, and frozen held-out configurations
├── schemas/                # JSON Schema definitions
├── scripts/                # Cross-platform environment and CI helpers
├── docs/                   # MASTER_PLAN.md, architecture docs, ADRs, proofs, gates, release QA, confidential IP docs
└── evidence/               # Gate manifests, heldout runs, notebook plots/summaries, audit & final manifest
```

### Strict Separation Invariants
- `apps/web` depends on `packages/core` and `packages/schema`.
- `packages/core` has **no** React, Three.js, DOM, or camera dependencies.
- `oracle/` (Python) shares schema-compatible fixtures only—it never imports TypeScript code or reuses production witness/transform logic.

---

## Hardware Constraints & Scope Limitations

### Non-Negotiable Constraints
- Runs on an **ordinary laptop** using existing CPU resources, integrated graphics (where available), and an integrated or ordinary **RGB webcam**.
- Uses **free and open-source software** and **100% local computation and storage**.
- **Does NOT require** VR/AR headsets, LiDAR/depth cameras, specialized tracking hardware, dedicated GPUs, paid APIs, cloud services, ML training, or purchased datasets.

### Explicit Technical Limitations
- **Physical occluders are not modeled:** Live webcam AR demonstrates virtual-only selection relative to a registered planar marker board; real-world depth occlusion is outside current guarantees.
- **Conditional in-model guarantees:** Soundness holds only under explicitly declared candidate uncertainty models, finite bounds, and coordinate assumptions (`docs/MASTER_PLAN.md` §013–§015). Browser `requestAnimationFrame` timestamps are not assumed equal to photon-level screen presentation.
- **No physical safety or patentability claim:** Authorization outcomes represent software-defined state transitions, not human-intent inference, physical safety certification, or established patentability.

---

## Quickstart Prerequisites

### Observed Baseline Environment (C01)
| Tool | Detected Version | Role |
| :--- | :--- | :--- |
| Operating System | Windows (`10.0.26300.0`) | Host development & live webcam browser testing |
| Node.js | `v22.13.0` | TypeScript build, Vite dev server, Vitest, Playwright |
| npm | `8.19.4` | Workspace package management (compatibility checked in `C02`) |
| Python | `3.13.1` (`pip 26.2.1`) | Independent `oracle/`, `experiments/`, `notebooks/` |
| Git | `2.47.1.windows.1` | Local version control (dedicated local `.git` pending owner setup) |

### Setup & Verified Commands (`C01`–`C60`)

```bash
npm ci
npm run check:env
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run verify:ci
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m experiments.run --config configs/smoke.json
```

---

## Governance & Documentation Index
- [`AGENTS.md`](AGENTS.md) — Persistent rules for coding agents and independent review.
- [`PLANS.md`](PLANS.md) — Ticket register (`C01`–`C60`), gate reviews, and unresolved items.
- [`RELEASE_NOTES.md`](RELEASE_NOTES.md) & [`docs/handover.md`](docs/handover.md) — Final v1.0.0-rc1 summary and local operations guide.
- [`docs/MASTER_PLAN.md`](docs/MASTER_PLAN.md) — Complete authoritative specification (`S01`–`S20`, `C01`–`C60`, `E01`–`E40`).
