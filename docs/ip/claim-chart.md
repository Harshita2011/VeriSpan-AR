# CONFIDENTIAL — Preliminary Prior-Art Comparison & Claim Mapping (`C58`)

> **CONFIDENTIALITY NOTICE:** Strictly restricted internal draft (`docs/ip/`). Do NOT commit to a public repository, publish in preprints, or file external disclosures without explicit owner and institutional IP office authorization. **Not a legal patentability or Freedom-to-Operate (FTO) opinion.**

---

## 1. System Invention Elements Mapped
- **Element E1 (Presentation-Ambiguity Consensus Gate):** Rather than picking on a single nominal/latest render frame, VeriSpan-AR constructs an explicit declared `CandidateSet` (discrete shifts, delayed source frames, filter support) and requires universal agreement on both eligible target identity and generation (`objId#gen`) across every candidate sample (`exact.ts`), failing closed (`DEFER: CANDIDATE_CONFLICT` / `UNKNOWN_PRESENTATION`) on incomplete candidate sets or conflict.
- **Element E2 (Outward-Rounded Inverse Footprint & Sound Source-Map Lattice):** Computes conservative integer source footprints with explicit outward rounding (`encloseBoundsOutward`) across fractional translations and filter support radii, combining samples via an associative/commutative lattice (`SELECTABLE(id,gen) | BACKGROUND | BLOCKER | HOLE | MIXED | UNKNOWN`) forbidding majority voting (`footprint.ts`, `identity.ts`).
- **Element E3 (Adaptive Quadtree Witness + Fenced Exact Fallback):** Materializes tile witnesses (`CERTIFIED` / `AMBIGUOUS` / `UNKNOWN`) recursively only over ambiguous sub-regions with explicit per-query validity windows and budget deadlines (`DEADLINE` / `EXPIRED`), preserving exact-baseline equivalence where time budgets permit (`tree.ts`).
- **Element E4 (Single Synchronous Commit Owner + Worker Generation Fencing):** Separates read-only Web Worker spatial map precomputation from a single synchronous state commit owner enforcing terminal request-ID idempotence, multi-epoch fencing (`scene`, `task`, `viewport`, `pose`), monotonic event ordering (`EVENT_GAP`), and worker job/signature fencing (`store.ts`, `workerProtocol.ts`).
- **Element E5 (Restricted Continuous Interval Transient Blocker Certificate):** Distinguishes endpoint agreement from continuous interval consensus under piecewise-linear blocker sweeps using exact rational breakpoints and selective sub-tile certification vs whole-object invalidation (`interval.ts`, `oracle/continuous.py`).

---

## 2. Preliminary Prior-Art Differentiation Matrix (Technical Effect Summary)

| Prior-Art Family | Historical Approach | Nearest Overlap with VeriSpan-AR | Technical Distinction & Measured Effect |
| :--- | :--- | :--- | :--- |
| **F1: Standard Raycast / ID-Buffer Picking** (OpenGL/Three.js picking, WebXR hit-test) | Samples single point on latest submitted buffer/frame without presentation uncertainty bounds. | Both map display `(x, y)` to object ID + depth. | Single-frame picking mis-commits across frame shifts/occluders (`81 / 5,760` held-out wrong accepts vs `0 / 5,760` under VeriSpan-AR exact consensus; `p = 0.003906`). |
| **F2: Pose Prediction / Kalman Smoothing** (ARCore/ARKit/VIO Kalman filters) | Extrapolates future pose to minimize latency; treats predicted pose as deterministic for UI hit-testing. | Both address motion/latency lag in camera AR. | Smoothing alone yields a point estimate with no soundness guarantee against discrete presentation ambiguity or unmodeled frame drop; VeriSpan-AR gates commits on declared candidate agreement + epoch fencing. |
| **F3: Spatial Quadtrees / Bounding Volume Hierarchies** | Accelerates geometric containment / ray intersection for static or per-frame geometry. | Uses hierarchical 2D spatial subdivision. | VeriSpan-AR's quadtree certifies **multi-candidate presentation invariance** (`F_p(Q)` outward source hulls across candidate sets) and preserves exact fallback equivalence without assuming static single-frame topology. |
| **F4: Dynamic Hit Zones / Dwell Confirmation** | Expands/hystersizes target hitboxes or delays selection by fixed timer dwell `Δt`. | Reduces accidental jitter taps. | Fixed dwell/hysteresis still permits wrong selection under transient A-B-A blockers (`oracle/continuous.py` & `N05`) or stale worker arrivals; VeriSpan-AR separates continuous interval certificates (`E5`) and synchronous worker/epoch fencing (`E4`). |

---

## 3. Required Next IP Actions
1. Formal counsel/VIT IP cell prior-art patent database search (USPTO / EPO / WIPO / IEEE / ACM) — see companion search log (`docs/ip/search-log.md`).
2. Professional claim drafting and FTO review before any academic preprint or external demo release.
