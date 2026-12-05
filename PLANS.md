# PLANS.md — VeriSpan-AR Foundation Plan & Ticket Register

> **Current Gate:** Gate 7 / Final Acceptance & Handover Complete (**`C01`–`C60` Verified**, manual physical webcam check & Private GitHub visibility switch pending owner)
> **Next Ticket:** Owner Manual Sign-Off (`camera-manual.md`, IP Cell review, switch `VeriSpan` repo to Private before push)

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
| D2 | **C04** | CI and quality tooling | **PASS** | `eslint.config.js`, `.github/workflows/ci.yml`, `scripts/verify-ci.mjs`; `--max-warnings=0` + failure probe passed |
| D3 | **C05** | Coordinate and timing primitives | **PASS** | `coordinates.ts`, `time.ts`, [docs/architecture/coordinates.md](docs/architecture/coordinates.md); 12/12 core tests + `fast-check` property suites passed |
| D3 | **C06** | App shell and design tokens | **PASS** | `AppShell.tsx`, `routes.ts`, `tokens.css`, `app.css`; Playwright `1440x900` & `390x844` screenshots + keyboard nav passed (`2/2`) |
| D4–D10 | **C07** | Procedural assembly scene | **PASS** | `assembly.ts`, `AssemblyCanvas.tsx`, `fixtures/scenes/assembly.json`; 3/3 tests + `/lab` Three.js screenshot |
| D4 | **C08** | Renderer identity and depth buffers | **PASS** | `idBuffer.ts`, `renderFrame.ts`; occlusion, background, depth-tie (`UNKNOWN`), and readback tests passed (`3/3`) |
| D5 | **C09** | Camera permission lifecycle | **PASS (Mocked CI)** | `camera.ts`, `CameraPanel.tsx`, [docs/checklists/camera-manual.md](docs/checklists/camera-manual.md); 2/2 mocked `MediaDevices` tests passed; manual physical camera check pending |
| D5 | **C10** | Marker tracking adapter spike | **PASS (Synthetic Smoke)** | `markerAdapter.ts`, [docs/adr/marker.md](docs/adr/marker.md) (`js-aruco2@2.0.0`, `ARUCO_MIP_36h12`); 4/4 detection, rotation, corner-order, and absent-marker tests passed; physical camera smoke pending |
| D6 | **C11** | Calibration and projection | **PASS** | `calibration.ts`, `projection.ts`; `approximate` vs `calibrated` intrinsics, projection matrix, radial undistortion, `< 1e-4 px` synthetic reprojection RMS (`3/3` tests) |
| D6 | **C12** | Webcam AR anchoring | **PASS (Synthetic + Browser E2E)** | `anchor.ts`, `StudioViewport.tsx`; poseEpoch reacquisition, loss hiding/blocking, and stale-select rejection (`anchor.test.ts` + Playwright `/studio` E2E; physical camera manual check pending) |
| D7 | **C13** | Immutable frame snapshots | **PASS** | `frameStore.ts` (`ImmutableFrameStore`, deep freeze, defensive buffer copy, TTL expiry, FNV-1a checksum; `2/2` tests) |
| D7 | **C14** | Current and historical picking | **PASS** | `picking.ts` (`pickFromFrameStore` latest vs historical, background/blocker/tie/resize/OOB handling; `2/2` tests) |
| D8 | **C15** | Studio interaction UI | **PASS (Synthetic + Browser E2E)** | `Studio.tsx`, `DecisionCard.tsx`, live `InspectorPanel` sync; Playwright verified |
| D8 | **C16** | Presentation simulator and realized oracle trace | **PASS** | `simulator.ts`, `fixtures/replay/aba-transient.json`; isolated `realizedTruth`, `882` exhaustive 1D cases (`0` consensus wrong; `2/2` tests) |
| D9 | **C17** | Lab playback and timeline | **PASS** | `Lab.tsx`, `Timeline.tsx`; deterministic `SIMULATED` playback, seed/shift/delay/policy controls, Playwright `Step 3 / 5` verified |
| D10 | **C18** | D10 demo acceptance and review | **PASS (Synthetic + Browser; Manual Webcam Pending)** | [docs/demo-d10.md](docs/demo-d10.md), [evidence/d10/manifest.json](evidence/d10/manifest.json) |
| D11 | **C19** | Python independent discrete oracle | **PASS** | `oracle/discrete.py`, `oracle/tests/{test_discrete,test_differential_c20}.py`; `pytest` passed (`3/3` discrete + differential) |
| D11 | **C20** | Exact consensus baseline (TS) | **PASS** | `packages/core/src/presentation/{exact,exact.test}.ts`; matches Python discrete oracle 100% |
| D12 | **C21** | Inverse footprints & outward rounding | **PASS** | `packages/core/src/geometry/{footprint,footprint.test}.ts`; outward rounding + nearest/bilinear support (`2/2`) |
| D12 | **C22** | Sound source-map join | **PASS** | `packages/core/src/geometry/{identity,identity.test}.ts`; associative/commutative conflict-preserving join (`2/2`) |
| D13 | **C23** | Exact consensus pixel map | **PASS** | `packages/core/src/witness/pixelMap.ts`; cached exact grid lookup matches `evaluateExactConsensusAtPixel` |
| D13 | **C24** | Tile witness summary | **PASS** | `packages/core/src/witness/tile.ts`; candidate timing window intersection + fail-closed OOB/edge ambiguity |
| D14 | **C25** | Adaptive witness quadtree + fallback | **PASS** | `packages/core/src/witness/{tree,witness.test}.ts`; full pixel-grid equivalence + budget/epoch/expiry checks (`4/4`) |
| D14 | **C26** | Witness soundness proof & counterexamples | **PASS** | [docs/proof.md](docs/proof.md), `fixtures/adversarial/c26_counterexamples.json`; O1/O2/O3 verified |
| D15 | **C27** | Single atomic commit owner | **PASS** | `packages/core/src/commit/store.ts`; terminal idempotence, epoch & signature guards |
| D15 | **C28** | Ordered event stream & worker fencing | **PASS** | `packages/core/src/commit/{events,workerProtocol}.ts`; `EVENT_GAP` + `GENERATION_MISMATCH` fencing |
| D16 | **C29** | Python continuous rational oracle | **PASS** | `oracle/continuous.py`, `oracle/tests/test_continuous.py`; `fractions.Fraction` A-B-A & gap checks (`2/2`) |
| D16 | **C30** | Restricted continuous tile certificate | **PASS** | `packages/core/src/witness/{interval,interval.test}.ts`; sub-tile certification vs whole-object baseline (`2/2`) |
| D17 | **C31** | Policy adapter & user confirmation | **PASS** | `packages/core/src/commit/{policies,commit.test}.ts`, `apps/web/src/ui/ConfirmDialog.tsx` (`4/4`) |
| D17 | **C32** | G1–G2 correctness gate | **PASS** | [docs/gates/g1-g2.md](docs/gates/g1-g2.md), [evidence/g1-g2/manifest.json](evidence/g1-g2/manifest.json); 57 Vitest + 7 Pytest (`exit 0`) |
| D18 | **C33** | Witness overlay & keyboard inspector | **PASS** | `WitnessOverlay.tsx`, `witnessHelpers.ts`, `Inspector.tsx`; pointer-through, arrow nav & resize invalidation (`1/1` + E2E) |
| D18 | **C34** | Replay JSONL IO & validation | **PASS** | `apps/web/src/replay/io.ts`, `Replay.tsx`; round-trip, malformed/oversized rejection, raw imagery excluded (`2/2` + E2E) |
| D19 | **C35** | Second scene: dense shelving | **PASS** | `fixtures/scenes/shelving.json`, `apps/web/src/render/shelving.ts`; 3x4 bins, occluders, disjoint held-out seeds (`2/2` + E2E) |
| D19 | **C36** | Live adapter candidate bounds | **PASS** | `apps/web/src/ar/candidateBuilder.ts`; `experimental_live` labeling, tracking loss/missing-bounds `DEFER`, controlled injection (`2/2`) |
| D20 | **C37** | Accessibility & responsive completion | **PASS** | [docs/accessibility.md](docs/accessibility.md), `app.css`, `app-shell.spec.ts`; reduced motion, forced colors, `720x450` 200% zoom + `390x844` mobile |
| D21 | **C38** | D21 integrated MVP gate | **PASS (Manual Webcam Pending)** | [docs/gates/mvp.md](docs/gates/mvp.md), [evidence/mvp/manifest.json](evidence/mvp/manifest.json); 64 Vitest + 2 E2E + 7 Pytest (`exit 0`) |
| D22 | **C39** | Dependency graph & signature registry | **PASS** | `packages/core/src/witness/dependencies.ts`; tracks all signature dims + `obj:EMPTY` (`repair.deps.test.ts`) |
| D22 | **C40** | Dirty influence bounds | **PASS** | `packages/core/src/witness/dirty.ts`; outward-rounded insert/delete/fractional/filter hulls + global fallback |
| D23 | **C41** | Incremental repair implementation | **PASS** | `packages/core/src/witness/repair.ts`; atomic cloned-subtree repair + cache-free mode, `0` mismatches vs full rebuild |
| D24 | **C42** | Lazy & vectorized baselines + `oracle/batch.py` | **PASS** | `packages/core/src/baselines/baselines.ts`, `oracle/batch.py`, `oracle/tests/test_batch.py`; full decision equality (`8/8` pytest) |
| D25 | **C43** | Repair strategy & amortization policy | **PASS** | `packages/core/src/witness/strategy.ts`, `configs/pilot/repair_policy.json`; crossover + `ce <= cw` safety (`strategy.test.ts`) |
| D26 | **C44** | Worker performance & memory budget | **PASS** | `packages/core/src/cacheBudget.ts`, `apps/web/src/workers/{witnessWorker,witnessWorkerClient}.ts`; LRU + `WorkerJobFence` (`workerClient.test.ts`) |
| D27 | **C45** | G3–G4 repair and cost gate | **PASS** | [docs/gates/g3-g4.md](docs/gates/g3-g4.md), [evidence/repair/manifest.json](evidence/repair/manifest.json); 128×96 sweep + explicit negative strata |
| D28 | **C46** | Experiment runner & manifest | **PASS** | `experiments/{run,manifest,workloads}.py`, `configs/{smoke,pilot/pilot}.json`, `test_runner.py` (`10/10` pytest + `c46_smoke_verified`, `c46_pilot_verified`) |
| D28 | **C47** | N01 notebook: oracle correctness | **PASS** | `notebooks/N01_oracle.ipynb`; fresh-kernel execution (`8/8` shared differential cases `0` discrepancies, A-B-A rejected) |
| D29 | **C48** | N02 notebook: ambiguity & coverage | **PASS** | `notebooks/N02_ambiguity.ipynb`, `evidence/notebooks/n02_ambiguity.png`; stratified Wilson CIs (`3,600` pilot rows) |
| D29 | **C49** | N03 notebook: witness correctness | **PASS** | `notebooks/N03_witness.ipynb`; coverage & batch parity summary without filtering failure cases |
| D30 | **C50** | N04 notebook: repair efficiency | **PASS** | `notebooks/N04_repair.ipynb`; separate JS/Node vs Python NumPy timings, negative sparse-query regime noted |
| D30 | **C51** | N05 notebook: adverse events | **PASS** | `notebooks/N05_adversarial.ipynb`; interval permission toggles & A-B-A counters verified, no physical safety claim |
| D31 | **C52** | N06 notebook: live AR telemetry | **PASS (Manual Capture Pending)** | `notebooks/N06_live_ar.ipynb`; explicitly rejects mocked telemetry, documents pending hardware checklist |
| D32 | **C53** | Freeze protocol & held-out seeds | **PASS** | `experiments/configs/heldout.json`, [docs/protocol.md](docs/protocol.md); disjoint seeds `701..708`, pre-run SHA-256 `4900ff1870...` |
| D33 | **C54** | Execute held-out benchmark | **PASS** | `evidence/heldout/heldout_v1/` (`5,760` attempts, `81` `latest` wrong vs `0` `exact` wrong, `0` skipped) |
| D34 | **C55** | N07 notebook: inference & figures | **PASS** | `notebooks/N07_statistics.ipynb`, `evidence/notebooks/n07_heldout_effects.png`; scene bootstrap CI `[0.009549, 0.01875]`, Wilcoxon `p = 0.003906` |
| D35 | **C56** | Research gate & reproducibility audit | **PASS** | [docs/gates/research.md](docs/gates/research.md), `evidence/audit/clean_repro_v1`; independent run `5,760/5,760` bit-identical logical rows |
| D36–D37 | **C57** | Release hardening & visual QA | **PASS (Manual Webcam Pending)** | [docs/release-test.md](docs/release-test.md); headless Chromium `1440x900`, `720x450`, `390x844` + worker/crash & replay hardening |
| D38 | **C58** | Confidential prior-art claim chart | **PASS (IP Review Pending)** | `docs/ip/{claim-chart,search-log}.md` (kept confidential under `docs/ip/`; external counsel search pending) |
| D39–D40 | **C59** | Course demo & research dossier | **PASS** | [docs/demo.md](docs/demo.md), [docs/paper-outline.md](docs/paper-outline.md), `docs/ip/disclosure.md` |
| D41–D42 | **C60** | Final acceptance & handover | **PASS (Conditional Scope)** | [RELEASE_NOTES.md](RELEASE_NOTES.md), [docs/handover.md](docs/handover.md), `evidence/final_manifest.json` |

---

## 3. Architecture Decisions Log
- **ADR-000 (C01, Implemented):** Isolated `c:\Users\aniru\Downloads\AR-VR` into its own local git repository (`git init -b main`, `origin` = `https://github.com/Harshita2011/VeriSpan.git`) detached from `C:\Users\aniru\.git`.
- **ADR-001 (C02, Implemented):** Pinned `typescript ~5.9.3` (`<6.1.0` for `typescript-eslint` peer compatibility in C04), `vite ^8.4.1`, `vitest ^5.1.2`, `react ^19.3.1`, `three ^0.187.0` on Node `v22.13.0` / npm `8.19.4`, and Python `3.13.1` `.venv` with `numpy`, `scipy`, `pandas`, `matplotlib`, `pytest`, `ipykernel`; root workspace scripts explicitly chain workspaces (`&&`) to avoid npm `8.19.4` `--workspaces` exit-code masking.

- **ADR-002 (C03, Implemented):** Froze schema version `1.0.0` (`packages/schema/src/`, `schemas/*.json`) with zero external runtime dependencies; enforced separation between witness states (`CERTIFIED`, `AMBIGUOUS`, `UNKNOWN`, `INVALIDATED`), commit outcomes (`ACCEPT`, `DEFER`, `REJECT`), and source identity categories (`SELECTABLE`, `BACKGROUND`, `BLOCKER`, `HOLE`, `MIXED`, `UNKNOWN`).
- **ADR-003 (C04, Implemented):** Enforced pure-core and dependency-free schema import boundaries via ESLint `no-restricted-imports`, banned `eval`/implied-eval, and gated CI on headless lint, typecheck, Vitest, Vite build, and `pytest oracle`.
- **ADR-004 (C05, Implemented):** Typed coordinate separation (`NormalizedPoint`, `CssPoint`, `PixelPoint`) with half-open `[0, width) x [0, height)` bounds, pixel centers `(col + 0.5, row + 0.5)`, right-handed `-Z` camera positive depth, and monotonic session-relative timing (`MonotonicMs`).
- **ADR-005 (C06, Implemented):** Implemented responsive `AppShell` (`minmax(64px, auto)` top bar row so mobile wrapping never overlaps workspace), light/dark theme tokens (`#087E83` teal, `#F5F8FB` surface), non-color status/legend patterns, and explicit `NO_PROXY` loopback bypass in Playwright config.
- **ADR-006 (C08, Implemented):** Enforced `antialias: false`, `samples: 0`, `NoBlending`, `NearestFilter`, opaque-only geometry, and `depthTieEpsilonMeters = 1e-9` fail-closed `UNKNOWN` semantics for deterministic ID/depth buffers.
- **ADR-007 (C10, Implemented):** Selected `js-aruco2@2.0.0` (MIT, ~424 KB pure JS, `ARUCO_MIP_36h12`) in [docs/adr/marker.md](docs/adr/marker.md); verified canonical clockwise `[TL, TR, BR, BL]` corner ordering and `poseClaimed: false` until `C11` calibration.
- **ADR-008 (C11–C12, Implemented):** Planar homography decomposition (`calibration.ts`, `projection.ts`) maps OpenCV plane to right-handed Three.js `-Z` camera frame; `approximate` intrinsics explicitly set `poseGuaranteeAllowed: false`; `MarkerAnchorController` increments `poseEpoch` on reacquisition and hides/blocks controls on loss.

---

## 4. Evidence Locations & Capabilities Status
- **Authoritative specification:** `VeriSpan-AR_Codex_Master_Plan.md` and `docs/MASTER_PLAN.md` (SHA-256 verified identical in C01).
- **Toolchain & CI (`C02`, `C04`):** `package.json`, `package-lock.json`, `pyproject.toml`, `eslint.config.js`, `.github/workflows/ci.yml`, `scripts/check-env.*`, `scripts/verify-ci.mjs`.
- **Shared schema (`C03`):** `packages/schema/src/{version,taxonomy,types,validation,index}.ts`, `packages/schema/src/schema.test.ts`, `schemas/*.json`.
- **Coordinates & timing (`C05`):** `packages/core/src/geometry/{coordinates,time,index}.ts`, `packages/core/src/geometry/*.test.ts`, `docs/architecture/coordinates.md`.
- **AppShell & responsive QA (`C06`):** `apps/web/src/ui/`, `apps/web/src/styles/`, `apps/web/e2e/app-shell.spec.ts`, `test-results/c06-desktop-1440x900.png`, `test-results/c06-mobile-390x844.png`.
- **Procedural assembly, ID/depth buffers & camera/marker adapters (`C07`–`C10`):** `fixtures/scenes/assembly.json`, `apps/web/src/render/`, `apps/web/src/ar/`, `docs/checklists/camera-manual.md`, `docs/adr/marker.md`, `test-results/c07-lab-assembly-1440x900.png`.
- **Capability matrix:**
  - Isolated repo, toolchain lockfiles & CI (`C01`–`C02`, `C04`): `Tested` (`npm ci`, `eslint --max-warnings=0`, `verify:ci`, `pytest oracle`)
  - Versioned shared schema & strict runtime validation (`C03`): `Tested` (8/8 unit/round-trip/rejection tests passing)
  - Coordinate & monotonic timing primitives (`C05`): `Tested` (12/12 unit + `fast-check` property tests passing)
  - Responsive accessible AppShell & design tokens (`C06`): `Tested browser` (Playwright `1440x900` & `390x844`, keyboard nav, zero overflow)
  - Procedural assembly scene & deterministic ID/depth buffer (`C07`–`C08`): `Tested synthetic` + `Tested browser` (`/lab` WebGL Three.js render)
  - Camera permission lifecycle (`C09`): `Tested synthetic` (mocked `MediaDevices`; manual physical webcam check documented in `docs/checklists/camera-manual.md`)
  - Planar marker detection adapter (`C10`): `Tested synthetic` (`ARUCO_MIP_36h12` generated RGBA smoke tests 4/4; real webcam marker check pending)
  - Calibration, projection & webcam AR anchoring (`C11`–`C12`): `Tested synthetic` + `Tested browser` (sub-pixel planar homography reprojection tests + Playwright `/studio` anchor/loss/reacquisition flow; physical webcam test pending)
  - Immutable snapshots, picking & isolated simulator (`C13`–`C16`): `Tested synthetic` (`42/42` Vitest tests including 882-case 1D exhaustive simulator suite)
  - Witness UI, Replay JSONL IO, Shelving Scene & Live Adapter (`C33`–`C38`): `Tested browser` ([docs/gates/mvp.md](docs/gates/mvp.md), Playwright `2/2`, Vitest web `23/23`; real physical webcam pending manual check)
  - Independent Python discrete & continuous oracles (`C19`, `C29`): `Tested` (`pytest oracle`: `7/7` including differential and exact `Fraction` A-B-A checks)
  - Exact consensus, footprints, sound join, adaptive witnesses & proofs (`C20`–`C26`, `C30`): `Tested synthetic` (`@verispan/core`: `33/33` tests across `12` test files)
  - Atomic commit owner, worker fencing, policy router & G1–G2 gate (`C27`–`C28`, `C31`–`C32`): `Tested` ([docs/gates/g1-g2.md](docs/gates/g1-g2.md), `commit.test.ts` `4/4`)
  - Dependency graph, dirty bounds, incremental repair, baselines, amortization strategy & fenced worker cache (`C39`–`C45`): `Tested synthetic` ([docs/gates/g3-g4.md](docs/gates/g3-g4.md), `@verispan/core` `16` test files / `39` tests, `oracle/batch.py` `8/8` pytest)
  - Reproducible experiment runner (`C46`), fresh-kernel notebooks `N01`–`N07` (`C47`–`C52`, `C55`), frozen held-out run (`C53`–`C54`, `5,760` rows, `0` exact wrong accepts), & reproducibility audit (`C56`): `Tested` (`pytest` `10/10`, [docs/gates/research.md](docs/gates/research.md))
  - Release hardening (`C57`), confidential IP dossiers (`C58`–`C59`), & final handover (`C60`): `Implemented` / `Tested` (physical webcam hardware test, assistive screen-reader audit, professional IP search, and Private GitHub toggle pending owner)

---

## 5. Verification & Target Command Registry

### Executed through Gate 1 (`C01`–`C06`)
- `npm run check:env` -> exit `0` (`PASS`)
- `npm run lint` (`eslint . --max-warnings=0`) -> exit `0`
- `npm run typecheck` -> exit `0` (`@verispan/schema`, `@verispan/core`, `@verispan/web`)
- `npm test` -> exit `0` (`@verispan/schema`: 8/8; `@verispan/core`: 12/12)
- `npm run build` -> exit `0` (`vite build`: 27 modules -> `apps/web/dist/`)
- `npm run test:e2e` -> exit `0` (Playwright: 2/2 passed at `1440x900` & `390x844`)
- `npm run verify:ci` -> exit `0` (`PASS`, `failurePathExitedNonZero: true`)
- `pwsh -File scripts/check-env.ps1` -> exit `0` (`check:env` + `.venv` `pytest oracle`: `1 passed`)

### Target Commands (Scheduled for `C46`)
- `python -m experiments.run --config configs/smoke.json` (`C46`)

---

## 6. Unresolved Issues & Blockers
1. **Remote `VeriSpan.git` is PUBLIC (Push Blocked):** Unauthenticated `git ls-remote https://github.com/Harshita2011/VeriSpan.git` (with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=NUL`, `GIT_TERMINAL_PROMPT=0`, `GCM_INTERACTIVE=never`) exited `0` (while a private/nonexistent control repo exited `128`). Per `AGENTS.md` §6, pushing confidential research plans/code to a public repository is blocked until the owner sets `https://github.com/Harshita2011/VeriSpan` to **Private** on GitHub.
2. **POSIX script check on Windows:** `scripts/check-env.sh` is provided for Linux/macOS/WSL parity but was not executed on Windows `pwsh`.
