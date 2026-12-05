import { describe, expect, it } from "vitest";
import {
  estimateBreakEvenQueries,
  selectRepairExecutionStrategy
} from "./strategy";

describe("C43 Repair Strategy & Amortization Policy", () => {
  it("keeps semantics invariant and switches across EXACT_CLICK, INCREMENTAL_REPAIR, and FULL_REBUILD cleanly", () => {
    // Low query count -> uncached exact-click beats paying cache build overhead
    const lowQuery = selectRepairExecutionStrategy({
      hasPriorCache: true,
      dirtyFraction: 0.05,
      globalInvalidated: false,
      expectedQueriesUntilNextUpdate: 1,
      candidateCount: 3
    });
    expect(lowQuery.mode).toBe("EXACT_CLICK");

    // Moderate/high query count with small dirty fraction and valid prior cache -> incremental repair wins
    const lowDirtyManyQueries = selectRepairExecutionStrategy({
      hasPriorCache: true,
      dirtyFraction: 0.05,
      globalInvalidated: false,
      expectedQueriesUntilNextUpdate: 40,
      candidateCount: 3
    });
    expect(lowDirtyManyQueries.mode).toBe("INCREMENTAL_REPAIR");

    // Global invalidation with high query load -> full rebuild
    const globalHighLoad = selectRepairExecutionStrategy({
      hasPriorCache: true,
      dirtyFraction: 0.5,
      globalInvalidated: true,
      expectedQueriesUntilNextUpdate: 40,
      candidateCount: 3
    });
    expect(globalHighLoad.mode).toBe("FULL_REBUILD");

    // Case ce <= cw NEVER chooses paid cache
    const negativeSpread = selectRepairExecutionStrategy(
      {
        hasPriorCache: true,
        dirtyFraction: 0.02,
        globalInvalidated: false,
        expectedQueriesUntilNextUpdate: 100,
        candidateCount: 1
      },
      {
        buildCostMs: 3.0,
        maintenanceBaseMs: 0.1,
        maintenanceSlopeMs: 2.0,
        exactQueryCostMs: 0.01,
        cachedQueryCostMs: 0.02,
        hysteresisRatio: 1.05
      }
    );
    expect(negativeSpread.mode).toBe("EXACT_CLICK");
    expect(estimateBreakEvenQueries(3.0, 0.18, 0.015)).toBeGreaterThan(10);
  });
});
