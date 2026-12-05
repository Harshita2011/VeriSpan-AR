# AGENTS.md — VeriSpan-AR Agent Governance

## 1. Project Identity
- **Project:** VeriSpan-AR (*Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality*)
- **Institution:** VIT Vellore · School of Computer Science and Engineering (SCOPE) · CSI4005 Augmented and Virtual Reality
- **Authoritative Specification:** [`docs/MASTER_PLAN.md`](docs/MASTER_PLAN.md) (exact copy of [`VeriSpan-AR_Codex_Master_Plan.md`](VeriSpan-AR_Codex_Master_Plan.md))
- **Execution Tracker:** [`PLANS.md`](PLANS.md)

Read `AGENTS.md`, `PLANS.md`, and the relevant sections of `docs/MASTER_PLAN.md` before starting any ticket.

## 2. Ticket Execution & Governance Rules
1. **One gated ticket at a time:** Execute only the assigned ticket (`C01`–`C60`). Do not jump ahead or auto-execute downstream tickets. Parallel work is permitted only after shared contracts (`C03`) freeze and only on disjoint files.
2. **Preserve repository boundaries:** Inspect git root, branch, and remote visibility before making changes. Never change branches, merge, rebase shared branches, or push to any remote without explicit owner authorization.
3. **No unrelated refactoring:** Keep diffs strictly scoped to the current ticket. Preserve existing files and unrelated documentation.
4. **No silent architecture or assumption changes:** Any change to coordinate conventions, numerical rounding policies, candidate uncertainty bounds, witness soundness conditions, or stack choices requires an Architecture Decision Record (ADR) in `docs/adr/` and owner review.
5. **No unverified dependency changes:** Do not add or upgrade packages without compatibility justification and a local smoke check. Never upgrade dependencies during frozen benchmark runs.
6. **Independent verification for correctness-critical tickets:** Geometry, oracle, concurrency/commit, repair, and audit tickets (`C05`, `C08`, `C10`, `C11`, `C13`, `C16`, `C19`–`C32`, `C38`–`C45`, `C49`, `C51`, `C53`, `C55`, `C56`, `C58`, `C60`) require independent checks (handwritten fixtures, differential tests against the Python oracle, or fresh-session review).

## 3. Architectural Separation Invariants
Maintain strict one-way boundaries (see `docs/MASTER_PLAN.md` §007 / S04):
- **One-way dependency:** `apps/web` -> `packages/core` -> `packages/schema`.
- **Pure core:** `packages/core` MUST NOT import React, Three.js, DOM APIs, or browser `MediaDevices`.
- **Independent oracle:** `oracle/` (Python) MUST NOT import `packages/core` or duplicate production witness caches or geometry transforms. It parses schema-compatible traces/fixtures and computes independent ground-truth labels via direct enumeration and exact/rational inequalities.
- **No oracle leakage:** Realized simulator truth MUST remain invisible to the decision engine until post-run evaluation.
- **Single commit owner:** Only the synchronous state owner in `packages/core/src/commit/` may authorize and apply virtual-object state mutations. Web Workers may compute masks/maps only and must be fenced by immutable input signatures.

## 4. Hardware, Runtime, and Cost Constraints
- Must run on an ordinary laptop with CPU, integrated graphics (where available), an ordinary RGB webcam, local storage, and free/open-source software.
- **Forbidden dependencies:** VR/AR headsets, LiDAR/depth sensors, specialized tracking hardware, dedicated GPUs, paid APIs, cloud services, ML model training, purchased datasets, and mandatory subscriptions.
- Runtime requires no external server, analytics, or upload endpoints. Deterministic replay must work offline with zero camera permissions.

## 5. Research Integrity & Evidence Rules
- **Never fabricate** experimental results, accuracy numbers, speedups, timings, test outputs, publication references, or patent novelty conclusions.
- Label all capabilities using explicit evidence states: `Proposed`, `Implemented`, `Tested`, `Experimentally validated`, or `Blocked`.
- Distinguish simulated presentation uncertainty from actual measured display behavior, and distinguish synthetic/mocked camera tests from real physical webcam tests.
- Never alter frozen held-out configs or exclude negative results/adverse strata. Never claim that finite passing tests prove universal or physical-world safety.

## 6. Confidentiality & Intellectual Property
- Keep the repository **private**. Never create a public repository, push to an unverified remote, upload confidential files to external services, or submit preprints/patents without explicit owner and institutional IP authorization.
- Never commit credentials, `.env` files, raw camera recordings, personal identifiers, or private datasets.
- Confidential patent/IP analysis (`docs/patent/`, `docs/ip/`) remains strictly separated from public-facing documentation.

## 7. Mandatory Ticket Handoff Format
Every ticket completion report and `PLANS.md` update MUST record:
1. Actual shell commands executed and their exact exit codes.
2. Complete list of created/modified files.
3. Verification outcomes and evidence paths (explicitly marking any skipped/blocked checks and why).
4. Repository visibility/security check status.
5. Ticket status (`PASS`, `PARTIAL`, or `BLOCKED`), unresolved issues, and the next gated ticket.
