import { describe, expect, it } from "vitest";
import { combineSourceIdentities, evaluateSourceCellEligibility } from "./identity";

describe("C22 Eligibility & Source-Map Semantics", () => {
  it("handles all source identity categories and keeps eligibility separate from visibility", () => {
    expect(
      evaluateSourceCellEligibility({
        category: "SELECTABLE",
        id: "part-a",
        generation: 1,
        eligible: true
      })
    ).toEqual({
      eligible: true,
      category: "SELECTABLE",
      identity: { id: "part-a", generation: 1 }
    });

    // Blocker stays BLOCKER, never mapped to BACKGROUND
    const blk = evaluateSourceCellEligibility({
      category: "BLOCKER",
      id: "guard",
      generation: 1,
      eligible: false
    });
    expect(blk).toEqual({
      eligible: false,
      category: "BLOCKER",
      reason: "CANDIDATE_CONFLICT"
    });

    // Background, hole, mixed, unknown
    expect(evaluateSourceCellEligibility({ category: "BACKGROUND" })).toEqual({
      eligible: false,
      category: "BACKGROUND",
      reason: "CANDIDATE_CONFLICT"
    });
    expect(evaluateSourceCellEligibility({ category: "HOLE" })).toEqual({
      eligible: false,
      category: "HOLE",
      reason: "UNKNOWN_PRESENTATION"
    });
    expect(evaluateSourceCellEligibility({ category: "MIXED" })).toEqual({
      eligible: false,
      category: "MIXED",
      reason: "UNKNOWN_PRESENTATION"
    });
    expect(evaluateSourceCellEligibility({ category: "UNKNOWN" })).toEqual({
      eligible: false,
      category: "UNKNOWN",
      reason: "UNKNOWN_PRESENTATION"
    });

    // Stale action permission & generation mismatch
    expect(
      evaluateSourceCellEligibility(
        { category: "SELECTABLE", id: "part-a", generation: 1, eligible: true },
        { "part-a": false }
      )
    ).toEqual({
      eligible: false,
      category: "SELECTABLE",
      reason: "PERMISSION_DENIED"
    });

    expect(
      evaluateSourceCellEligibility(
        { category: "SELECTABLE", id: "part-a", generation: 2, eligible: true },
        undefined,
        { id: "part-a", generation: 1 }
      )
    ).toEqual({
      eligible: false,
      category: "SELECTABLE",
      reason: "GENERATION_MISMATCH"
    });
  });

  it("never grants MIXED majority vote when combining distinct identities", () => {
    const same = combineSourceIdentities(
      { id: "A", generation: 1, category: "SELECTABLE" },
      { id: "A", generation: 1, category: "SELECTABLE" }
    );
    expect(same.status).toBe("SAME");

    const diffGen = combineSourceIdentities(
      { id: "A", generation: 1, category: "SELECTABLE" },
      { id: "A", generation: 2, category: "SELECTABLE" }
    );
    expect(diffGen).toEqual({ status: "CONFLICT", category: "MIXED" });

    const withBlocker = combineSourceIdentities(
      { id: "A", generation: 1, category: "SELECTABLE" },
      { id: "blk", generation: 1, category: "BLOCKER" }
    );
    expect(withBlocker).toEqual({ status: "CONFLICT", category: "BLOCKER" });
  });
});
