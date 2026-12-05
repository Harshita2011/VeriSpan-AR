export type RepairExecutionMode =
  | "EXACT_CLICK"
  | "INCREMENTAL_REPAIR"
  | "FULL_REBUILD";

export interface CostModelProfile {
  /** Measured or calibrated one-time tree build cost B (ms). */
  readonly buildCostMs: number;
  /** Measured base bookkeeping overhead per incremental update (ms). */
  readonly maintenanceBaseMs: number;
  /** Marginal repair cost slope scaled by dirty fraction (ms at dirtyFraction=1). */
  readonly maintenanceSlopeMs: number;
  /** Per-query cost under uncached exact evaluation c_e (ms). */
  readonly exactQueryCostMs: number;
  /** Per-query cost under cached witness tree lookup c_w (ms). */
  readonly cachedQueryCostMs: number;
  /** Safety margin before preferring incremental repair over exact-per-click or full rebuild. */
  readonly hysteresisRatio: number;
}

export interface StrategySelectionInput {
  readonly hasPriorCache: boolean;
  readonly dirtyFraction: number;
  readonly globalInvalidated: boolean;
  readonly expectedQueriesUntilNextUpdate: number;
  readonly candidateCount: number;
}

export interface StrategySelectionDecision {
  readonly mode: RepairExecutionMode;
  readonly estimatedExactTotalMs: number;
  readonly estimatedIncrementalTotalMs: number;
  readonly estimatedFullRebuildTotalMs: number;
  readonly reason: string;
}

export const DEFAULT_PILOT_COST_PROFILE: CostModelProfile = {
  buildCostMs: 2.8,
  maintenanceBaseMs: 0.15,
  maintenanceSlopeMs: 2.9,
  exactQueryCostMs: 0.18,
  cachedQueryCostMs: 0.015,
  hysteresisRatio: 1.05
};

/**
 * Selects between exact per-click evaluation, incremental subtree repair, and full rebuild (C43).
 * Amortizes maintenance cost M(d) and query delta (c_e - c_w) * Q; never alters decision semantics.
 */
export function selectRepairExecutionStrategy(
  input: StrategySelectionInput,
  profile: CostModelProfile = DEFAULT_PILOT_COST_PROFILE
): StrategySelectionDecision {
  const q = Math.max(0, input.expectedQueriesUntilNextUpdate);
  const kFactor = Math.max(1, input.candidateCount) / 3;
  const ce = Math.max(0, profile.exactQueryCostMs * kFactor);
  const cw = Math.max(0, profile.cachedQueryCostMs);

  const estimatedExactTotalMs = q * ce;
  const fullUpdateCost = profile.buildCostMs * kFactor;
  const estimatedFullRebuildTotalMs = fullUpdateCost + q * cw;

  const dirty = Math.min(1, Math.max(0, input.dirtyFraction));
  const maintenanceCost =
    profile.maintenanceBaseMs + dirty * profile.maintenanceSlopeMs * kFactor;
  const estimatedIncrementalTotalMs =
    input.hasPriorCache && !input.globalInvalidated
      ? maintenanceCost + q * cw
      : Number.POSITIVE_INFINITY;

  // If cached lookup provides zero per-query advantage (ce <= cw), never pay cache maintenance.
  if (ce <= cw || q === 0) {
    return {
      mode: "EXACT_CLICK",
      estimatedExactTotalMs,
      estimatedIncrementalTotalMs,
      estimatedFullRebuildTotalMs,
      reason:
        ce <= cw
          ? "exact query cost <= cached lookup cost (no amortization benefit)"
          : "zero queries expected before next update"
    };
  }

  // Incremental repair is feasible only with an intact prior tree and bounded dirty fraction
  if (
    input.hasPriorCache &&
    !input.globalInvalidated &&
    estimatedIncrementalTotalMs * profile.hysteresisRatio <= estimatedExactTotalMs &&
    estimatedIncrementalTotalMs <= estimatedFullRebuildTotalMs
  ) {
    return {
      mode: "INCREMENTAL_REPAIR",
      estimatedExactTotalMs,
      estimatedIncrementalTotalMs,
      estimatedFullRebuildTotalMs,
      reason: "incremental repair beats both exact-click and full rebuild under expected query load"
    };
  }

  if (estimatedFullRebuildTotalMs * profile.hysteresisRatio <= estimatedExactTotalMs) {
    return {
      mode: "FULL_REBUILD",
      estimatedExactTotalMs,
      estimatedIncrementalTotalMs,
      estimatedFullRebuildTotalMs,
      reason: input.globalInvalidated
        ? "global invalidation requires full rebuild (amortized over queries)"
        : "dirty fraction favors full rebuild over incremental maintenance"
    };
  }

  return {
    mode: "EXACT_CLICK",
    estimatedExactTotalMs,
    estimatedIncrementalTotalMs,
    estimatedFullRebuildTotalMs,
    reason: "query load below crossover threshold; uncached exact evaluation is cheaper"
  };
}

/**
 * Estimates the break-even query count Q* where full rebuild amortizes over exact-per-click.
 */
export function estimateBreakEvenQueries(
  buildMs: number,
  exactQueryMs: number,
  cachedQueryMs: number
): number {
  const perQuerySaving = exactQueryMs - cachedQueryMs;
  if (perQuerySaving <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(1, Math.ceil(buildMs / perQuerySaving));
}
