# Gate 4 Review — D21 Integrated MVP Gate (`C33`–`C38`)

- **Gate:** Gate 4 (`D21 Integrated MVP`)
- **Milestone / Tickets Covered:** `C33`–`C38` (integrating Gate 1–3 foundations `C01`–`C32`)
- **Status:** `PASS` (Synthetic + Browser E2E + Python Oracle; **physical webcam smoke remains manual owner check**)

---

## 1. Integrated Workflow Verification
1. **Witness Overlay & Keyboard Inspector (`C33`):**
   - `WitnessOverlay.tsx` + `witnessHelpers.ts` render disjoint quadtree leaves over Lab viewports with distinct SVG hatch/border patterns (`CERTIFIED`, `AMBIGUOUS`, `UNKNOWN`, `INVALIDATED`), pointer-events pass-through (`pointer-events: none`), explicit `"Witnesses only (not user intent)"` label, and resize invalidation detection (`ResizeObserver`).
   - `Inspector.tsx` displays decision outcome/reason, candidate signature, candidate provenance, dependency keys, validity windows, and arrow-key tile navigation (`apps/web/src/ui/witnessOverlay.test.ts`: `1/1`, Playwright desktop E2E pointer-through + resize invalidation verified).
2. **Offline Replay Import/Export & Validation (`C34`):**
   - `apps/web/src/replay/io.ts` + `Replay.tsx` validate JSONL event streams (`frame_submit`, `candidate_set`, `input_request`, `commit_result`, etc.) and `TraceManifest` strictly against `@verispan/schema` `1.0.0` (`rawImageryIncluded: false` enforced by default, 2 MiB size cap, line-numbered malformed JSON & unknown-event rejection, `io.test.ts`: `2/2`, Playwright `/replay` load verified).
3. **Dense Shelving Scene (`C35`):**
   - `fixtures/scenes/shelving.json` + `apps/web/src/render/shelving.ts` implement 3×4 closely packed `SELECTABLE` shelf bins, divider and dual moving `BLOCKER` arms with deterministic PRNG seeds (`[201, 202, 203]`) and disjoint held-out seeds (`[301, 302, 303, 304]`) distinct from assembly seeds (`shelving.test.ts`: `2/2`, Playwright `/lab` scene switch verified).
4. **Live Adapter Candidate Bounds (`C36`):**
   - `apps/web/src/ar/candidateBuilder.ts` maintains bounded `ImmutableFrameStore` frame history in `StudioViewport.tsx`, annotates live uncalibrated bounds as `experimental_live` (`app_submit_time_not_photon_presentation`), defers on tracking loss (`NO_TRACKING`) or missing bounds (`UNKNOWN_PRESENTATION`), and retains injected shift/delay truth inside `controlled_discrete` candidate sets (`candidateBuilder.test.ts`: `2/2`).
5. **Accessibility & Responsive QA (`C37`):**
   - `docs/accessibility.md`, `apps/web/src/styles/app.css` (`@media (prefers-reduced-motion: reduce)`, `@media (forced-colors: active)`, skip link, focus rings, non-color badges/patterns), verified across `1440x900`, `720x450` (200% zoom equivalent), and `390x844` dark mobile viewports with zero horizontal overflow and zero uncaught page errors.

---

## 2. Verified Gate 4 Execution Results
Executed after final UI/code edits (`task-863`, all exit code `0`):
- `npm run check:env` -> `PASS`
- `npm run lint` (`eslint . --max-warnings=0`) -> exit `0`
- `npm run typecheck` -> exit `0` (`@verispan/schema`, `@verispan/core`, `@verispan/web`)
- `npm test` -> exit `0` (`8` schema + `33` core + `23` web = `64/64` Vitest tests)
- `npm run build` (`vite build`) -> exit `0` (`75 modules`)
- `npm run test:e2e` -> exit `0` (`2/2` Playwright specs across desktop, 200% zoom, and mobile)
- `npm run verify:ci` -> exit `0` (`PASS`)
- `.\.venv\Scripts\python.exe -m pytest oracle -v` -> exit `0` (`7/7` tests)

---

## 3. Core Interface Freeze & Physical Hardware Disclosure
- **Public core exports frozen for Gate 5+:** `packages/core/src/{geometry,presentation,witness,commit,index}.ts` and `packages/schema/src/` v`1.0.0`.
- **Physical Webcam Disclosure:** Real physical laptop webcam AR marker detection and manual contrast/screen-reader walkthrough remain pending owner execution (`docs/checklists/camera-manual.md`); no physical AR claim is made from mocked/synthetic frame tests.
- **Gate Decision:** **PASS (Unlocked: Gate 5 `C39`–`C45`)**.
