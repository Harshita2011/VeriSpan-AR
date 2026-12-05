# CONFIDENTIAL — Draft Invention Disclosure Summary (`C59`)

> **RESTRICTED INTERNAL IP DOCUMENT (`docs/ip/`).** Requires owner review and institutional VIT IP Cell clearance prior to any external filing or disclosure.

- **Invention Title:** Frame-Aware Multi-Candidate Presentation Witness and Atomic Commit Gating for Camera-Based Augmented Reality Interaction
- **Project Codename:** VeriSpan-AR
- **Institution:** VIT Vellore · School of Computer Science and Engineering (SCOPE) · CSI4005

---

## 1. Technical Problem Solved
In consumer RGB camera AR interfaces, asynchronous rendering latency, discrete frame drops, planar marker jitter, and dynamic virtual/physical blockers create transient discrepancies between the displayed pixel an operator targets and the active geometry committed by downstream logic. Naive single-frame raycasting or pixel ID buffers commit wrong actions (`1.41%` overall and `5.82%` on occluded interior targets in held-out benchmark `heldout_v1`).

## 2. Core Disclosed Technical Mechanisms
1. **Conservative Presentation Candidate Set & Completeness Gate (`packages/core/src/presentation/exact.ts`):** Requires universal identity+generation agreement across declared discrete shifts/delays/filters and fails closed (`DEFER: UNKNOWN_PRESENTATION`) on any missing candidate or boundary sample.
2. **Outward-Rounded Source-Footprint Quadtree Witness (`geometry/footprint.ts`, `witness/{tile,tree,repair}.ts`):** Subdivides only ambiguous regions, caches sub-tile spatial invariance certificates with incremental subtree repair (`dirty.ts`), and enforces deadline-guarded exact fallback.
3. **Synchronous Single Commit Owner + Generation-Fenced Worker Precomputation (`commit/store.ts`, `commit/workerProtocol.ts`):** Enforces request-ID terminal idempotence, 4D epoch (`scene`, `task`, `viewport`, `pose`) gating, and stale async result rejection.
4. **Restricted Continuous Transient-Occlusion Certificate (`witness/interval.ts`, `oracle/continuous.py`):** Evaluates piecewise-linear blocker intersections via exact breakpoint partitioning to reject transient A-B-A occlusion missed by endpoint sampling.

## 3. Verified Local Evidence Artifacts
- Held-out evaluation: `evidence/heldout/heldout_v1/` (`5,760` attempts, `0` wrong accepts under exact consensus vs `81` under nominal).
- Correctness & repair gates: [docs/gates/g1-g2.md](../gates/g1-g2.md), [docs/gates/mvp.md](../gates/mvp.md), [docs/gates/g3-g4.md](../gates/g3-g4.md), [docs/gates/research.md](../gates/research.md).
- Contributors & code provenance tracked in local git history (`2bfcfd0`, `7f8beff`, working tree `C10`–`C60`).
