import type {
  CandidateSet,
  HalfOpenRect,
  ObjectIdentity,
  ReasonCode,
  ViewportSpec
} from "@verispan/schema";
import type { MonotonicMs } from "../geometry/time";
import {
  evaluateExactConsensusAtPixel,
  type ExactConsensusDecision
} from "../presentation/exact";
import type { ImmutableFrameStore } from "../presentation/frameStore";
import { buildExactConsensusPixelMap, queryExactConsensusPixelMap } from "../witness/pixelMap";

export interface BaselineMeasurement {
  readonly name: "exact_click" | "vectorized_grid" | "lazy_memo";
  readonly cacheBuildMs: number;
  readonly invalidationMs: number;
  readonly queryMs: number;
  readonly totalMs: number;
  readonly cachedEntries: number;
}

export interface BaselineQueryOutput {
  readonly outcome: ExactConsensusDecision["outcome"];
  readonly identity?: ObjectIdentity;
  readonly reason: ReasonCode;
}

/**
 * Exact per-click baseline (zero cache, zero invalidation cost, evaluates exact consensus on demand).
 */
export class ExactClickBaseline {
  public lastMeasurement: BaselineMeasurement = {
    name: "exact_click",
    cacheBuildMs: 0,
    invalidationMs: 0,
    queryMs: 0,
    totalMs: 0,
    cachedEntries: 0
  };

  public queryBatch(
    store: ImmutableFrameStore,
    candidateSet: CandidateSet,
    coords: ReadonlyArray<readonly [number, number]>,
    nowMs?: MonotonicMs
  ): BaselineQueryOutput[] {
    const t0 = performance.now();
    const out = coords.map(([px, py]) => {
      const res = evaluateExactConsensusAtPixel(
        store,
        candidateSet,
        px,
        py,
        nowMs !== undefined ? { nowMs } : undefined
      );
      return {
        outcome: res.outcome,
        ...(res.identity ? { identity: { id: res.identity.id, generation: res.identity.generation } } : {}),
        reason: res.reason
      };
    });
    const queryMs = Math.max(0, performance.now() - t0);
    this.lastMeasurement = {
      name: "exact_click",
      cacheBuildMs: 0,
      invalidationMs: 0,
      queryMs,
      totalMs: queryMs,
      cachedEntries: 0
    };
    return out;
  }
}

/**
 * Batched vectorized grid baseline precomputing typed arrays for every pixel (C42).
 * Rebuilds cleanly when candidateSignature changes; shares identical precision & bounds.
 */
export class VectorizedGridBaseline {
  private currentSignature: string | null = null;
  private buildMsAccum = 0;
  private invalidationMsAccum = 0;
  private cachedMap: ReturnType<typeof buildExactConsensusPixelMap> | null = null;

  public invalidate(): void {
    const t0 = performance.now();
    this.currentSignature = null;
    this.cachedMap = null;
    this.invalidationMsAccum += Math.max(0, performance.now() - t0);
  }

  public queryBatch(
    store: ImmutableFrameStore,
    candidateSet: CandidateSet,
    viewport: ViewportSpec,
    coords: ReadonlyArray<readonly [number, number]>,
    nowMs?: MonotonicMs
  ): { outputs: BaselineQueryOutput[]; measurement: BaselineMeasurement } {
    let cacheBuildMs = 0;
    const invStart = performance.now();
    if (!this.cachedMap || !this.cachedMap.ok || this.currentSignature !== candidateSet.signature) {
      const invElapsed = this.currentSignature ? Math.max(0, performance.now() - invStart) : 0;
      const b0 = performance.now();
      this.cachedMap = buildExactConsensusPixelMap(store, candidateSet, viewport, {
        ...(nowMs !== undefined ? { nowMs } : {})
      });
      this.currentSignature = candidateSet.signature;
      cacheBuildMs = Math.max(0, performance.now() - b0);
      this.buildMsAccum += cacheBuildMs;
      this.invalidationMsAccum += invElapsed;
    }

    const q0 = performance.now();
    const outputs: BaselineQueryOutput[] = coords.map(([px, py]) => {
      if (!this.cachedMap || !this.cachedMap.ok) {
        return { outcome: "DEFER", reason: this.cachedMap?.reason ?? "UNKNOWN_PRESENTATION" };
      }
      const res = queryExactConsensusPixelMap(this.cachedMap.map, px, py);
      return {
        outcome: res.outcome,
        ...(res.identity ? { identity: res.identity } : {}),
        reason: res.reason
      };
    });
    const queryMs = Math.max(0, performance.now() - q0);

    return {
      outputs,
      measurement: {
        name: "vectorized_grid",
        cacheBuildMs,
        invalidationMs: this.invalidationMsAccum,
        queryMs,
        totalMs: cacheBuildMs + queryMs,
        cachedEntries: viewport.width * viewport.height
      }
    };
  }
}

/**
 * Lazy per-point memoization baseline sharing exact signature and dirty invalidation semantics (C42).
 */
export class LazyPointMemoBaseline {
  private currentSignature: string | null = null;
  private viewport: ViewportSpec | null = null;
  private readonly memo = new Map<number, BaselineQueryOutput>();

  public get size(): number {
    return this.memo.size;
  }

  public invalidateDirtyRects(
    viewport: ViewportSpec,
    dirtyRects: readonly HalfOpenRect[],
    nextSignature: string
  ): number {
    const t0 = performance.now();
    if (
      !this.viewport ||
      this.viewport.width !== viewport.width ||
      this.viewport.height !== viewport.height
    ) {
      this.memo.clear();
      this.viewport = viewport;
      this.currentSignature = nextSignature;
      return Math.max(0, performance.now() - t0);
    }

    const width = viewport.width;
    for (const [key] of this.memo) {
      const px = key % width;
      const py = Math.floor(key / width);
      if (dirtyRects.some((r) => px >= r.x0 && px < r.x1 && py >= r.y0 && py < r.y1)) {
        this.memo.delete(key);
      }
    }
    this.currentSignature = nextSignature;
    return Math.max(0, performance.now() - t0);
  }

  public queryBatch(
    store: ImmutableFrameStore,
    candidateSet: CandidateSet,
    viewport: ViewportSpec,
    coords: ReadonlyArray<readonly [number, number]>,
    nowMs?: MonotonicMs
  ): { outputs: BaselineQueryOutput[]; measurement: BaselineMeasurement } {
    let invalidationMs = 0;
    if (
      this.currentSignature !== candidateSet.signature ||
      !this.viewport ||
      this.viewport.width !== viewport.width ||
      this.viewport.height !== viewport.height
    ) {
      const inv0 = performance.now();
      this.memo.clear();
      this.currentSignature = candidateSet.signature;
      this.viewport = viewport;
      invalidationMs = Math.max(0, performance.now() - inv0);
    }

    const q0 = performance.now();
    const outputs: BaselineQueryOutput[] = [];
    for (const [px, py] of coords) {
      const key = py * viewport.width + px;
      let hit = this.memo.get(key);
      if (!hit) {
        const res = evaluateExactConsensusAtPixel(
          store,
          candidateSet,
          px,
          py,
          nowMs !== undefined ? { nowMs } : undefined
        );
        hit = {
          outcome: res.outcome,
          ...(res.identity ? { identity: { id: res.identity.id, generation: res.identity.generation } } : {}),
          reason: res.reason
        };
        if (px >= 0 && px < viewport.width && py >= 0 && py < viewport.height) {
          this.memo.set(key, hit);
        }
      }
      outputs.push(hit);
    }
    const queryMs = Math.max(0, performance.now() - q0);

    return {
      outputs,
      measurement: {
        name: "lazy_memo",
        cacheBuildMs: 0,
        invalidationMs,
        queryMs,
        totalMs: invalidationMs + queryMs,
        cachedEntries: this.memo.size
      }
    };
  }
}
