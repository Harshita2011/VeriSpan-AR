# PLANS.md — VeriSpan-AR Foundation Plan & Ticket Register

> **Current Gate:** C03 — Shared schema and error taxonomy (**PASS** — schema `1.0.0` frozen)
> **Next Ticket:** C04 — CI and quality tooling (C05 — Coordinate and timing primitives, and C06 — App shell and design tokens are now unblocked)

---

## 1. Foundation-Stage Architecture & Execution Plan (C01)

### 1.1 Repository Boundaries & Git Isolation
- **Authoritative workspace directory:** `c:\Users\aniru\Downloads\AR-VR`
- **Resolved Git boundary (C01):** Initialized an isolated local repository (`git init -b main`) in `c:\Users\aniru\Downloads\AR-VR`, detaching it from the unrelated parent `C:\Users\aniru\.git` (`IncomeLens-Dashboard.git`). Configured `origin` = `https://github.com/Harshita2011/VeriSpan.git` (empty remote). Unauthenticated `git ls-remote` check succeeded (`exit 0`, vs control `exit 128`), indicating the remote is currently **PUBLIC**; push is **BLOCKED** under confidentiality policy until the owner sets the repository visibility to **Private** on GitHub. No commits or pushes have been made.
- **Minimum scaffold created (C01–C02):** `docs/` ([docs/MASTER_PLAN.md](docs/MASTER_PLAN.md)), root governance files ([AGENTS.md](AGENTS.md), [PLANS.md](PLANS.md), [README.md](README.md), [.gitignore](.gitignore)), toolchain files ([package.json](package.json), [package-lock.json](package-lock.json), [tsconfig.base.json](tsconfig.base.json), [pyproject.toml](pyproject.toml), [scripts/check-env.mjs](scripts/check-env.mjs), [scripts/check-env.ps1](scripts/check-env.ps1), [scripts/check-env.sh](scripts/check-env.sh)), and minimal C02 smoke workspaces (`apps/web/`, `packages/core/`, `packages/schema/`, `oracle/`). Remaining modules and target directories will be populated incrementally by `C03`–`C60`.

### 1.2 Application and Research Modules (Target Layout)
Per `docs/MASTER_PLAN.md` (S04, S05) and the target architecture:
- `apps/web/src/ar/` — Camera capture (`getUserMedia`), calibration, projection, planar marker tracking adapter, and live candidate-set builder (`C09`–`C12`, `C36`).
- `apps/web/src/render/` — Three.js scene management (`assembly`, `shelving`) and deterministic offscreen identity/depth buffer passes (`C07`, `C08`, `C35`).
- `apps/web/src/state/` & `apps/web/src/workers/` — UI session wiring, Web Worker offloading for witness/map computation fenced by immutable signatures (`C44`).
- `apps/web/src/replay/` — JSONL trace/manifest import/export and deterministic replay loader (`C34`).
- `apps/web/src/ui/` — Shared `AppShell`, design tokens, and the six product views (`/studio`, `/lab`, `/replay`, `/benchmarks`, `/settings`, `/about`) plus witness overlay/inspector (`C06`, `C15`, `C17`, `C33`, `C37`).
- `packages/schema/` & `schemas/` — Versioned TypeScript & JSON Schema definitions (`Frame`, `CandidateSet`, `InputRequest`, `Witness`, `CommitResult`, `TraceManifest`, error/reason vocabulary) (`C03`).
- `packages/core/src/geometry/` — Coordinate conventions, half-open rects, finite checks, fractional support footprints, outward rounding, eligibility/source-map semantics (`C05`, `C21`, `C22`).
- `packages/core/src/presentation/` — Immutable frame snapshot store, baseline picking, controlled presentation simulator, exact consensus evaluator (`C13`, `C14`, `C16`, `C20`).
- `packages/core/src/witness/` — Exact consensus pixel map, fixed tile witness, adaptive quadtree + exact fallback, optional restricted interval certificate, dependency graph, dirty bounds, incremental repair, cost strategy (`C23`–`C25`, `C30`, `C39`–`C43`).
- `packages/core/src/commit/` — Synchronous atomic request owner, dedup ledger, ordered event/worker fencing, policy router (`C27`, `C28`, `C31`).
- `oracle/` — Independent Python discrete (`C19`), continuous rational (`C29`), and batch (`C42`) reference oracles (`pytest`-verified).
- `experiments/`, `configs/`, `notebooks/` — Deterministic experiment runner (`C46`), smoke/pilot/heldout configs (`C53`), and 7 CPU-executable Jupyter notebooks `N01`–`N07` (`C47`–`C52`, `C55`).
- `fixtures/public_synthetic/` & `fixtures/private/` — Small committed deterministic fixtures vs git-ignored private/large fixtures.
- `docs/` & `evidence/manifest/` — Master plan, ADRs (`docs/adr/`), gate reviews (`docs/gates/`), proofs (`docs/proof.md`), confidential IP dossier (`docs/ip/`, `docs/patent/`), and hash-checked evidence manifests.

### 1.3 Frontend / Backend & Oracle Separation
- **Runtime model:** 100% local browser runtime (no backend server required beyond Vite dev/preview server on `localhost` for secure-context webcam access).
- **Dependency direction:** `apps/web` imports `packages/core` and `packages/schema`; `packages/core` imports `packages/schema` only and has zero dependencies on React, Three.js, DOM, or camera APIs.
- **Oracle independence:** `oracle/` (Python) shares only schema-validated JSON/JSONL fixtures with TypeScript—never source code, transforms, or caches. Realized simulator truth is withheld from the decision engine until post-run evaluation.
- **Time & coordinate separation:** Browser monotonic session-relative timestamps (`monotonicSubmitMs`), pixel-center coordinates `(x+0.5, y+0.5)`, right-handed meter-scale world coordinates, and CSS-to-buffer DPR scaling are explicitly typed; Python wall-clock timings and browser timings are never mixed.

### 1.4 Dependency Management Strategy
- **Detected & verified host baseline (C02):** Windows (`Windows_NT 10.0.26300`, `win32 x64`), Node.js `v22.13.0`, npm `8.19.4`, Python `3.13.1`, Git `2.47.1.windows.1`.
- **JS/TS toolchain (Implemented & Tested in C02):** Root `package.json` + `package-lock.json` with npm workspaces (`apps/web`, `packages/core`, `packages/schema`). Tested versions: `typescript ~5.9.3` (chosen `<6.1.0` for `typescript-eslint` compatibility in C04), `vitest ^5.1.2` (`5.1.2`), `vite ^8.4.1` (`8.4.1`), `@vitejs/plugin-react ^6.3.1`, `react ^19.3.1`, `react-dom ^19.3.1`, `three ^0.187.0`. Note: `npm 8.19.4`'s `--workspaces` flag does not reliably propagate failing sub-script exit codes, so root scripts chain workspaces explicitly with `&&`. OpenCV/ArUco marker selection remains deferred to `C10`, and Playwright/ESLint to `C04`/`C06`.
- **Python toolchain (Implemented & Tested in C02):** Local `.venv` managed via `pyproject.toml`. Installed and smoke-tested versions in `.venv`: `numpy 2.5.5`, `scipy 1.18.1`, `pandas 2.3.3`, `matplotlib 3.11.2`, `pytest 9.2.0`, `ipykernel 7.4.0`.
- **Locking policy:** Verified clean `npm ci` reproducibility from `package-lock.json`. Versions remain frozen during benchmark runs (`C53`–`C56`).

### 1.5 Testing Strategy
- **Unit & property tests (`Vitest`):** Coordinate/time invariants (`C05`), schema rejection (`C03`), footprint outward rounding (`C21`), witness equivalence (`C23`–`C25`), repair-vs-rebuild equivalence (`C41`), atomic commit idempotence and worker fencing (`C27`–`C28`).
- **Independent oracle & differential tests (`Pytest`):** Tiny exhaustive grids, rational boundary fixtures (`fractions.Fraction`), differential comparison of TS core vs Python oracle (`C19`, `C20`, `C29`).
- **End-to-end & visual QA (`Playwright`):** Headless deterministic replay verification, keyboard navigation, 200% zoom, and layout screenshots at `1440x900` and `390x844` (`C06`, `C37`, `C57`). No real webcam claims from Playwright mocks.
- **Physical webcam smoke (`Manual`):** Executed on local laptop hardware (`localhost` secure context) with printed/screen planar marker board, recording calibration residual and tracking loss behavior (`C09`–`C12`, `C18`, `C38`, `C52`).

### 1.6 Development Conventions
- **Branching:** Once an isolated local git repo exists, use `work/Cxx-short-name` feature branches; owner reviews and approves merges.
- **Architecture Decision Records:** Stored in `docs/adr/` whenever numerical bounds, coordinate frames, marker detectors, or toolchain pins are decided.
- **Handoffs & Evidence:** Record session handoffs under `docs/handoffs/` and SHA-256 manifests under `evidence/manifest/`.
- **Error/Reason Vocabulary (S14 / Appendix D):** `NO_TRACKING`, `UNKNOWN_PRESENTATION`, `INVALID_COORDINATE`, `CANDIDATE_CONFLICT`, `UNSUPPORTED_GEOMETRY`, `EXPIRED`, `STALE_EPOCH`, `GENERATION_MISMATCH`, `PERMISSION_DENIED`, `EVENT_GAP`, `DEADLINE`, `DUPLICATE`, `INTERNAL_ERROR`.

### 1.7 Security, Privacy, and IP Boundaries
- **Privacy:** Explicit camera permission prompt; no auto-start camera; media tracks stopped on user stop, route change, or shutdown; no raw video saved or logged by default; no remote telemetry or upload endpoints.
- **Input safety:** Strict JSON/JSONL schema validation, bounded trace/map dimensions, sanitized imported strings, zero `eval` or dynamic code execution.
- **Confidentiality:** Private repository only. Patent claim charts, prior-art logs, and invention disclosures (`docs/ip/`, `docs/patent/`) remain strictly separate from public documentation and require owner + VIT IP office authorization before any external disclosure.

### 1.8 Future Integration Dependencies
- **Gate 1 (Days 1–3, C01–C06):** Isolated repo + toolchain lockfiles (`C02`) -> frozen schemas (`C03`) & CI (`C04`) -> coordinates (`C05`) & UI shell (`C06`).
- **Gate 2 (Days 4–10, C07–C18):** Procedural scene & ID buffer (`C07`–`C08`) + webcam & marker tracking (`C09`–`C12`) + snapshots/picking/simulator (`C13`–`C17`) -> **D10 Demo (`C18`)**.
- **Gate 3 (Days 11–17, C19–C32):** Python oracle & TS exact baseline (`C19`–`C20`) -> footprints, witnesses, proofs (`C21`–`C26`) -> atomic commit, fencing, optional interval policy (`C27`–`C31`) -> **G1–G2 Correctness Gate (`C32`)**.
- **Gate 4 (Days 18–21, C33–C38):** Witness UI, replay IO, shelving scene, live candidate bounds, accessibility (`C33`–`C37`) -> **D21 MVP Gate (`C38`)**.
- **Gate 5 (Days 22–27, C39–C45):** Dependency graph, dirty bounds, repair, baselines, strategy, workers (`C39`–`C44`) -> **G3–G4 Repair/Cost Gate (`C45`)**.
- **Gate 6 (Days 28–35, C46–C56):** Experiment runner & notebooks `N01`–`N06` (`C46`–`C52`) -> frozen protocol (`C53`) -> held-out run (`C54`) -> `N07` inference (`C55`) -> **Research Gate (`C56`)**.
- **Gate 7 (Days 36–42, C57–C60):** Release QA (`C57`), confidential prior-art chart (`C58`), dossier (`C59`), **Final Acceptance (`C60`)**.

---

## 2. Implementation Ticket Register

| Gate / Days | Tickets | Summary | Status | Blocking / Gate Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| D1 | **C01** | Repository discovery and private bootstrap | **PARTIAL / PUSH BLOCKED** | Isolated local `.git` initialized on `main`; `origin` (`VeriSpan.git`) tested **PUBLIC** via anonymous `git ls-remote` (`exit 0`) — owner must switch repo to **Private** before pushing |
| D1 | **C02** | Toolchain and lockfiles | **PASS** | `npm ci`, `check:env`, `typecheck`, `vitest`, `vite build`, `pytest oracle` all passed (`exit 0`) |
| D2 | **C03** | Shared schema and error taxonomy | **PASS** | Schema `1.0.0` frozen (`packages/schema/src/`, `schemas/*.json`); 8/8 schema tests passed |
| D2 | **C04** | CI and quality tooling | Pending (Next) | C02 satisfied |
| D3 | C05 | Coordinate and timing primitives | Pending | C03 satisfied |
| D3 | C06 | App shell and design tokens | Pending | C02, C03 satisfied |
| D3 | C05 | Coordinate and timing primitives | Pending | C03 |
| D3 | C06 | App shell and design tokens | Pending | C02, C03 |
| D4–D10 | C07–C18 | Procedural scene, ID buffer, webcam AR, snapshots, simulator, lab replay, D10 demo | Pending | C05, C06 (sequentially gated per master plan) |
| D11–D17 | C19–C32 | Python oracle, exact consensus, footprints, witnesses, proof, atomic commit, G1–G2 gate | Pending | C18 / C03–C31 |
| D18–D21 | C33–C38 | Witness UI, replay IO, shelving scene, live adapter bounds, accessibility, D21 MVP gate | Pending | C32 |
| D22–D27 | C39–C45 | Dependency graph, dirty bounds, incremental repair, baselines, strategy, workers, G3–G4 gate | Pending | C38 |
| D28–D35 | C46–C56 | Experiment runner, N01–N07 notebooks, frozen protocol, held-out run, Research gate | Pending | C45 |
| D36–D42 | C57–C60 | Release QA, confidential claim chart, dossier, final handover | Pending | C56 |

---

## 3. Architecture Decisions Log
- **ADR-000 (C01, Implemented):** Isolated `c:\Users\aniru\Downloads\AR-VR` into its own local git repository (`git init -b main`, `origin` = `https://github.com/Harshita2011/VeriSpan.git`) detached from `C:\Users\aniru\.git`.
- **ADR-001 (C02, Implemented):** Pinned `typescript ~5.9.3` (`<6.1.0` for `typescript-eslint` peer compatibility in C04), `vite ^8.4.1`, `vitest ^5.1.2`, `react ^19.3.1`, `three ^0.187.0` on Node `v22.13.0` / npm `8.19.4`, and Python `3.13.1` `.venv` with `numpy`, `scipy`, `pandas`, `matplotlib`, `pytest`, `ipykernel`; root workspace scripts explicitly chain workspaces (`&&`) to avoid npm `8.19.4` `--workspaces` exit-code masking.

- **ADR-002 (C03, Implemented):** Froze schema version `1.0.0` (`packages/schema/src/`, `schemas/*.json`) with zero external runtime dependencies; enforced separation between witness states (`CERTIFIED`, `AMBIGUOUS`, `UNKNOWN`, `INVALIDATED`), commit outcomes (`ACCEPT`, `DEFER`, `REJECT`), and source identity categories (`SELECTABLE`, `BACKGROUND`, `BLOCKER`, `HOLE`, `MIXED`, `UNKNOWN`).

---

## 4. Evidence Locations & Capabilities Status
- **Authoritative specification:** `VeriSpan-AR_Codex_Master_Plan.md` and `docs/MASTER_PLAN.md` (SHA-256 verified identical in C01).
- **Toolchain & workspace smoke (C02):** `package.json`, `package-lock.json`, `pyproject.toml`, `scripts/check-env.*`, `packages/core/src/index.test.ts`, `oracle/tests/test_smoke.py`.
- **Shared schema & error taxonomy (C03):** `packages/schema/src/{version,taxonomy,types,validation,index}.ts`, `packages/schema/src/schema.test.ts`, `schemas/*.json`.
- **Capability matrix:**
  - Isolated repo, toolchain lockfiles & smoke builds (`C01`–`C02`): `Tested` (local smoke build + `vitest` + `pytest` + `npm ci`)
  - Versioned shared schema & strict runtime validation (`C03`): `Tested` (8/8 unit/round-trip/rejection tests passing)
  - Camera marker registration & live AR studio: `Proposed`
  - Immutable snapshots & candidate presentation bounds: `Proposed`
  - Exact consensus, geometric witnesses & incremental repair: `Proposed`
  - Independent Python oracle & differential suite: `Proposed`
  - Atomic commit owner & worker fencing: `Proposed`
  - Reproducible experiment runner & notebooks `N01`–`N07`: `Proposed`

---

## 5. Verification & Target Command Registry

### Executed in C01 & C02
- `git init -b main; git remote add origin https://github.com/Harshita2011/VeriSpan.git` -> exit `0` (detached from `C:\Users\aniru\.git`).
- `Get-FileHash VeriSpan-AR_Codex_Master_Plan.md, docs\MASTER_PLAN.md -Algorithm SHA256` -> exit `0` (`EF47592D99AC188FC53392F95D06ECA97031C78F64E4C93109569DA487A27EC8`).
- `npm ci --no-audit --no-fund` -> exit `0` (57 packages installed cleanly from `package-lock.json`).
- `npm run check:env` -> exit `0` (`PASS`, OS `Windows_NT 10.0.26300 (win32 x64)`, Node `v22.13.0`, npm `8.19.4`, Python `3.13.1` `.venv`).
- `npm run typecheck` -> exit `0` (`@verispan/schema`, `@verispan/core`, `@verispan/web`).
- `npm test` -> exit `0` (`vitest run`: `1 passed (1)` in `@verispan/core`).
- `npm run build` -> exit `0` (`vite build`: 16 modules, `apps/web/dist/` generated).
- `pwsh -File scripts/check-env.ps1` -> exit `0` (`check:env` + `.venv\Scripts\python.exe -m pytest oracle`: `1 passed in 2.01s`).

### Target Commands (Remaining Tickets — C04 / C06 / C46)
- `npm run lint` (`C04`)
- `npm run test:e2e` (`C06` / Playwright)
- `python -m experiments.run --config configs/smoke.json` (`C46`)

---

## 6. Unresolved Issues & Blockers
1. **Remote `VeriSpan.git` is PUBLIC (Push Blocked):** Unauthenticated `git ls-remote https://github.com/Harshita2011/VeriSpan.git` (with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=NUL`, `GIT_TERMINAL_PROMPT=0`, `GCM_INTERACTIVE=never`) exited `0` (while a private/nonexistent control repo exited `128`). Per `AGENTS.md` §6, pushing confidential research plans/code to a public repository is blocked until the owner sets `https://github.com/Harshita2011/VeriSpan` to **Private** on GitHub.
2. **POSIX script check on Windows:** `scripts/check-env.sh` is provided for Linux/macOS/WSL parity but was not executed on Windows `pwsh`.
