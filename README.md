# VeriSpan-AR

**Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality**

> **Institution:** VIT Vellore · School of Computer Science and Engineering (SCOPE) · CSI4005 — Augmented and Virtual Reality
> **Status:** Gate 2 / D10 Complete (`C01`–`C18`) — Studio marker anchoring, Research Lab deterministic playback, immutable snapshots, and 1D presentation simulator verified in automated browser/unit suites (`42/42` Vitest, `2/2` Playwright; manual physical webcam check documented). Independent Python oracle (`C19`), witness trees (`C23`–`C25`), atomic commit (`C27`), repair (`C41`), and benchmark notebooks (`C46`–`C56`) are **not yet implemented**.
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

## Planned Product & UI Vision

The planned frontend (`apps/web`, to be built across `C06`–`C57`) is structured as a minimal, accessible spatial-computing research studio (light theme primary with optional dark theme, teal `#087E83` accent, neutral surfaces, 8 px grid, non-color status indicators, keyboard navigation):

1. **AR Studio (`/studio`):** Live webcam feed (`getUserMedia`), marker registration status, calibration residual, registered 3D controls, witness overlay toggle, and explicit selection authorization states.
2. **Research Lab (`/lab`):** Controlled synthetic scenes (`assembly`, `shelving`) with configurable camera/object motion, simulated presentation delays/shifts, and policy comparisons (explicitly labeled `SIMULATED`).
3. **Replay Studio (`/replay`):** Deterministic frame-by-frame timeline replay of imported JSONL traces without camera access or network dependency.
4. **Benchmark Dashboard (`/benchmarks`):** Visualization of imported measured traces and manifests (no fabricated or placeholder results).
5. **Witness Inspector:** Inspection of object identity + generation, candidate presentation signatures, geometric witness bounds, dependency keys, and commit/deferral/rejection reason codes.
6. **Settings & Documentation (`/settings`, `/about`):** Camera selection, calibration controls, accessibility preferences, privacy boundaries, and system diagnostics.

*All UI views above are planned per `docs/MASTER_PLAN.md` and are not yet implemented.*

---

## Planned Architecture

```text
VeriSpan-AR/
├── apps/web/src/           # React + TypeScript + Vite + Three.js + Browser MediaDevices AR adapter
│   ├── ui/                 # AppShell, Studio, Lab, Replay, Benchmarks, Inspector, Settings
│   ├── ar/                 # Camera lifecycle, calibration, marker tracking, live candidate builder
│   ├── render/             # Three.js scenes and deterministic ID/depth buffer passes
│   ├── state/              # Session state and Web Worker orchestration
│   └── replay/             # JSONL trace validation and deterministic replay
├── packages/
│   ├── core/src/           # Pure TS mathematical engine (zero React/Three.js/DOM dependencies)
│   │   ├── geometry/       # Coordinates, finite checks, fractional footprints, source eligibility
│   │   ├── presentation/   # Immutable frame snapshots, picking, simulator, exact consensus
│   │   ├── witness/        # Pixel maps, tiles, adaptive trees, interval certificates, repair
│   │   └── commit/         # Synchronous atomic state owner, dedup ledger, worker fencing
│   └── schema/             # Versioned data contracts and runtime validators
├── oracle/                 # Independent Python discrete, rational-interval, and batch oracles
├── experiments/            # Reproducible CPU benchmark runner and manifest generator
├── notebooks/              # Seven CPU Jupyter notebooks (N01–N07)
├── fixtures/               # Small deterministic public_synthetic fixtures and ignored private data
├── configs/                # Smoke, pilot, and frozen held-out experiment configurations
├── schemas/                # JSON Schema definitions
├── scripts/                # Cross-platform environment and CI helpers
├── docs/                   # MASTER_PLAN.md, architecture docs, ADRs, proofs, gates, IP dossier
└── evidence/manifest/      # Checksummed experiment and gate manifests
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

### Setup & Working Commands (Gate 1: `C01`–`C06`)
Workspace lockfiles (`package-lock.json`), ESLint/CI workflow, `pyproject.toml`, `.venv`, Playwright E2E, and cross-platform checks (`scripts/check-env.*`, `scripts/verify-ci.mjs`) are operational. Remaining experiment runner (`C46`) scripts are scheduled in downstream tickets.

**Available now (verified on Windows `10.0.26300`):**
```bash
npm ci
npm run check:env
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run verify:ci
.\.venv\Scripts\python.exe -m pytest oracle
```

**Planned for C46 (not yet implemented):**
```bash
python -m experiments.run --config configs/smoke.json
```

---

## Governance & Documentation Index
- [`AGENTS.md`](AGENTS.md) — Persistent rules for coding agents and independent review.
- [`PLANS.md`](PLANS.md) — Foundation architecture plan, ticket register (`C01`–`C60`), gates, and unresolved issues.
- [`docs/MASTER_PLAN.md`](docs/MASTER_PLAN.md) — Complete authoritative 100-page specification, 42-day roadmap, 20 system specs, 60 tickets, and 40 experimental protocols.
