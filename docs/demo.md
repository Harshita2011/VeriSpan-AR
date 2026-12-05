# VeriSpan-AR Course Demo Script (`C59` · VIT Vellore CSI4005)

## 1. Local Offline Startup (Zero External Services)
```pwsh
npm run build
npm --prefix apps/web run preview -- --host 127.0.0.1 --port 4179
```
Open `http://127.0.0.1:4179` in Chromium/Chrome. *(For real webcam testing in `/studio`, print `ARUCO_MIP_36h12` ID `7` directly from the UI drawer and follow [`docs/checklists/camera-manual.md`](checklists/camera-manual.md).)*

---

## 2. Guided Demonstration Walkthrough (~5 Minutes)
1. **Safety-First Privacy & Loss Behavior (`/studio`):**
   - Point out `LIVE CAMERA · IDLE` — camera never starts automatically.
   - Click **Test Marker #7** -> `Anchor: TRACKED (Epoch 1)` appears with projected controls (`ctrl-confirm`, `ctrl-inspect`).
   - Click **Simulate Loss** -> virtual controls vanish immediately (`NO_TRACKING`). Click **Test Marker #7** again -> `poseEpoch` increments to `2` (`TRACKED (Epoch 2)`), proving stale Epoch-1 selections are blocked (`STALE_EPOCH`).
2. **A-B-A Presentation Ambiguity & Witness Overlay (`/lab`):**
   - Switch to **Research Lab** (`SIMULATED · NO ORACLE LEAKAGE`).
   - Step timeline to **F3 (Blocker Peak)** (`Step 3 / 5 (600 ms)`):
     - Under `Latest Frame` policy: accepts a naive guess without knowing the display frame shifted or occluded.
     - Under `Adaptive Witness + Fallback` (`±2 px`, `1 frame` delay): safely returns `DEFER: CANDIDATE_CONFLICT`, while `WitnessOverlay` marks amber hatched `AMBIGUOUS` boundary tiles vs solid teal `CERTIFIED` interior regions and **Inspector** exposes candidate signature, dependency keys, and tile provenance.
   - Switch scene selector from **Assembly (A-B-A)** to **Dense Shelving (3x4)** (`Seed 201`) to demonstrate closely packed selectable targets and gantry occluders.
3. **Offline Deterministic JSONL Replay (`/replay`):**
   - Open **Replay Studio** -> click **Load Sample A-B-A Trace** -> inspect schema-validated event timeline (`rawImageryIncluded: false`) and export/re-import round-trip.
4. **Measured Integrity & Held-Out Summary (`/benchmarks` & Offline Notebooks):**
   - Confirm `/benchmarks` shows honest empty state unless real verified artifacts are loaded (no fake charts).
   - Present [`evidence/notebooks/n07_heldout_effects.png`](../evidence/notebooks/n07_heldout_effects.png): across `5,760` frozen held-out attempts (`8` seeds), `Latest` mis-accepted `81` times (`1.41%`; `67/1152` on occluded interiors), while `Exact Consensus` achieved **`0 / 5,760` wrong accepts** (`p = 0.003906`).
   - **Disclose honest limitations cleanly:** sparse single-click queries (`1`–`40` queries) are faster uncached than building full witness trees (`N04` negative speedup regime), and physical laptop webcam testing remains an explicit manual hardware check.
