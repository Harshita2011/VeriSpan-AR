# VeriSpan-AR — Master development and research execution handbook

> Confidential research planning. Version 1.0 · 5 December 2026. This is a specification, not proof that the software, benchmarks or patent filing exist.

## 001 | VeriSpan-AR
*START HERE — Master development and research execution handbook*

### Research title
Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality

### Development baseline
42 working days | 60 Codex tickets | 7 CPU notebooks | 40 experiment families | 100-page field manual

### Build philosophy
Local-first camera AR plus deterministic replay. A real webcam demonstration is mandatory for the intended course prototype; no headset, special sensor, dedicated GPU or paid API is assumed.

### Operating model
GPT-6.2 Sol / Medium by default; High for correctness-critical tasks. One gated ticket at a time. No implementation or experiments were executed as part of this handbook.

### Confidentiality
VIT Vellore • SCOPE • CSI4005 Augmented and Virtual Reality. Internal research planning / 5 December 2026. Keep enabling details private until institutional IP review; patentability remains unestablished.

---

## 002 | Navigation: specifications
*START HERE — Read specifications before assigning the first ticket.*

### Part I — Core specification / pages 4–23
01  Mission and scope  /  p. 4
02  Model and agent operating policy  /  p. 5
03  Delivery schedule and workload  /  p. 6
04  Architecture and separation of concerns  /  p. 7
05  Repository and workspace contract  /  p. 8
06  Product experience and UI navigation  /  p. 9
07  Studio screen and camera experience  /  p. 10
08  Lab and replay screens  /  p. 11
09  Data and coordinate conventions  /  p. 12
10  Presentation candidate contract  /  p. 13
11  Geometric witness and numerical policy  /  p. 14
12  Interval policy versus ordinary selection  /  p. 15
13  Invalidation and repair  /  p. 16
14  Atomic state and request lifecycle  /  p. 17
15  Independent oracle and evidence integrity  /  p. 18
16  Benchmark and analysis policy  /  p. 19
17  Quality, performance and security  /  p. 20
18  Patent and publication boundaries  /  p. 21
19  Definition of done and evidence levels  /  p. 22
20  UI component and visual QA contract  /  p. 23

### Reading sequence
Start with scope, models, architecture and contracts. The ticket register begins on p. 24. Experiment protocols start on p. 84; operational appendices start on p. 94.

---

## 003 | Navigation: delivery gates
*START HERE — Tickets are ordered by dependencies, not by model availability.*

### Days 1–3 / C01–C06 / pp. 24–29
Foundation, schema, CI, coordinates and app shell.

### Days 4–10 / C07–C18 / pp. 30–41
AR engine, tracking, snapshot, baseline and replay demo.

### Days 11–17 / C19–C32 / pp. 42–55
Independent oracle, exact consensus, witnesses and commit.

### Days 18–21 / C33–C38 / pp. 56–61
Integrated UI, second scene, live adapter and MVP gate.

### Days 22–27 / C39–C45 / pp. 62–68
Dependency repair, cost baselines and strategy.

### Days 28–35 / C46–C56 / pp. 69–79
Seven notebooks, held-out protocol and research gate.

### Days 36–42 / C57–C60 / pp. 80–83
Release hardening, IP review dossier and handover.

### Part III / pp. 84–93
Ten experimental protocols covering E01–E40.

### Part IV / pp. 94–100
Codex prompt, daily handoff, release, schema, risk, IP dossier and source register.

---

## 004 | S01 · Mission and scope
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Build a local-first camera-based AR system that prevents incorrect virtual-object authorization when displayed frame association is uncertain. The final product is a real webcam AR demonstration plus a deterministic research laboratory, not a headset compositor or human-intent detector.

### Implementation requirements
MUST: registered marker-board AR; procedural scenes; immutable frame snapshots; exact bounded-candidate consensus; adaptive witnesses; selective repair; atomic commit; baseline runner; accessible UI; audit export. SHOULD: perspective projection for known geometry, browser replay, CPU benchmarks. OUT: real-world unknown occluder guarantees, arbitrary headset reprojection, SLAM, ML, GPU training, cloud APIs, public deployment.

### Acceptance / validation
A user can move the camera, inspect the rendered controls, select a virtual control, and observe accept/defer/reject with a trace. The result is only a software-defined authorization, not an inferred intention or safety certification.

### Boundaries and references
Source: uploaded 11-page refined proposal, pp. 1–4 and 9–11; 17-page expanded proposal, pp. 3–9. The webcam requirement is the later design decision.

---

## 005 | S02 · Model and agent operating policy
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Default GPT-6.2 Sol / Medium, standard speed. Use High reasoning for geometry, oracle independence, concurrency, repair and audit. Do not depend on Astra. Check model selector and allowance; if unavailable use available coding model at comparable effort.

### Implementation requirements
Give each Codex session one ticket or tightly related pair, relevant files and test expectations. Open a fresh session for independent review of critical logic; do not let the same agent-generated oracle become the only test. Work in isolated branches or worktrees; owner approves merges. Stop on contradictory requirements, missing evidence, or permission changes. Do not buy API credits or make external changes without approval.

### Acceptance / validation
Each task produces a diff, test log, known limitations and next ticket. Actual time/usage varies; use daily allowance and completed test gates rather than token estimates.

### Boundaries and references
Official model selection: https://developers.openai.com/api/docs/guides/model-selection ; Codex access: https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex ; workflow: https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex

---

## 006 | S03 · Delivery schedule and workload
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
42 working days, roughly 3–5 hours active per day (126–210 hours). Plan D1–3 foundations, D4–10 AR/UI demo, D11–17 verification, D18–21 integrated MVP, D22–27 repair, D28–35 experiments, D36–42 QA/dossier. Working days, not calendar days. Tasks may overlap only on disjoint files.

### Implementation requirements
One owner/agent lane can execute sequentially; parallelize UI assets and docs only after contracts freeze. D10 demo uses registered virtual geometry and ordinary selection, not yet the completed invention. D21 is a restricted MVP. D42 is a research release candidate, conditional on gates. If only 14 days available, stop at browser demo plus exact reference and clearly label missing witness/repair work.

### Acceptance / validation
No deadline may justify weakening the correctness contract or claiming hardware tests that did not occur. Reserve days 39–42 for fixes and evidence review.

### Boundaries and references
Risk: unknown CPU/browser camera performance; actual course approval; Codex usage restrictions; research failures can extend schedule.

---

## 007 | S04 · Architecture and separation of concerns
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Browser app: React + TypeScript + Vite, Three.js renderer; local AR adapter using browser getUserMedia and marker detector (evaluate OpenCV.js/ArUco; choose compatible maintained implementation after smoke test). Python independent oracle and offline benchmark. No external server needed for runtime; optional localhost dev server only.

### Implementation requirements
Flow: capture -> marker pose -> immutable frame bundle -> render + ID/depth buffer -> input candidate builder -> exact query or witness -> authoritative commit owner -> reason-coded UI and telemetry. A Web Worker may compute masks, never commit. Separate renderer, core geometry, event state, AR adapter, persistence and experiments. All coordinates and time bases are typed.

### Acceptance / validation
One-way dependency: app imports core; core has no React, Three.js or camera dependency; oracle imports neither TS core nor production geometry algorithms. Rendering and oracle share fixtures/schema, not implementation.

### Boundaries and references
Use versioned contracts; deterministic replay runs with no camera permission or internet after local dependencies installed.

### Architecture map
```text
Camera / simulated source -> Pose + frame snapshot -> Renderer + ID buffer
                                     |
                              Candidate builder
                                     |
                          Exact query / witness tree
                                     |
                         Authoritative commit owner
                                     |
                         UI decision + trace export
```

---

## 008 | S05 · Repository and workspace contract
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Use a private repo named VeriSpan-AR if new; inspect any existing repo first. Suggested structure: apps/web/src/{ui,ar,render,state,replay}; packages/core/src/{geometry,presentation,witness,commit}; packages/schema; oracle/; experiments/; notebooks/; fixtures/{public_synthetic,private}; docs/; .github/workflows/; evidence/manifest; AGENTS.md; PLANS.md.

### Implementation requirements
Use npm workspaces with a lockfile and Python venv, pinned compatible packages. Test actual installed versions before recording a lock. No absolute user paths, tokens, camera clips or bulky raw datasets in git. Ignore local outputs; commit manifests and small synthetic fixtures. Version schema and experiment configs. Create branches vs modifying unrelated existing files.

### Acceptance / validation
Root commands target: npm ci, npm run lint, npm run typecheck, npm test, npm run build, npm run test:e2e; python -m pytest oracle; python -m experiments.run --config configs/smoke.json. Implement scripts before relying on them.

### Boundaries and references
Windows/WSL compatibility: browser runs on host for actual camera, local HTTPS or localhost secure context; cloud CI runs deterministic fixtures, not real webcam checks.

---

## 009 | S06 · Product experience and UI navigation
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Design an instrument panel, not a decorative website. Routes: /studio (live AR), /lab (simulated scenes), /replay (event timeline), /benchmarks (imported measured traces), /settings (calibration and privacy), /about (scope and limits). Keep session and mode visible. Distinguish actual camera feed from replay.

### Implementation requirements
Desktop: 64 px top bar, 224 px side navigation, fluid viewport, 320 px inspector, bottom collapsible timeline. At <1100 px collapse inspector to drawer; at <768 px use stacked view and touch-friendly controls. Live view: tracked marker, two virtual controls, pose confidence badge, witness overlay toggle, selection state, clear reset. Never use color alone.

### Acceptance / validation
Keyboard navigation, focus ring, status announcement, minimum 44 px action targets, no flashing. Empty, loading, permission denied, lost marker, stale evidence and error states must be designed. No default auto camera activation.

### Boundaries and references
Design tokens: neutral ink #152538, teal #087E83, amber #B7791F, red #B54747, surface #F5F8FB; dark theme optional. 8 px spacing grid; system fonts; responsive canvas aspect ratio.

---

## 010 | S07 · Studio screen and camera experience
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Layout: top bar mode + frame number + local-only; left nav; main 16:9-ish AR viewport; inspector with tracked pose, event coordinate, candidate count, selected ID/generation and decision reason; bottom timeline. Controls: Start Camera, Stop, Calibrate, Reset, Snapshot, Witness Overlay, Confirm Fresh View.

### Implementation requirements
Begin with explicit permission request. Prefer rear camera if selected on mobile, do not assume available. Show calibration residual and marker validity, not invented confidence. Lose tracking -> freeze or hide anchors and disable commits; explain reason. Reacquisition starts new pose epoch. A marker board printed on ordinary paper or displayed on another screen is sufficient for initial registered AR; if no marker, run lab only.

### Acceptance / validation
Accept only from valid tracked/rendered state. Pointer and keyboard paths reference explicit snapshot semantics. Resize updates viewport version and resets witness cache. Camera tracks stop on explicit stop, route disposal, and app shutdown where supported.

### Boundaries and references
Physical occluders not modeled: virtual-only selection demonstration; do not imply real-world depth occlusion is solved. Keep live camera frames in memory by default.

### Studio wireframe (concept)
```text
+----------------------------------------------------------+
| VeriSpan | LIVE CAMERA | TRACKED | Frame 0031 | Settings |
+----------+----------------------------+------------------+
| Studio   |                            | Decision         |
| Lab      |     CAMERA / AR VIEW       | DEFER: conflict  |
| Replay   |       [ A ]  [ B ]          | ID / generation  |
| Results  |                            | Candidates: 3    |
| Settings | Start / Stop / Overlay     | Fresh confirm    |
+----------+----------------------------+------------------+
| Timeline: submit ------ input ------- commit   | Step    |
+----------------------------------------------------------+
```

---

## 011 | S08 · Lab and replay screens
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Lab: scene selector (assembly/shelving), seed, motion pattern, simulated delay/shift/filter controls, play/pause/step/reset, comparison policy and inspector. Replay: timeline showing frame submit, candidate changes, input, evidence generation, invalidation, commit. Render actual simulator presentation separately from candidate views; engine cannot read oracle truth.

### Implementation requirements
Inspector tabs: candidate frames, footprint, witness, dependencies, commit. Overlay states: certified (label + teal outline), ambiguous (amber hatch), unknown (gray hatch), invalidated (dotted). Show both candidate consensus and actual oracle label only after evaluation; avoid leaking actual label into decisions.

### Acceptance / validation
A replay file recreates the same logical outcome across reloads. Time slider and single-step control permit A-B-A transient blocker demo, ID reuse, stale worker and missing feedback. Show delay units and distinction between simulated and measured timings.

### Boundaries and references
Benchmark dashboard imports JSON/CSV, validates manifest, labels data exploratory or held-out, shows denominators and units. Never fabricate charts when no results are loaded.

### Replay wireframe (concept)
```text
+----------------------------------------------------------+
| SIMULATED | seed | scene | policy | import / export      |
+----------------------------+-----------------------------+
| Candidate view A / B / C   | Inspector                   |
| Realized view (oracle only)| footprint / witness / commit|
+----------------------------+-----------------------------+
| Play / Pause / Step | frame timeline | delay and shift    |
+----------------------------------------------------------+
```

---

## 012 | S09 · Data and coordinate conventions
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
All scene coordinates in meters; right-handed world and documented camera convention; image space pixel centers (x+0.5,y+0.5), origin top-left; normalized pointer coordinates derived from canvas CSS rect and mapped using actual buffer dimensions and device pixel ratio. Explicit clipping and half-open rectangles. Positive camera depth; deterministic tie policy is ambiguous.

### Implementation requirements
Frame record: schemaVersion, sessionId, frameId, sceneEpoch, taskEpoch, viewportEpoch, poseEpoch, monotonicSubmitMs, viewport{width,height,dpr}, projection, view, sourceIdentityMapRef, depthRef, geometryRef, complete flag. Object identity = stable id plus generation, not display label. Immutable refs have checksums or structural versions. Never assume rAF callback = observed screen presentation.

### Acceptance / validation
Validate all finite numbers, dimensions, coordinate units, IDs, epoch monotonicity and source references. Unbounded or invalid transforms produce UNKNOWN. Include round-trip tests corners, resize, negative values, fractional pixels and device pixel ratio 1/2.

### Boundaries and references
Use monotonic session-relative time for intervals; wall-clock only for human-readable manifest. Never mix Python wall clock and browser monotonic times for latency.

---

## 013 | S10 · Presentation candidate contract
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Candidate set P(e) contains all presentations allowed by the declared simulator/adapter uncertainty model. Each candidate has source frame(s), warp, filter support, clipping, viewport, timing window, layer order, completeness and provenance. Start finite discrete integer translations, then bounded fractional transforms with conservative support. For ordinary camera AR use app-defined submitted frames and controlled uncertainty, not inferred photon-level timestamps.

### Implementation requirements
Independent simulator stores the realized candidate only for offline oracle. For unknown or missing contributions mark incomplete; fail closed, not choose latest. Bounds must include every permitted contributor. Source map identity categories: selectable ID+generation, background, blocker, hole, mixed or unknown. Mixed identities do not receive majority vote.

### Acceptance / validation
Reference consensus at a point accepts only if every permitted source sample for every candidate is the same eligible identity; otherwise defer/reject. Test filter support and clipping. Candidate signature changes invalidate dependent witness entries.

### Boundaries and references
This is a conditional in-model guarantee. No actual headset or monitor presentation record is claimed. Browser display measurements need separate instrumentation.

---

## 014 | S11 · Geometric witness and numerical policy
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
For a tile Q and candidate p, compute conservative inverse footprint F_p(Q) including filtering, clipping and transform uncertainty. A witness is valid if every sample in every footprint is the same eligible object generation and the candidate set is complete. This is a sufficient condition, not a claim that all ambiguous regions are truly invalid.

### Implementation requirements
Start with exact discrete pixel consensus map; then fixed tiles and quadtree. Store tile extent, identity, evidence signature, dependency keys, covered time/window, expiry, numerical policy and status. Unknown leaves use independent exact point query when budget permits. Otherwise defer. A sound subregion inherits a sound parent only with identical signatures.

### Acceptance / validation
Rounding outward; no floating tolerance that silently accepts ties. Use rational fixtures in Python. For fractional transforms ensure conservative bounds enclose sampled support; any unsupported transform fails closed. Treat depth ties, clipping and holes as ambiguous.

### Boundaries and references
Proof obligations: candidate inclusion; enclosure; correct source identity; complete eligibility; atomic commit. Do not assert zero actual-world errors from finite tests.

---

## 015 | S12 · Interval policy versus ordinary selection
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Primary camera-AR policy resolves identity at input across candidate presentations and validates current generation and action permission at commit. Optional interval policy adds uninterrupted visibility and permission only when a task explicitly requires it. Ordinary click is not invalid merely because transient occlusion occurs between input and commit.

### Implementation requirements
For fixed orthographic camera, opaque axis-aligned boxes, bounded piecewise linear translation: split at motion/state breakpoints, intersect guaranteed target projections, bound blocker footprints, require disjointness or strict behind-depth relation with tolerance. Use an independent continuous point oracle based on exact interval inequalities.

### Acceptance / validation
Separate endpoint and continuous ground-truth labels in logs. Test A-B-A case, valid endpoints with mid-interval permission revocation, absence, ID reuse and depth ties. Do not promote interval checks to universal user requirements.

### Boundaries and references
Camera perspective, arbitrary rotations and unknown real occlusion are outside the restricted interval proof unless independently derived and tested.

---

## 016 | S13 · Invalidation and repair
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Index witness leaves by candidate source footprint, source region and version, object generation, task, time interval, global transform/filter/viewport epochs. Dirty update includes old and new footprints and possible insertion into empty regions. Use conservative forward influence to map changes back into display tiles.

### Implementation requirements
Local repair must reproduce full rebuild at equal semantics. Global viewport/pose/candidate-set/filter changes trigger full rebuild or proven complete repair. TTL expiry and missing events invalidate. Cache reuse requires complete signature match or proof of unchanged inputs. Switch to full rebuild only using pilot-tuned frozen cost policy.

### Acceptance / validation
Compare full map, incremental map, lazy point cache, exact per-input and vectorized batch consensus. Measure index maintenance, memory, total trace cost and decisions. Reject stale worker results and rerun or defer. Do not compare lookup time alone.

### Boundaries and references
P0 prior report: first repair p95 4.848 ms vs 3.038 ms rebuild; optimized restricted patch version 1.33–2.73x median paired speedup. Preserve negative findings; not a generic performance guarantee.

---

## 017 | S14 · Atomic state and request lifecycle
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
One synchronous state owner applies authorized actions. requestId unique per attempt, carries frame/candidate signature, coordinate, action, requested identity and generation if known, task/scene/viewport/pose epochs, policy and timestamp. Terminal results accepted/deferred/rejected; same ID returns same recorded terminal outcome, not a second effect.

### Implementation requirements
Commit checks current existence, generation, permissions, snapshot/epoch assumptions and candidate completeness. Reconfirmation creates new request ID linked to old. Worker messages are computations tagged by input signatures, never writes. On uncertain async prefix wait within deadline or defer.

### Acceptance / validation
Test duplicate accepted and rejected requests, reordered messages, deletion/recreation, permission revoke, late events, tab pause, expiry and resize. Exactly one mutation per accepted request and none on deferred/rejected. Cap dedup ledger per session with explicit safe reset semantics.

### Boundaries and references
Do not promise external side-effect exactly-once without transaction protocol. Core action affects local virtual state only.

---

## 018 | S15 · Independent oracle and evidence integrity
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Python oracle uses direct enumeration of realized source samples and direct geometric inequalities; no import of TS witness implementation, cache or production transforms. For restricted interval fixtures use fractions.Fraction and solve overlap/depth inequalities over segments. It can consume schema-compatible traces but must derive its own labels.

### Implementation requirements
Two labels: realized truth (actual simulated presentation) and exact candidate agreement. Exact candidate policy is an independent reference for optimized decisions. Preserve ambiguous but realized-valid attempts to quantify conservative coverage. Oracle actual presentation is withheld from engine until post-run evaluation.

### Acceptance / validation
Golden fixtures handwritten, exhaustive tiny grids and property-based generated cases. Differential compare core vs oracle, local repair vs rebuild. Record minimized counterexamples with original seed/config. Freeze fixture versions before confirmation.

### Boundaries and references
No shared algorithmic code between oracle and production, no using realized label to choose candidates, no altering held-out traces to repair reported metrics.

---

## 019 | S16 · Benchmark and analysis policy
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Metrics: wrong accepts/all attempts; wrong accepts/accepted; correct accepts/oracle eligible; candidate-agreement retention; unknown/ambiguity deferrals; p50/p95 decision, wait, update and frame time; total CPU/wall cost; peak memory; dirty fraction; candidate count. Undefined denominators remain null. Separate measured browser timing and simulated time.

### Implementation requirements
Pairs share identical scenes, attempts and logical timestamps; actual execution costs measured separately. Warmup then repeat timed traces with order randomized; disclose machine/browser, thermal/load, timers and sample size. Resample by scene sequence, not individual correlated attempts. Report bootstrap CIs and all failure strata. No selecting only favorable workloads.

### Acceptance / validation
P0 report numbers: 20,000 synthetic attempts, 12,609 eligible, nominal 2,174 wrong, exhaustive 5,766 correct and 45.73% eligible coverage; 2D source contributor sampled, not real blend. Treat as reported exploratory evidence; raw P0 archive must be recovered and hash-checked before claiming reproduction.

### Boundaries and references
Provisional objectives: exact decision equivalence, zero in-model discrepancies in tested fixtures, useful coverage, meaningful total-cost advantage in measured workload. Original 2x repair and 5 ms p95 are hypotheses, not acceptance facts.

---

## 020 | S17 · Quality, performance and security
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Vitest unit/property tests (fast-check if compatible), Playwright headless replay E2E, pytest oracle, lint/format/typecheck/build in CI. Browser camera tests manually on existing device, no mocked test advertised as real. Track frame time and worker queue depth; virtualize long log tables. Offload heavy maps, do not block UI thread. Use bounds on map dimensions, candidate count, trace import size and memory.

### Implementation requirements
Handle JSON schema rejection, malformed imports, denial of camera, tab background, context loss, worker crash, no marker, inconsistent versions. No remote analytics, trackers, auth or upload endpoint. Camera tracks stop; logs exclude raw imagery unless user explicitly opts in. Sanitize imported strings, no eval or executable traces.

### Acceptance / validation
Release gate: zero known critical bugs, no unresolved correctness discrepancies, reproducible build, documented known limitations. Dependency audit and licenses; avoid upgrades during frozen experiment unless necessary and re-run affected results.

### Boundaries and references
Accessibility manual test: keyboard, focus, status announcements, zoom 200%, contrast, reduced motion. No reliance on color only.

---

## 021 | S18 · Patent and publication boundaries
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Candidate invention: reusable region witnesses across bounded possible presentations, with complete dependency-aware repair and atomic identity/permission checks. Prior art includes historical UI selection, inverse transforms, kinetic certificates, conservative rasterization and XR dynamic zones. Novelty and inventive step are open.

### Implementation requirements
Maintain private repository, dated decisions, contributor log, evidence hashes, prior-art claim chart. Search earlier priorities and families, not just 2025–2027. Compare specific independent claims and literature. Contact institutional IP office for inventorship, ownership, disclosure, software-related eligibility and budget before public release. No submission, filing, fees or public repo without authorization.

### Acceptance / validation
Technical effect: matched decision semantics vs strong exact/lazy baselines plus measured end-to-end compute/wait trade-off and coverage. If exact query dominates, drop cache advantage; if bounds unavailable, restrict to simulation and reconsider patent. Patent application or grant cannot be promised.

### Boundaries and references
Prior-art starting links: https://patents.google.com/patent/US20170090727A1/en ; https://patents.google.com/patent/CA2388095A1/en ; https://patents.google.com/patent/WO2025051373A1/en ; https://patents.google.com/patent/WO2026055357A1/en ; https://ipindia.gov.in/ (current guidance to verify before filing).

---

## 022 | S19 · Definition of done and evidence levels
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
D10: webcam marker registration + virtual controls + lab replay. D21: exact candidate reference, witness, fallback and atomic local action integrated, independent oracle and UI. D27: local repair equivalence and baseline comparison. D35: held-out benchmark complete or explicit no-go. D42: frozen code, release notes, repeatable evidence and confidential dossier.

### Implementation requirements
Every ticket passes its stated tests and relevant regression suite; artifacts include actual command exit codes, changed file list and unresolved blockers. Record capability levels: specified, implemented, tested synthetic, tested browser, tested live camera, held-out validated. No claiming higher level from a mock.

### Acceptance / validation
If faculty does not approve desktop or webcam scope, obtain feedback before expanding. No headset required for core. Any future device-specific claim requires its own study. Course grading and journal acceptance are not assured.

### Boundaries and references
Outcomes may be negative. A trustworthy research report can show where direct exact queries are better; a patent track can be stopped without discarding the coursework.

---

## 023 | S20 · UI component and visual QA contract
*PART I / SYSTEM SPECIFICATION — Normative design specification; proposed unless explicitly identified as prior evidence.*

### Design decision
Implement shared AppShell, Sidebar, ModeBadge, ARViewport, MarkerStatus, WitnessLegend, CandidateInspector, DecisionCard, Timeline, ReplayControls, MetricCard, EmptyState, ErrorBoundary, ConfirmDialog, SettingsPanel and ExportDialog. Avoid heavy animations and dashboard clutter. Use consistent headings and concise plain-language reason messages.

### Implementation requirements
Viewport overlay should not intercept pointer events except intentional controls. Keep debug overlays independently toggleable. Inspector has target, generation, candidate signatures, policy, dependency count, elapsed time and reason; no fake measurements. Buttons show disabled reason and visible focus. Design light theme first, dark optional.

### Acceptance / validation
Capture actual screenshots in 1440x900 and 390x844 via Playwright fixture. Inspect at 100% and 200% zoom. Compare screenshot layout and keyboard flows. Use fixtures not synthetic images for release screenshots.

### Boundaries and references
UI style example: status strip 'LIVE CAMERA / TRACKED / frame 0031', center viewport, right inspector 'DEFER: candidate conflict', bottom scrubber. Display 'SIMULATED' prominently in lab/replay.

---

## 024 | C01 · Repository discovery and private bootstrap
*PART II / CODEX EXECUTION TICKETS — Working day 1  |  GPT-6.2 Sol / Medium  |  Dependencies: none*

### Expected files / outputs
AGENTS.md, PLANS.md, README.md, .gitignore

### Implementation brief
Inspect repo, branches, existing files and remote visibility; create local scaffold only if absent; document no public disclosure, no tokens and no unrelated edits.

### Acceptance tests and evidence
Verify clean baseline, private remote or no remote, README quickstart and owner-approved branch.

### Failure boundary / decision
Existing repository unknown; never overwrite or create public repo.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 025 | C02 · Toolchain and lockfiles
*PART II / CODEX EXECUTION TICKETS — Working day 1  |  GPT-6.2 Sol / Medium  |  Dependencies: C01*

### Expected files / outputs
package.json, package-lock.json, pyproject.toml, scripts/check-env.*

### Implementation brief
Choose supported Node/Python versions based on actual environment; initialize npm workspaces, Vite and Python venv; record tested versions; script cross-platform checks.

### Acceptance tests and evidence
Fresh install, empty app build and pytest smoke; report actual versions and OS.

### Failure boundary / decision
Do not invent dependencies or pin incompatible versions; offline use after install.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 026 | C03 · Shared schema and error taxonomy
*PART II / CODEX EXECUTION TICKETS — Working day 2  |  GPT-6.2 Sol / High  |  Dependencies: C02*

### Expected files / outputs
packages/schema/src, schemas/*.json

### Implementation brief
Define Frame, CandidateSet, InputRequest, Witness, CommitResult, TraceManifest and event variants with explicit fields from contract; generate validation adapters; version format.

### Acceptance tests and evidence
Round-trip fixtures; reject NaN, duplicate IDs, missing signature, invalid enum and unsupported version.

### Failure boundary / decision
Freeze schema before parallel work; distinguish UNKNOWN, AMBIGUOUS, DEFER and REJECT.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 027 | C04 · CI and quality tooling
*PART II / CODEX EXECUTION TICKETS — Working day 2  |  GPT-6.2 Sol / Medium  |  Dependencies: C02*

### Expected files / outputs
.github/workflows/ci.yml, scripts, eslint config

### Implementation brief
Implement lint, typecheck, unit tests, build and Python oracle CI; isolate headless tests; set artifact retention and failure summaries.

### Acceptance tests and evidence
Run local same commands; verify CI config references real scripts; failure path produces nonzero status.

### Failure boundary / decision
No network credentials or camera footage; owner authorizes any push.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 028 | C05 · Coordinate and timing primitives
*PART II / CODEX EXECUTION TICKETS — Working day 3  |  GPT-6.2 Sol / High  |  Dependencies: C03*

### Expected files / outputs
packages/core/src/geometry/coordinates.ts, time.ts

### Implementation brief
Define half-open rectangles, pixel centers, CSS-to-buffer mapping, clip, finite validation and monotonic relative timestamps; document right-handed camera/depth convention.

### Acceptance tests and evidence
Property tests on corners, fractional positions, dpr 1/2, resize and invalid inputs; exact fixtures.

### Failure boundary / decision
Do not mix normalized, CSS and pixel coordinates; fail closed on invalid conversion.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 029 | C06 · App shell and design tokens
*PART II / CODEX EXECUTION TICKETS — Working day 3  |  GPT-6.2 Sol / Medium  |  Dependencies: C02,C03*

### Expected files / outputs
apps/web/src/ui/AppShell.tsx, styles, routes

### Implementation brief
Build navigation, viewport/inspector/timeline skeleton, design tokens and empty/error/loading states; use real route components.

### Acceptance tests and evidence
Responsive screenshot 1440x900 and 390x844; keyboard route navigation; no horizontal overflow.

### Failure boundary / decision
No fake data, no automatic camera start; keep labels visible without color.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 030 | C07 · Procedural assembly scene
*PART II / CODEX EXECUTION TICKETS — Working day 4  |  GPT-6.2 Sol / Medium  |  Dependencies: C05,C06*

### Expected files / outputs
apps/web/src/render/assembly.ts, fixtures/scenes/assembly.json

### Implementation brief
Create two selectable parts, opaque blocker, task panel, lighting, orthographic camera and stable IDs; deterministic seed controls motion.

### Acceptance tests and evidence
Same seed reproduces geometry; visual pick center, boundary, blocker tests; screenshot.

### Failure boundary / decision
Use procedural assets; distinguish labels and generations.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 031 | C08 · Renderer identity and depth buffers
*PART II / CODEX EXECUTION TICKETS — Working day 4  |  GPT-6.2 Sol / High  |  Dependencies: C05,C07*

### Expected files / outputs
apps/web/src/render/idBuffer.ts, renderFrame.ts

### Implementation brief
Render visible virtual identity and depth using deterministic pass; opaque geometry only initially; set filtering/readback policy; disable material blending for ID pass.

### Acceptance tests and evidence
Compare known rectangle raster fixtures including occlusion, background, depth tie; measure readback cost.

### Failure boundary / decision
Antialias/multisample IDs can corrupt identity; mark unsupported pixels unknown.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 032 | C09 · Camera permission lifecycle
*PART II / CODEX EXECUTION TICKETS — Working day 5  |  GPT-6.2 Sol / Medium  |  Dependencies: C06*

### Expected files / outputs
apps/web/src/ar/camera.ts, CameraPanel.tsx

### Implementation brief
Implement start/stop, device selection, denied/unavailable states, media track cleanup, local video texture and no default recording.

### Acceptance tests and evidence
Mock lifecycle unit tests plus manual real camera checklist; stop releases stream; route switch cleanup.

### Failure boundary / decision
Browser localhost secure context; cloud CI cannot validate physical camera.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 033 | C10 · Marker tracking adapter spike
*PART II / CODEX EXECUTION TICKETS — Working day 5  |  GPT-6.2 Sol / High  |  Dependencies: C09,C05*

### Expected files / outputs
apps/web/src/ar/markerAdapter.ts, docs/adr/marker.md

### Implementation brief
Evaluate maintained RGB marker detector with local dependency; choose ArUco-compatible or alternative known planar marker based on actual smoke test. Record intrinsics, marker dimensions, pose convention and calibration method.

### Acceptance tests and evidence
Known generated marker detection, real ordinary camera smoke if available, absent marker status; verify corner ordering.

### Failure boundary / decision
Do not claim metric pose from guessed intrinsics; print/display ordinary marker, no special hardware.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 034 | C11 · Calibration and projection
*PART II / CODEX EXECUTION TICKETS — Working day 6  |  GPT-6.2 Sol / High  |  Dependencies: C10,C08*

### Expected files / outputs
apps/web/src/ar/calibration.ts, projection.ts

### Implementation brief
Implement calibrated or explicitly approximate mode; compute camera intrinsics and projection matrix, distortion handling or declared limits; align projected marker corners.

### Acceptance tests and evidence
Reprojection error fixtures; projection overlay on actual camera if available; report measured residual and units.

### Failure boundary / decision
If calibration not possible label approximate; don't use approximate pose as a guarantee.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 035 | C12 · Webcam AR anchoring
*PART II / CODEX EXECUTION TICKETS — Working day 6  |  GPT-6.2 Sol / Medium  |  Dependencies: C09,C10,C11*

### Expected files / outputs
apps/web/src/ar/anchor.ts, StudioViewport.tsx

### Implementation brief
Place two virtual controls relative to marker board, update pose only with valid tracking; freeze/hide on loss; track pose epoch and stop actions on invalid state.

### Acceptance tests and evidence
Recorded or live video smoke; marker loss and reacquisition; no stale select; document manual procedure.

### Failure boundary / decision
Physical occluders are not modeled; virtual geometry only.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 036 | C13 · Immutable frame snapshots
*PART II / CODEX EXECUTION TICKETS — Working day 7  |  GPT-6.2 Sol / High  |  Dependencies: C03,C08,C12*

### Expected files / outputs
packages/core/src/presentation/frameStore.ts

### Implementation brief
Bind geometry, task, viewport and pose epoch to submitted frame; copy or immutable references; bounded history and expiration; ensure renderer and pointer use matching snapshot.

### Acceptance tests and evidence
Mutate current scene after snapshot, verify old frame stable; eviction and invalid ref tests.

### Failure boundary / decision
Submitted frame is not actual display record; track provenance accurately.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 037 | C14 · Current and historical picking
*PART II / CODEX EXECUTION TICKETS — Working day 7  |  GPT-6.2 Sol / Medium  |  Dependencies: C05,C08,C13*

### Expected files / outputs
packages/core/src/presentation/picking.ts

### Implementation brief
Implement latest-state ray/ID lookup and historical recorded-frame selection, with exact pixel mapping, selectable eligibility, background and blockers.

### Acceptance tests and evidence
A-to-B movement changes latest pick, historical preserves frame ID; tie and resize fixtures.

### Failure boundary / decision
Baseline is not intended-user oracle; frame association explicit.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 038 | C15 · Studio interaction UI
*PART II / CODEX EXECUTION TICKETS — Working day 8  |  GPT-6.2 Sol / Medium  |  Dependencies: C06,C12,C14*

### Expected files / outputs
apps/web/src/ui/Studio.tsx, DecisionCard.tsx

### Implementation brief
Add viewport, tracking badge, pointer coordinate, selected generation, frame indicator, start/stop, reset and clear reason panel; disable invalid actions.

### Acceptance tests and evidence
Playwright with simulated camera adapter plus physical manual check; verify keyboard and pointer paths.

### Failure boundary / decision
Label mocked and real camera separately; no live timing from synthetic feed.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 039 | C16 · Presentation simulator and realized oracle trace
*PART II / CODEX EXECUTION TICKETS — Working day 8  |  GPT-6.2 Sol / High  |  Dependencies: C03,C13,C14*

### Expected files / outputs
packages/core/src/presentation/simulator.ts, fixtures/replay

### Implementation brief
Generate candidate frames, integer shifts, repeats and skips; sample realized presentation in isolated simulator; expose only candidate model to engine.

### Acceptance tests and evidence
Exhaust tiny 1D cases: 882 cases, 26 nominal wrong, 792 consensus accepts, 90 defers, zero wrong; reproduce independently.

### Failure boundary / decision
Simulator truth unavailable to decision engine. Actual display not measured.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 040 | C17 · Lab playback and timeline
*PART II / CODEX EXECUTION TICKETS — Working day 9  |  GPT-6.2 Sol / Medium  |  Dependencies: C07,C16,C06*

### Expected files / outputs
apps/web/src/ui/Lab.tsx, Timeline.tsx

### Implementation brief
Implement deterministic play/pause/step/reset, seed/delay/shift controls and frame/input/commit markers. Separate simulated realized view display from engine data.

### Acceptance tests and evidence
Reload trace yields same outcome; single-step A-B-A; timeline keyboard operation.

### Failure boundary / decision
Display SIMULATED banner; do not let UI state contaminate algorithm inputs.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 041 | C18 · D10 demo acceptance and review
*PART II / CODEX EXECUTION TICKETS — Working day 10  |  GPT-6.2 Sol / Medium  |  Dependencies: C12,C15,C17*

### Expected files / outputs
docs/demo-d10.md, evidence/d10/manifest.json

### Implementation brief
Run browser AR start, marker registration, two controls, loss/reacquire and lab replay. Capture screenshots and manual timings only if tested.

### Acceptance tests and evidence
Smoke build, no uncaught errors, checklist signed by owner; evidence level recorded.

### Failure boundary / decision
If no live camera access mark blocked and demo lab only; faculty confirmation needed.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 042 | C19 · Python independent discrete oracle
*PART II / CODEX EXECUTION TICKETS — Working day 11  |  GPT-6.2 Sol / High  |  Dependencies: C03,C05,C16*

### Expected files / outputs
oracle/discrete.py, oracle/tests

### Implementation brief
Directly enumerate source samples from candidate transforms with independent code and label realized versus agreement outcomes. Parse schema, no TS code import.

### Acceptance tests and evidence
Exhaust small grids and 1D example; invalid/mixed/blocker cases; handwritten expected results.

### Failure boundary / decision
Do not reuse production transform function or cached decisions.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 043 | C20 · Exact TS consensus baseline
*PART II / CODEX EXECUTION TICKETS — Working day 11  |  GPT-6.2 Sol / High  |  Dependencies: C13,C16,C19*

### Expected files / outputs
packages/core/src/presentation/exact.ts

### Implementation brief
Evaluate each candidate sample at query; include holes, mixed support, clipping and completeness; return ID/generation or reason.

### Acceptance tests and evidence
Differential tests with Python oracle on tiny grids and seeded fixtures; unknown always defers.

### Failure boundary / decision
No candidate omission for speed; exact refers to supported discrete model only.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 044 | C21 · Fractional support and conservative bounds
*PART II / CODEX EXECUTION TICKETS — Working day 12  |  GPT-6.2 Sol / High  |  Dependencies: C20*

### Expected files / outputs
packages/core/src/geometry/footprint.ts

### Implementation brief
Specify finite supported fractional translation and filter footprints, outward rounding, half-open edges; implement enclosure; unsupported rotations fail closed.

### Acceptance tests and evidence
Rational fixtures near ties, clipping and filter boundaries; sample containment and differential tests.

### Failure boundary / decision
Do not generalize to arbitrary projective warps without proof.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 045 | C22 · Eligibility and source-map semantics
*PART II / CODEX EXECUTION TICKETS — Working day 12  |  GPT-6.2 Sol / High  |  Dependencies: C03,C08,C20*

### Expected files / outputs
packages/core/src/geometry/identity.ts

### Implementation brief
Formalize selectable, background, blocker, hole, mixed, unknown and generation fields; eligibility independent from visibility; deterministic tie ambiguity.

### Acceptance tests and evidence
All category combinations and generation mismatch; stale action permission test.

### Failure boundary / decision
Never map nonselectable blocker to background if it hides target.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 046 | C23 · Exact consensus map
*PART II / CODEX EXECUTION TICKETS — Working day 13  |  GPT-6.2 Sol / High  |  Dependencies: C20,C21,C22*

### Expected files / outputs
packages/core/src/witness/pixelMap.ts

### Implementation brief
Build pixel reference via exact policy and typed arrays; record candidate signature; bound dimensions and candidate count; map unknown reasons.

### Acceptance tests and evidence
Point query and map agree at every pixel of small grids; memory calculation and timing smoke.

### Failure boundary / decision
Avoid overclaiming speed; full construction included in cost.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 047 | C24 · Fixed tile witness engine
*PART II / CODEX EXECUTION TICKETS — Working day 13  |  GPT-6.2 Sol / High  |  Dependencies: C21,C23*

### Expected files / outputs
packages/core/src/witness/tile.ts

### Implementation brief
For each tile, conservatively enclose all source footprints and verify single eligible ID across candidates; record signature, expiry, dependencies and status.

### Acceptance tests and evidence
Every accepted tile point matches exact reference; adversarial boundaries and empty regions.

### Failure boundary / decision
Coarse tiles reduce coverage; report, don't hide.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 048 | C25 · Adaptive tree and exact fallback
*PART II / CODEX EXECUTION TICKETS — Working day 14  |  GPT-6.2 Sol / High  |  Dependencies: C24,C20*

### Expected files / outputs
packages/core/src/witness/tree.ts

### Implementation brief
Subdivide unresolved nodes until limit; query certified leaf; exact fallback for unresolved point under same candidate model; budget expiration returns defer.

### Acceptance tests and evidence
Compare all point decisions with exact reference when fallback enabled; depth and memory limits.

### Failure boundary / decision
A parent ambiguous status does not imply child ambiguous; no stale cache use.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 049 | C26 · Independent correctness proof and adversarial tests
*PART II / CODEX EXECUTION TICKETS — Working day 14  |  GPT-6.2 Sol / High  |  Dependencies: C21,C24,C25*

### Expected files / outputs
docs/proof.md, fixtures/adversarial

### Implementation brief
Document candidate inclusion, source enclosure, identity and atomic commit assumptions; construct counterexamples for missing candidates, inward rounding and mixed identity.

### Acceptance tests and evidence
Fresh review finds no unsupported inference; differential tests minimize counterexamples; proof conditions mirrored in validation.

### Failure boundary / decision
Conditional soundness only, not a real-world safety guarantee.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 050 | C27 · Atomic request state owner
*PART II / CODEX EXECUTION TICKETS — Working day 15  |  GPT-6.2 Sol / High  |  Dependencies: C03,C13,C20*

### Expected files / outputs
packages/core/src/commit/store.ts

### Implementation brief
Implement synchronous owner, eligibility and epoch check, result ledger and mutation; duplicate IDs return recorded outcome; fresh confirmation links new ID.

### Acceptance tests and evidence
Duplicate accepted/rejected, stale epoch, delete/recreate, permission revoke, unknown state and expired signature fixtures.

### Failure boundary / decision
Do not let UI/worker directly mutate authoritative action state.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 051 | C28 · Event order and worker fencing
*PART II / CODEX EXECUTION TICKETS — Working day 15  |  GPT-6.2 Sol / High  |  Dependencies: C27,C13*

### Expected files / outputs
packages/core/src/commit/events.ts, workerProtocol.ts

### Implementation brief
Define ordered events, complete prefix cutoff and bounded tail; discard stale worker outputs; explicit wait deadline and defer reason.

### Acceptance tests and evidence
Reorder, delayed event, stale worker, tab pause and partial prefix; no invalid commits.

### Failure boundary / decision
No claim of full prefix if source cannot establish it.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 052 | C29 · Optional continuous point oracle
*PART II / CODEX EXECUTION TICKETS — Working day 16  |  GPT-6.2 Sol / High  |  Dependencies: C19,C22*

### Expected files / outputs
oracle/continuous.py, oracle/tests

### Implementation brief
Solve rational point/rectangle overlap and depth inequalities across bounded piecewise linear translation; separate endpoints from interval validity.

### Acceptance tests and evidence
A-B-A transient blocker; depth tie; permission toggle; absent target; breakpoints and exact boundary.

### Failure boundary / decision
Only fixed orthographic opaque boxes; no perspective claim.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 053 | C30 · Restricted continuous tile certificate
*PART II / CODEX EXECUTION TICKETS — Working day 16  |  GPT-6.2 Sol / High  |  Dependencies: C24,C29*

### Expected files / outputs
packages/core/src/witness/interval.ts

### Implementation brief
Intersect target inner projection and enclose blocker sweep; compare conservative depth separation, presence and permission on all segments.

### Acceptance tests and evidence
Every certified point fixture valid by oracle; whole-object invalidation comparator; reject uncovered time.

### Failure boundary / decision
Optional task policy only; ordinary selection doesn't require continuous visibility.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 054 | C31 · Policy adapter and user confirmation
*PART II / CODEX EXECUTION TICKETS — Working day 17  |  GPT-6.2 Sol / Medium  |  Dependencies: C25,C27,C30*

### Expected files / outputs
packages/core/src/commit/policies.ts, ConfirmDialog.tsx

### Implementation brief
Route latest, historical, exact, witness and interval policies; separate outcome labels and action effects; explicit fresh confirmation after deferral.

### Acceptance tests and evidence
Same trace produces expected policy decisions; confirm new request, no hidden nonspatial action.

### Failure boundary / decision
No silently switching to less conservative policy when model fails.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 055 | C32 · G1–G2 correctness gate
*PART II / CODEX EXECUTION TICKETS — Working day 17  |  GPT-6.2 Sol / High  |  Dependencies: C26,C27,C28,C31*

### Expected files / outputs
docs/gates/g1-g2.md, evidence/g1-g2

### Implementation brief
Run exhaustive and adversarial suites; record failing seeds, exact-vs-witness coverage and unsupported model cases; fix discrepancies before scale-up.

### Acceptance tests and evidence
No unresolved in-model false accepts; full fallback equivalence in supported cases; terminal idempotence verified.

### Failure boundary / decision
If gate fails, stop further performance claims and reduce scope.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 056 | C33 · Witness overlay and inspector
*PART II / CODEX EXECUTION TICKETS — Working day 18  |  GPT-6.2 Sol / Medium  |  Dependencies: C25,C06,C31*

### Expected files / outputs
apps/web/src/ui/WitnessOverlay.tsx, Inspector.tsx

### Implementation brief
Draw certified/ambiguous/unknown tile regions with labels/patterns; inspect dependency keys, candidate provenance, ID/generation and reason.

### Acceptance tests and evidence
Screenshot, keyboard inspector, overlay pointer-through test and resize invalidation.

### Failure boundary / decision
Overlay may show computed witnesses only, not actual user intent.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 057 | C34 · Replay import/export and validation
*PART II / CODEX EXECUTION TICKETS — Working day 18  |  GPT-6.2 Sol / Medium  |  Dependencies: C03,C17,C28*

### Expected files / outputs
apps/web/src/replay/io.ts, Replay.tsx

### Implementation brief
JSONL event and manifest import/export; schema version, size cap, safe parse, unknown event rejection; deterministic replay with immutable snapshot refs.

### Acceptance tests and evidence
Round-trip identical outcomes; malformed JSON and oversized import rejected; no arbitrary execution.

### Failure boundary / decision
Exclude raw camera images by default; provenance documented.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 058 | C35 · Second scene: dense shelving
*PART II / CODEX EXECUTION TICKETS — Working day 19  |  GPT-6.2 Sol / Medium  |  Dependencies: C07,C08,C17*

### Expected files / outputs
fixtures/scenes/shelving.json, render/shelving.ts

### Implementation brief
Generate shelf rows, many adjacent selectable controls, occluders and randomized motion; scene-level seeds distinct from assembly tuning.

### Acceptance tests and evidence
Seed determinism, occlusion and boundary stress; no label leakage.

### Failure boundary / decision
Reserve held-out seeds; do not tune on final test scenes.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 059 | C36 · Live adapter candidate bounds
*PART II / CODEX EXECUTION TICKETS — Working day 19  |  GPT-6.2 Sol / Medium  |  Dependencies: C12,C13,C20,C28*

### Expected files / outputs
apps/web/src/ar/candidateBuilder.ts

### Implementation brief
Use controlled app-level frame history and explicit simulated delay/shift; when actual presentation bounds unavailable label uncertainty model as experimental and defer unsupported cases.

### Acceptance tests and evidence
Missing bound or tracking loss defers; controlled injection known truth stays in candidates; live ordinary AR demo.

### Failure boundary / decision
No claim browser submitted frame equals photon timestamp; no arbitrary real occluders.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 060 | C37 · Accessibility and responsive completion
*PART II / CODEX EXECUTION TICKETS — Working day 20  |  GPT-6.2 Sol / Medium  |  Dependencies: C15,C17,C33,C34*

### Expected files / outputs
apps/web/src/ui, docs/accessibility.md

### Implementation brief
Finish keyboard, screen-reader status, visible focus, reduced motion, inspector drawer, touch targets, error and empty screens.

### Acceptance tests and evidence
Playwright keyboard; 200% zoom and narrow screenshot; manual contrast and focus check.

### Failure boundary / decision
Do not hide status in color; avoid auto-play camera and motion.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 061 | C38 · D21 integrated MVP gate
*PART II / CODEX EXECUTION TICKETS — Working day 21  |  GPT-6.2 Sol / High  |  Dependencies: C32,C33,C34,C35,C36,C37*

### Expected files / outputs
docs/gates/mvp.md, evidence/mvp

### Implementation brief
Run live/replay workflows and independent tests; record trace exports, actual measurements, failure modes; freeze core interface.

### Acceptance tests and evidence
Complete restricted interaction demo, exact fallback and commit correctness; build/test pass; physical webcam status explicit.

### Failure boundary / decision
If live test blocked, no claim of completed physical AR demo; request faculty assessment.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 062 | C39 · Dependency graph and signature registry
*PART II / CODEX EXECUTION TICKETS — Working day 22  |  GPT-6.2 Sol / High  |  Dependencies: C25,C38*

### Expected files / outputs
packages/core/src/witness/dependencies.ts

### Implementation brief
Index leaves by source tiles/versions, candidate, transform/filter, task, viewport, pose, time and ID generation; record dependencies even for empty region.

### Acceptance tests and evidence
Mutating each signature field invalidates expected leaves; insertion into empty region tracked.

### Failure boundary / decision
Incomplete dependency coverage forces rebuild; do not assume only changed target matters.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 063 | C40 · Dirty influence bounds
*PART II / CODEX EXECUTION TICKETS — Working day 22  |  GPT-6.2 Sol / High  |  Dependencies: C39,C21*

### Expected files / outputs
packages/core/src/witness/dirty.ts

### Implementation brief
Map old/new source patch bounds to display footprints including filter and warp support. Clip safely; global update fallback.

### Acceptance tests and evidence
Random patch fixtures compare changed pixels vs dirty superset; include insert/delete and filter changes.

### Failure boundary / decision
No false negatives permitted; over-invalidation measured.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 064 | C41 · Incremental repair implementation
*PART II / CODEX EXECUTION TICKETS — Working day 23  |  GPT-6.2 Sol / High  |  Dependencies: C39,C40,C25*

### Expected files / outputs
packages/core/src/witness/repair.ts

### Implementation brief
Update affected leaves and ancestors; preserve immutable signature coherence; rebuild on invalid global state; support cache-free mode.

### Acceptance tests and evidence
After each update compare full map and decisions to full rebuild; worker race and expiry tests.

### Failure boundary / decision
No partial state published until full version committed.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 065 | C42 · Lazy and vectorized baseline alternatives
*PART II / CODEX EXECUTION TICKETS — Working day 24  |  GPT-6.2 Sol / High  |  Dependencies: C20,C23,C41*

### Expected files / outputs
packages/core/src/baselines, oracle/batch.py

### Implementation brief
Implement per-click exact, batched vectorized reference and lazy point memoization; identical signatures and invalidation; compare same precision.

### Acceptance tests and evidence
Decision equality; measure cache build, invalidation and total runtime; no intentionally weak scalar-only comparator.

### Failure boundary / decision
Vectorized Python vs TS timings separate by language; matched implementation comparisons.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 066 | C43 · Repair strategy and amortization policy
*PART II / CODEX EXECUTION TICKETS — Working day 25  |  GPT-6.2 Sol / High  |  Dependencies: C41,C42*

### Expected files / outputs
packages/core/src/witness/strategy.ts, configs/pilot

### Implementation brief
Measure build B, maintenance M, exact ce, cached cw; fit provisional switch based on input rate, dirty fraction and candidate count. Freeze before holdout.

### Acceptance tests and evidence
Include cases ce<=cw and expensive rebuild; document crossover and uncertainty; strategy never changes semantics.

### Failure boundary / decision
No arbitrary universal dirty threshold; no tuning on held-out workloads.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 067 | C44 · Worker performance and memory management
*PART II / CODEX EXECUTION TICKETS — Working day 26  |  GPT-6.2 Sol / Medium  |  Dependencies: C41,C43*

### Expected files / outputs
apps/web/src/workers, core/cacheBudget.ts

### Implementation brief
Bound history, queue and memory; compute maps in worker; transfer typed arrays carefully; cancel superseded jobs; instrument queue and frame time.

### Acceptance tests and evidence
Stress long replay, worker crash and context loss; memory budget and stale-output tests.

### Failure boundary / decision
UI responsiveness is measured, not assumed; cap workload if needed.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 068 | C45 · G3–G4 repair and cost gate
*PART II / CODEX EXECUTION TICKETS — Working day 27  |  GPT-6.2 Sol / High  |  Dependencies: C41,C42,C43,C44*

### Expected files / outputs
docs/gates/g3-g4.md, evidence/repair

### Implementation brief
Run local/global update equivalence and end-to-end cost sweeps; record negative and positive strata; freeze strategy and config.

### Acceptance tests and evidence
Zero unexplained mismatches; demonstrate useful workload regime or remove repair claim; report bookkeeping and memory.

### Failure boundary / decision
Original P0 speedups restricted; don't promote to general superiority.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 069 | C46 · Experiment runner and manifest
*PART II / CODEX EXECUTION TICKETS — Working day 28  |  GPT-6.2 Sol / Medium  |  Dependencies: C38,C45*

### Expected files / outputs
experiments/run.py, configs, manifest.py

### Implementation brief
Implement CLI modes smoke/pilot/heldout, deterministic seeds, config validation, git hash and environment capture, raw rows and checksums.

### Acceptance tests and evidence
Two deterministic smoke runs same logical decisions; timing fields separate; missing data fails loud.

### Failure boundary / decision
No fake data, no overwriting frozen evidence; output directory unique.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 070 | C47 · N01 notebook: oracle correctness
*PART II / CODEX EXECUTION TICKETS — Working day 28  |  GPT-6.2 Sol / Medium  |  Dependencies: C19,C46*

### Expected files / outputs
notebooks/N01_oracle.ipynb

### Implementation brief
Build CPU notebook loading golden fixtures, running independent labels and differential tests, summarizing discrepancy counts.

### Acceptance tests and evidence
Execute fresh kernel top-to-bottom; output manifest and failures; no hidden variables.

### Failure boundary / decision
Notebook is orchestration; algorithms live in source modules.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 071 | C48 · N02 notebook: ambiguity and coverage
*PART II / CODEX EXECUTION TICKETS — Working day 29  |  GPT-6.2 Sol / Medium  |  Dependencies: C46,C20*

### Expected files / outputs
notebooks/N02_ambiguity.ipynb

### Implementation brief
Run candidate count, shift, filter and density sweeps on smoke/pilot; separate realized and agreement labels.

### Acceptance tests and evidence
Compute denominators, wrong rate and valid coverage, stratified confidence intervals; show unknown cases.

### Failure boundary / decision
Do not combine correlated trials as independent observations.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 072 | C49 · N03 notebook: witness correctness
*PART II / CODEX EXECUTION TICKETS — Working day 29  |  GPT-6.2 Sol / High  |  Dependencies: C46,C25,C26*

### Expected files / outputs
notebooks/N03_witness.ipynb

### Implementation brief
Compare exact/pixel/tile/adaptive/fallback on same scenes; show coverage and memory compression trade-offs.

### Acceptance tests and evidence
All supported exact-equivalent point decisions; export minimized counterexamples; reproducible plots.

### Failure boundary / decision
No filtering failed cases out of reported counts.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 073 | C50 · N04 notebook: repair efficiency
*PART II / CODEX EXECUTION TICKETS — Working day 30  |  GPT-6.2 Sol / Medium  |  Dependencies: C45,C46*

### Expected files / outputs
notebooks/N04_repair.ipynb

### Implementation brief
Sweep dirty fraction, global updates, input/update ratio and cache strategies; paired timing with warmup.

### Acceptance tests and evidence
Report whole-trace costs, per-scene medians and p95 distinctions; memory and overhead.

### Failure boundary / decision
Synthetic operations aren't real browser frame rates.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 074 | C51 · N05 notebook: adverse events
*PART II / CODEX EXECUTION TICKETS — Working day 30  |  GPT-6.2 Sol / High  |  Dependencies: C27,C28,C30,C46*

### Expected files / outputs
notebooks/N05_adversarial.ipynb

### Implementation brief
Exercise duplicate, reorder, stale, unknown, clipping, depth ties, continuous policy counterexamples and expiry.

### Acceptance tests and evidence
At most one local mutation per ID; no invalid authorization; record negative results.

### Failure boundary / decision
No physical safety certification; interval policy label separate.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 075 | C52 · N06 notebook: live AR telemetry
*PART II / CODEX EXECUTION TICKETS — Working day 31  |  GPT-6.2 Sol / Medium  |  Dependencies: C36,C46*

### Expected files / outputs
notebooks/N06_live_ar.ipynb

### Implementation brief
Load real exported local telemetry if available; report calibration residual, tracking loss, frame/update/decision times and controlled injection.

### Acceptance tests and evidence
Reject missing or mocked live logs as live evidence; manual run guide for owner; report hardware.

### Failure boundary / decision
No GPU, no external paid service, no raw video unless explicit permission.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 076 | C53 · Freeze protocol and held-out seeds
*PART II / CODEX EXECUTION TICKETS — Working day 32  |  GPT-6.2 Sol / High  |  Dependencies: C47,C48,C49,C50,C51,C52*

### Expected files / outputs
experiments/configs/heldout.json, docs/protocol.md

### Implementation brief
Predeclare hypotheses, primary comparisons, scene seeds, metrics, sample budget and failure handling; hash config before run.

### Acceptance tests and evidence
Owner review, disjoint seed checks, frozen baseline and strategy revisions.

### Failure boundary / decision
If protocol changes, new version and disclose prior runs; no selective reporting.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 077 | C54 · Execute held-out benchmark
*PART II / CODEX EXECUTION TICKETS — Working day 33  |  GPT-6.2 Sol / Medium  |  Dependencies: C53*

### Expected files / outputs
evidence/heldout, experiments/run.py

### Implementation brief
Run frozen workloads at feasible CPU scale, preserve all raw outputs, failed runs and environmental measurements.

### Acceptance tests and evidence
Check expected vs actual counts, per-run manifest, no silent skips; rerun only documented failures.

### Failure boundary / decision
Notebooks may run on CPU locally or optional Colab; record environment differences.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 078 | C55 · N07 notebook: inference and paper figures
*PART II / CODEX EXECUTION TICKETS — Working day 34  |  GPT-6.2 Sol / High  |  Dependencies: C54*

### Expected files / outputs
notebooks/N07_statistics.ipynb

### Implementation brief
Paired scene bootstrap, stratified comparisons, effect sizes and confidence intervals; multiplicity handling if applicable; produce tables and figures.

### Acceptance tests and evidence
Recompute from raw rows; denominator and manifest reconciliation; independent numerical checks.

### Failure boundary / decision
Report uncertainty and adverse strata; no p-hacking or invented data.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 079 | C56 · Research gate and reproducibility audit
*PART II / CODEX EXECUTION TICKETS — Working day 35  |  GPT-6.2 Sol / High  |  Dependencies: C55*

### Expected files / outputs
docs/gates/research.md, evidence/audit

### Implementation brief
Check frozen protocol, source revisions, run counts, oracle independence, exact agreement, coverage and cost findings; decide go/no-go for claimed effect.

### Acceptance tests and evidence
Another clean run reproduces logical decisions; figures regenerated; errors documented.

### Failure boundary / decision
If exact query dominates, report negative result and stop cache advantage claim.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 080 | C57 · Release hardening and visual QA
*PART II / CODEX EXECUTION TICKETS — Working day 36-37  |  GPT-6.2 Sol / Medium  |  Dependencies: C56*

### Expected files / outputs
apps/web, docs/release-test.md

### Implementation brief
Fix verified defects only, re-run affected experiments if core changed; check responsiveness, keyboard, permission, reload, crash and actual camera checklist.

### Acceptance tests and evidence
Build/CI, screenshots, known issue list, trace import/export, manual device results.

### Failure boundary / decision
Never claim perfect software; separate untested configurations.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 081 | C58 · Confidential prior-art claim chart
*PART II / CODEX EXECUTION TICKETS — Working day 38  |  GPT-6.2 Sol / High  |  Dependencies: C56*

### Expected files / outputs
docs/ip/claim-chart.md, docs/ip/search-log.md

### Implementation brief
Compare specific claim elements to historical hit testing, transform, certificates, dynamic zones and pose-prediction families; document query, date, priority, claims and status.

### Acceptance tests and evidence
Record closest overlap and technical-effect evidence; professional/institutional review required.

### Failure boundary / decision
No patentability or FTO guarantee; no public disclosure or filing without authorization.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 082 | C59 · Course demo and research dossier
*PART II / CODEX EXECUTION TICKETS — Working day 39-40  |  GPT-6.2 Sol / Medium  |  Dependencies: C57,C58*

### Expected files / outputs
docs/demo.md, docs/paper-outline.md, docs/ip/disclosure.md

### Implementation brief
Prepare reproducible demo script, limitations, method/proof, results with provenance, draft confidential invention disclosure and contributor records.

### Acceptance tests and evidence
Verify all numbers from evidence; live demo only if tested; owner/faculty check; include negative findings.

### Failure boundary / decision
Do not submit or upload public preprint; institutional IP decision first.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 083 | C60 · Independent final acceptance and handover
*PART II / CODEX EXECUTION TICKETS — Working day 41-42  |  GPT-6.2 Sol / High  |  Dependencies: C59*

### Expected files / outputs
RELEASE_NOTES.md, evidence/final_manifest.json, docs/handover.md

### Implementation brief
Fresh review of source, tests, dependency licenses, performance, data privacy and claim boundaries. Archive hashes, unresolved issues, startup guide, next steps.

### Acceptance tests and evidence
Rebuild clean checkout, execute smoke and replay, audit artifact hashes, no critical unresolved errors; owner accepts conditional scope.

### Failure boundary / decision
No public release, patent filing or journal submission without written approval. If gates fail, label incomplete.

### Handoff requirement
Record actual commands, exit codes, changed files, evidence paths and unresolved issues. Mark blocked or partial if a required test cannot run. Do not merge without the required dependency gate.

---

## 084 | E01–E04 / Exact geometry and numerical support
*PART III / EXPERIMENT PROTOCOLS — N01; C19–C26*

### Research objective
Check source identity and coordinate mapping under integer translations, fractional support, filter footprints and clipping. Exhaust 1D and tiny 2D grids, then randomized scenes.

### Baseline and comparison contract
Latest frame; historical pick; exact candidate enumeration; witness + fallback. Independent Python oracle for realized and candidate-agreement truth.

### Workload and measurements
Start 882 constructed 1D cases, tiny exhaustive 2D fixtures and 100 pilot sequences. Count mismatches by reason, support inclusion, oracle coverage. Include corners, ties, holes and invalid transforms.

### Acceptance / interpretation
Pass: no unresolved false accepts or supported exact disagreement. Save oracle labels, fixture hashes, minimized failing seed and code revision. If fractional bounds cannot be proven restrict to integer support.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 085 | E05–E08 / Presentation uncertainty
*PART III / EXPERIMENT PROTOCOLS — N02; C16,C20,C46*

### Research objective
Vary candidate count, repeated/skipped frames, unknown feedback, mixed contributors, shift and filter radius. Model known realized candidate separately, inject missing candidate deliberately as a negative control.

### Baseline and comparison contract
Nominal middle/latest frame, exact candidate agreement, wait-for-exact feedback when simulated available, witness fallback.

### Workload and measurements
Suggested levels: candidate count 1/3/5/9; shifts 0/1/2/4 px; filter 0/1 px; missing feedback 0/5/20%. Pilot fractional factorial instead of full cross product; report realized eligibility and agreement eligibility separately.

### Acceptance / interpretation
Pass: incomplete sets never authorize; report valid acceptance and waiting. Do not claim controlled candidate sets match real monitor/headset presentations.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 086 | E09–E12 / Occlusion and boundary density
*PART III / EXPERIMENT PROTOCOLS — N02,N03; C35*

### Research objective
Generate assembly and shelving scenes with near-boundary clicks, occluders, thin targets, clipping and pose-model variations. Keep perspective/rotation unsupported until separately derived.

### Baseline and comparison contract
Nominal, exact agreement, fixed tiles 2/4/8 px, adaptive fallback. Match candidate semantics and resolution.

### Workload and measurements
Stratify target interiors, boundaries, blocker insertions, empty regions, sparse and dense scenes. Compare per-attempt errors and scene-level coverage CIs; report geometry sizes and distribution.

### Acceptance / interpretation
Success is correctness + transparent coverage trade-off, not high coverage alone. Save representative failure replays. Distinguish true ambiguity from algorithmic loss.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 087 | E13–E16 / Adaptive witness compression
*PART III / EXPERIMENT PROTOCOLS — N03; C23–C25*

### Research objective
Compare pixel maps, fixed tiles and adaptive tree with same supported query semantics. Evaluate memory, build time, leaf depth, lookup/fallback fraction and decision delay.

### Baseline and comparison contract
Exact per-point, full pixel map, fixed tiles, adaptive tree; with and without exact fallback separately.

### Workload and measurements
Resolution tiers 128x96, 320x240, 640x480 where CPU permits; tile sizes 2/4/8/16; bounded tree depth; candidate counts 1/3/5. Freeze after pilot.

### Acceptance / interpretation
With fallback exact-equivalent decisions where time budget permits; disclose deferred due to deadline. No claims of speed from lookup alone. Plot memory vs end-to-end cost and coverage.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 088 | E17–E20 / Repair equivalence
*PART III / EXPERIMENT PROTOCOLS — N04; C39–C45*

### Research objective
Evaluate local updates to existing objects, new blockers into empty regions, deletion, candidate-set change, filter/viewport/pose changes and expiry.

### Baseline and comparison contract
Full rebuild, incremental repair, cache-free exact and lazy point. Compare map outputs after every update.

### Workload and measurements
Pilot dirty fractions approx 0.5/3/18/43% plus 100% global update; measure actual dirty fraction, dependency overhead, per-scene median and p95 of event timing.

### Acceptance / interpretation
Zero unexplained mismatches. If full rebuild dominates report crossover absent. Preserve old P0 slower initial repair and conditional optimized speedups as prior evidence, not reproduced evidence.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 089 | E21–E24 / Amortized cost and scalability
*PART III / EXPERIMENT PROTOCOLS — N04; C42–C45*

### Research objective
Vary queries per epoch, updates per second, candidate count, cache hit rates and geometry density; measure build+maintenance+queries plus memory and UI delays.

### Baseline and comparison contract
Exact scalar and vectorized batch, lazy memoization, full map and adaptive repair. Same logical workload, same language comparisons where possible.

### Workload and measurements
Queries per epoch 0/1/5/20/100, candidate counts 1/3/5/9. Record warmup, measured device, runs, timing variance. Compute B+M+n*cw versus n*ce and actual full trace cost.

### Acceptance / interpretation
Do not promise 2x or universal break-even. Freeze switching policy before holdout. Claim advantage only for measured regimes and matched outcomes.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 090 | E25–E28 / Optional interval semantics
*PART III / EXPERIMENT PROTOCOLS — N05; C29,C30*

### Research objective
Examine A-B-A transient blockers, permission toggles, presence, generation and depth ties. Separate ordinary endpoint requirement and uninterrupted task policy.

### Baseline and comparison contract
Historical + endpoint, continuous exact oracle, whole-object invalidation, selective interval tile certificate.

### Workload and measurements
Start 1,200 proposed restricted point fixtures or justified smaller sample; fixed orthographic opaque box motion with exact breakpoints. Use rational boundary cases.

### Acceptance / interpretation
Only claim interval benefit for explicit task semantics. No unsupported continuous history guarantee. Report coverage against whole-object invalidation under same policy.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 091 | E29–E32 / Atomic commit and adversarial events
*PART III / EXPERIMENT PROTOCOLS — N05; C27,C28*

### Research objective
Stress duplicate accepted and rejected IDs, deletion/recreation, task revoke, late/reordered events, stale workers, incomplete prefixes and resize/expiry.

### Baseline and comparison contract
Unsafe naive latest state versus historical and exact/witness with identical commit guard. Event oracle labels allowed mutation.

### Workload and measurements
Deterministic fixtures, randomized interleavings and minimized failures. Count invalid commits, duplicates, unknown waits, delay and dedup outcomes.

### Acceptance / interpretation
No invalid or duplicate local mutation in supported fixtures. Stop benchmark if a critical discrepancy occurs. No external distributed exactly-once claim.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 092 | E33–E36 / Held-out scenes and live AR
*PART III / EXPERIMENT PROTOCOLS — N06; C35,C36,C53,C54*

### Research objective
Evaluate frozen method on independent assembly/shelving seeds and real camera telemetry with known registered geometry; compare controlled injected presentation ambiguity to oracle.

### Baseline and comparison contract
Latest/historical, exact and witness; live camera baseline registration. Unknown physical occlusion excluded or explicitly unknown.

### Workload and measurements
Target up to 1,000 independent sequences and 20,000 attempts only if pilot budget supports; use disjoint seeds. Live sessions on existing device with marker loss, camera motion and resize; record actual session count.

### Acceptance / interpretation
No real-camera evidence if not executed. Report calibration residual, tracking gaps, decision and frame timing separately. No headset or human-intent claims.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 093 | E37–E40 / Browser QA and research synthesis
*PART III / EXPERIMENT PROTOCOLS — N07; C37,C55,C56,C60*

### Research objective
Measure browser input-to-decision, update and frame latency, memory and accessible interaction; regenerate tables, figures and audit artifacts from raw traces.

### Baseline and comparison contract
Compare policies paired on same replay, report device/browser and instrumentation; independent fresh run to confirm logical outputs.

### Workload and measurements
Use Playwright replay for automated regressions, manual real camera/keyboard QA; scene-level bootstrap CIs, stratified counts, multiplicity plan. Check all output files and hashes.

### Acceptance / interpretation
Report p95 target 5 ms as provisional, not achieved. Preserve failed runs and known issues. Release only after correctness and provenance gates pass.

### Artifact contract
Save configuration, code revision, independent seed list, per-attempt or per-event rows, summary, timing environment and checksum manifest. Distinguish proposed targets, exploratory runs and frozen held-out evidence.

---

## 094 | Appendix A · Codex entry prompt and AGENTS.md starter
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
Put this handbook in docs/MASTER_PLAN.md. Start a task by pasting the following instruction: "Read AGENTS.md, docs/MASTER_PLAN.md and PLANS.md. Execute C01 only. Inspect the repository first. Preserve existing files and privacy. Implement the ticket's acceptance tests, run actual commands, report changed files, results, limitations and next ticket. Do not claim completion if tests are unavailable. Do not push, publish or file anything without authorization."

### Required details
AGENTS.md core rules: scope one ticket; no public disclosure or paid APIs; no fabricated measurements; no model/geometry assumption changes without ADR; test before completion; don't alter frozen data; no unrelated refactors. For geometry and commit, obtain independent review. PLANS.md records ticket ID, branch, dependency status, decisions, test commands and actual exit codes.

### Verification and limitations
Use the 60 ticket pages as the canonical backlog; don't put the whole handbook in AGENTS.md. Keep AGENTS.md short and link relevant sections. For large tasks create an ExecPlan with concrete milestones and proof obligations; resume from recorded state.

### Owner decision
Owner reviews before merging. Codex should not perform all tickets concurrently. Start C01 and C02 sequentially. Only independent UI and docs can run after contracts freeze.

---

## 095 | Appendix B · Daily handoff template and branch rules
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
For each session record: date; ticket; model and reasoning; branch; baseline commit; changed files; commands run with exit codes; tests not run and reason; screenshots/evidence paths; open issues; accepted/deferred status; next dependency. Use a structured markdown report under docs/handoffs/ or private issue.

### Required details
Branch pattern work/Cxx-short-name; separate review branch or worktree for critical algorithm audit; no merge if dependency gate failed. Preserve commit hashes in evidence manifest. Rebase only local private branches when safe; never force push shared branches without approval.

### Verification and limitations
Owner can delegate review to another collaborator, but keep oracle authorship and production review separated where possible. If solo, use fresh agent session and handwritten fixtures. Record human approval, not fabricated sign-off.

### Owner decision
Time planning: 3–5 hours active daily includes owner checks. Agent usage is not a fixed hours-to-token conversion. Stop after daily allowance or blocked gate; document remaining tasks rather than claim unattended completion.

---

## 096 | Appendix C · Acceptance command and release checklist
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
Target commands: npm ci; npm run lint; npm run typecheck; npm test; npm run build; npm run test:e2e; python -m pytest oracle; python -m experiments.run --config configs/smoke.json. These are target interfaces, not already-existing scripts. Create them in C02/C04/C46 and record tested platform.

### Required details
Verify clean checkout installs from lock; no secrets or private data in source; camera stop; simulated label; keyboard and resize; invalid input/import; witness exact-equivalence; repair rebuild-equivalence; commit idempotence; all metrics and denominators from real artifacts. Check SHA-256 manifest and code revision.

### Verification and limitations
Use release evidence folder: README with reproduction commands, configs, environment, raw traces (small), summary CSV, figures, screenshots and known issues. Large traces retained privately with checksum. If any core code changes after freeze, re-run affected experiments.

### Owner decision
Final owner gate: course demo approved; live camera evidence documented; privacy respected; technical claims bounded; patent decision separate. No "100% perfect" statement; list unsupported and untested configurations.

---

## 097 | Appendix D · Trace schema examples and reason codes
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
Illustrative frame: frameId=f31, sceneEpoch=12, taskEpoch=4, viewportEpoch=2, poseEpoch=9, monotonicSubmitMs=1234.5, viewport 640x480, sourceMapRef=sha256:..., complete=true. CandidateSet includes candidate IDs c1,c2, transform model=integer shift, filter=nearest, complete=true, signature=s123. Input request r9 uses normalized coordinates (0.5,0.4), action=select, policy=endpoint.

### Required details
Witness record w5: tile [16,24,24,32), targetId=A, generation=1, candidateSignature=s123, validity [1234.5,1250], dependencyKeys list, numericalPolicy=v1, status=CERTIFIED. Commit record: r9, outcome=DEFER, reason=CANDIDATE_CONFLICT, effectCount=0, decisionMs measured only if run.

### Verification and limitations
Reason vocabulary: NO_TRACKING, UNKNOWN_PRESENTATION, INVALID_COORDINATE, CANDIDATE_CONFLICT, UNSUPPORTED_GEOMETRY, EXPIRED, STALE_EPOCH, GENERATION_MISMATCH, PERMISSION_DENIED, EVENT_GAP, DEADLINE, DUPLICATE, INTERNAL_ERROR. Define accepted reason and terminal idempotence separately.

### Owner decision
Values above are schema examples, not actual telemetry. Validate finite times, generation and dimension bounds, references and version. Never include raw camera frames or personal identifiers in standard traces.

---

## 098 | Appendix E · Risk register and fallback decisions
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
R01 candidate bounds unobservable: use controlled app simulator and label live claims limited. R02 faculty rejects scope: seek approval of camera-based AR demo early. R03 poor coverage: exact point fallback and report unavoidable ambiguity. R04 exact baseline faster: drop cache advantage; retain negative result. R05 camera pose poor: use calibrated marker board, restrict geometry, report residual.

### Required details
R06 worker race: single-owner commit and signature fencing. R07 memory pressure: cap history and map resolution; report degradation. R08 usage limits: smaller sequential Codex tasks, no paid API. R09 prior art overlaps: narrow claims or stop filing. R10 data exposure: private repo, no raw imagery by default, institutional review.

### Verification and limitations
R11 false accepts: stop performance claims, minimize counterexample, correct and rerun. R12 tests unavailable: label blocked, do not fake results. R13 source package missing: reconstruct pilot only from documented specification and label as new run. R14 toolchain incompatibility: smoke before pinning, document ADR.

### Owner decision
Keep risks in docs/risks.md with owner, trigger, mitigation, evidence and status. Review daily and at D10/D21/D27/D35/D42 gates. Prioritize correctness and course feasibility over number of experiments.

---

## 099 | Appendix F · Confidential claim chart and technical-effect dossier
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
Record claim element, proposed embodiment, exact prior-art claim/paragraph, publication/priority dates, family, jurisdiction, status, similarities, differences, remaining search and evidence. Review historical UI selection, transformed hit regions, conservative visibility, kinetic certificates, pose-aware delayed decisions and dynamic AR zones.

### Required details
Evidence to collect: implementation diagrams; candidate set inclusion argument; independent oracle; dependency repair equivalence; matched end-to-end time/memory/coverage; webcam demonstration with controlled uncertainty; negative findings. Document contributors and dates. Use private repository and approved institutional disclosure path.

### Verification and limitations
Do not equate absence in preliminary search with novelty. Do not assert patent-grant probabilities or freedom to operate. India computer-related invention eligibility and ownership need professional review. VIT IP office determines funding/authorization; verify current official process before filing.

### Owner decision
Source proposals already identify substantial overlap. The patent track is conditional; patent examination, publication, funding and grant are outside the 42-day plan. A course demo should disclose only what faculty and IP office authorize.

---

## 100 | Appendix G · Source register and scope reconciliation
*PART IV / OPERATING APPENDICES — Repository-ready policy and owner review reference.*

### Primary instructions
Primary supplied sources: VeriSpan_XR_Refined_Research_Proposal(2).pdf (11 pp., 4 Dec 2026): pp. 2–7 model, implementation and experiments; pp. 9–11 candidate presentation extension. VeriSpan_XR_Research_and_Patent_Proposal(1).pdf (17 pp., 4 Dec 2026): pp. 4–8 formal model, adaptive witness and reported P0; pp. 9–16 software, research and IP gates.

### Required details
Technical links: https://www.w3.org/TR/webxr/ ; https://www.w3.org/TR/webxr-hit-test-1/ ; https://threejs.org/docs/ ; https://docs.opencv.org/ ; https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia ; https://github.com/KhronosGroup/OpenXR-Guide . These are starting implementation references; check actual version and license before installing.

### Verification and limitations
Model/workflow links checked for current selection: https://developers.openai.com/api/docs/guides/model-selection ; https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex ; https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex . Prior-art links appear in core spec 18. No exhaustive search represented.

### Owner decision
Design changes in this handbook: rename to VeriSpan-AR, mandatory camera-based demonstration, presentation uncertainty restricted to controlled app model, Sol default, 42-day plan, 60 tickets, UI spec and 7 notebooks. These are planning decisions, not executed engineering. The raw VeriSpan P0 ZIP was not available in the inspected workspace; no reproduction claimed.

---
