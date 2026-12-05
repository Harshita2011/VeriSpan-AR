# VeriSpan-AR Conditional Correctness Proof & Counterexamples (C26)

> **Scope Notice:** Soundness proved here is **conditional in-model correctness** under explicitly declared candidate presentation uncertainty, finite supported transforms, and local virtual-state commit semantics. It is **not** a physical-world safety certification or a guarantee against unmodeled physical occluders.

## 1. Proof Obligations
Let $e$ be a user interaction request evaluated against candidate presentation set $P(e)$ and immutable frame store $\mathcal{F}$:

1. **O1 · Candidate Inclusion:** The realized presentation $p^* \in P(e)$ and $P(e).\text{complete} = \text{true}$, and every source frame referenced by $p \in P(e)$ is present, complete, and unexpired in $\mathcal{F}$.
2. **O2 · Conservative Source Enclosure:** For any display region $Q = [x_0, x_1) \times [y_0, y_1)$ and candidate $p \in P(e)$ with supported translation $(dx, dy)$ and filter radius $r \ge 0$, the integer source rectangle
   $$F_p(Q) = [\lfloor x_0 - dx - r \rfloor,\ \lceil x_1 - dx + r \rceil) \times [\lfloor y_0 - dy - r \rfloor,\ \lceil y_1 - dy + r \rceil)$$
   encloses every source pixel whose unit square $[s_x, s_x+1) \times [s_y, s_y+1)$ intersects the inverse continuous support of any point $(x, y) \in Q$. Unsupported transforms (e.g., rotations/projective warps) fail closed.
3. **O3 · Correct Source Identity & Eligibility:** Every sample in $F_p(Q)$ must have `category == SELECTABLE`, `eligible == true`, active task permission (`taskPermissions[id] !== false`), and identical `(id, generation)` across all $p \in P(e)$. `BLOCKER`, `BACKGROUND`, `HOLE`, `MIXED`, `UNKNOWN`, and depth ties fail closed and never receive majority vote.
4. **O4 · Complete Signature & Epoch Binding:** Witness reuse requires exact match on `candidateSignature`, epoch invariants, and non-expired `validityWindowMs`.
5. **O5 · Atomic Single-Owner Commit:** Only the synchronous state owner (`packages/core/src/commit/`) may authorize and apply mutations, enforcing current object existence, generation, permissions, and `requestId` terminal idempotence.

## 2. Theorem (Sufficient Soundness of Certified Tile Witnesses)
Under Obligations **O1–O5**, if a witness for tile $Q$ has `status = CERTIFIED` with identity $(id, g)$ and `(qx, qy)` satisfies $qx + 0.5 \in [x_0, x_1), qy + 0.5 \in [y_0, y_1)$, then for **every** candidate $p \in P(e)$ (and in particular $p^* \in P(e)$), every contributing source pixel in $F_p(\{q\}) \subseteq F_p(Q)$ carries eligible identity $(id, g)$. Thus `queryAdaptiveWitnessTree` never accepts an identity different from exact candidate agreement or realized presentation truth.

*Note on necessity:* The condition is **sufficient, not necessary**; an `AMBIGUOUS` tile (e.g. straddling an object boundary or using coarse tiles) may still contain interior points where exact point fallback accepts safely.

## 3. Minimized Adversarial Counterexamples (Why Each Obligation Is Mandatory)
See [fixtures/adversarial/c26_counterexamples.json](../../fixtures/adversarial/c26_counterexamples.json):
- **CE-01 (Missing Candidate / Violation of O1):** Omitting realized candidate $dx = +1$ causes an unguarded query at boundary $x = 2$ to accept `part-a` while realized presentation renders `part-b`. Setting `complete = false` forces `DEFER (UNKNOWN_PRESENTATION)`.
- **CE-02 (Inward Rounding / Violation of O2):** Under fractional translation $dx = +0.25$ at pixel $x = 3$, true source support spans $[2.75, 3.75)$ covering source pixels $2$ (`BLOCKER`) and $3$ (`part-a`). Inward rounding ($\lceil 2.75 \rceil = 3$) would skip pixel $2$ and wrongly accept `part-a`; outward rounding (`encloseBoundsOutward`) yields $[2, 4)$ and safely defers.
- **CE-03 (Mixed Identity Majority Vote / Violation of O3):** Candidates yielding `{A#1, A#1, B#1}` or `{A#1, A#2}` fail consensus (`CANDIDATE_CONFLICT` / `MIXED`) rather than accepting plurality `A#1`.
