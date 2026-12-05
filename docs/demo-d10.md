# VeriSpan-AR — D10 Demo Acceptance & Review (C18)

- **Milestone:** Gate 2 / Working Day 10 Demo (`C07`–`C18`)
- **Date:** 2026-12-05
- **Evidence Level:** `tested_synthetic` + `tested_browser` (Playwright Chromium + Vitest + Pytest); physical webcam live check remains **manual-pending** per [docs/checklists/camera-manual.md](checklists/camera-manual.md).

## 1. Implemented Capabilities Demonstrated at D10
1. **Studio (`/studio`) — Marker-Anchored AR Controls (`C09`–`C12`, `C15`):**
   - Camera never auto-starts; explicit permission lifecycle (`idle` / `requesting` / `active` / `denied` / `unavailable` / `stopped`) with track cleanup on `Stop` and route navigation.
   - Planar `ARUCO_MIP_36h12` marker `#7` detection (`js-aruco2@2.0.0`), `approximate` vs `calibrated` intrinsics separation, two marker-relative virtual controls (`ctrl-confirm`, `ctrl-inspect`), `poseEpoch` increment on reacquisition, stale-epoch blocking (`STALE_EPOCH`), and live `DecisionCard` + `InspectorPanel` updates.
2. **Research Lab (`/lab`) — Simulated Deterministic Replay (`C07`, `C08`, `C13`, `C14`, `C16`, `C17`):**
   - Prominent `SIMULATED · NO ORACLE LEAKAGE` banner; procedural Three.js `assembly-v1` scene (`part-alpha`, `part-beta`, `blocker-shield`, `panel-workcell`).
   - Configurable `seed`, `shiftRadiusPx` (`0`, `±1`, `±2 px`), `delayFrames` (`0`, `1`, `2`), and `policy` (`exact`, `historical`, `latest`) with deterministic `Timeline` playback (`F1`–`F5`).
   - Isolated `ImmutableFrameStore` snapshots and candidate-only engine evaluation; realized oracle label displayed strictly post-evaluation.
   - Exhaustive 1D presentation simulator suite (`882` cases, `0` consensus wrong accepts).

## 2. D10 Acceptance Checklist
| Check | Status | Evidence |
| :--- | :--- | :--- |
| Clean lint, typecheck, and production build | **PASS** | `npm run lint`, `npm run typecheck`, `npm run build` (`exit 0`) |
| Core & Web unit/property suites (`C03`–`C16`) | **PASS** | `npm test` (`42/42` Vitest tests across `schema`, `core`, `web`) |
| Headless browser E2E (`1440x900`, `390x844`, Studio + Lab) | **PASS** | `npm run test:e2e` (`2/2` Playwright tests, `0` uncaught errors) |
| Visual screenshots inspected | **PASS** | `test-results/c12-studio-anchored-1440x900.png`, `test-results/c17-lab-playback-1440x900.png`, `test-results/c06-mobile-390x844.png` |
| Python oracle smoke check | **PASS** | `pwsh -File scripts/check-env.ps1` (`1 passed`) |
| Live physical RGB webcam & printed marker check | **PENDING MANUAL** | [docs/checklists/camera-manual.md](checklists/camera-manual.md) (requires owner laptop webcam run; not fabricated from mocks) |
| Faculty / owner course scope confirmation | **PENDING OWNER** | Required before expanding beyond desktop webcam + virtual-only selection |
