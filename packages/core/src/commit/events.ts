import type { NonAcceptReasonCode } from "@verispan/schema";

export interface SequencedEvent<T> {
  readonly sequence: number;
  readonly monotonicMs: number;
  readonly payload: T;
}

export interface EventIngestResult<T> {
  readonly accepted: boolean;
  readonly completePrefixSeq: number;
  readonly readyBatch: readonly SequencedEvent<T>[];
  readonly hasGap: boolean;
  readonly reason?: NonAcceptReasonCode;
}

/**
 * Maintains an ordered event stream with strict contiguous prefix cutoff and bounded
 * out-of-order tail buffer (C28, S14). Reordered events wait until gaps close or fail closed.
 */
export class OrderedEventQueue<T> {
  private readonly maxTailSize: number;
  private readonly maxGapWaitMs: number;
  private expectedNextSeq = 1;
  private oldestPendingArrivalMs: number | null = null;
  private readonly pending = new Map<number, SequencedEvent<T>>();

  public constructor(maxTailSize = 64, maxGapWaitMs = 250) {
    if (!Number.isInteger(maxTailSize) || maxTailSize <= 0) {
      throw new RangeError(`maxTailSize must be > 0, got ${maxTailSize}`);
    }
    if (!Number.isFinite(maxGapWaitMs) || maxGapWaitMs < 0) {
      throw new RangeError(`maxGapWaitMs must be >= 0, got ${maxGapWaitMs}`);
    }
    this.maxTailSize = maxTailSize;
    this.maxGapWaitMs = maxGapWaitMs;
  }

  public getCompletePrefixCutoff(): number {
    return this.expectedNextSeq - 1;
  }

  public pendingTailCount(): number {
    return this.pending.size;
  }

  public hasPendingGap(nowMs?: number): { readonly hasGap: boolean; readonly reason?: NonAcceptReasonCode } {
    if (this.pending.size === 0) {
      return { hasGap: false };
    }
    if (
      nowMs !== undefined &&
      this.oldestPendingArrivalMs !== null &&
      nowMs - this.oldestPendingArrivalMs > this.maxGapWaitMs
    ) {
      return { hasGap: true, reason: "DEADLINE" };
    }
    return { hasGap: true, reason: "EVENT_GAP" };
  }

  public ingest(event: SequencedEvent<T>, arrivalNowMs = event.monotonicMs): EventIngestResult<T> {
    if (!Number.isInteger(event.sequence) || event.sequence <= 0) {
      return {
        accepted: false,
        completePrefixSeq: this.getCompletePrefixCutoff(),
        readyBatch: [],
        hasGap: this.pending.size > 0,
        reason: "INVALID_COORDINATE"
      };
    }

    if (event.sequence < this.expectedNextSeq || this.pending.has(event.sequence)) {
      return {
        accepted: false,
        completePrefixSeq: this.getCompletePrefixCutoff(),
        readyBatch: [],
        hasGap: this.pending.size > 0,
        reason: "DUPLICATE"
      };
    }

    if (event.sequence > this.expectedNextSeq && this.pending.size >= this.maxTailSize) {
      return {
        accepted: false,
        completePrefixSeq: this.getCompletePrefixCutoff(),
        readyBatch: [],
        hasGap: true,
        reason: "EVENT_GAP"
      };
    }

    this.pending.set(event.sequence, event);
    if (event.sequence > this.expectedNextSeq && this.oldestPendingArrivalMs === null) {
      this.oldestPendingArrivalMs = arrivalNowMs;
    }

    const readyBatch: SequencedEvent<T>[] = [];
    while (this.pending.has(this.expectedNextSeq)) {
      const next = this.pending.get(this.expectedNextSeq)!;
      this.pending.delete(this.expectedNextSeq);
      readyBatch.push(next);
      this.expectedNextSeq += 1;
    }

    if (this.pending.size === 0) {
      this.oldestPendingArrivalMs = null;
    }

    const gapStatus = this.hasPendingGap(arrivalNowMs);
    return {
      accepted: true,
      completePrefixSeq: this.getCompletePrefixCutoff(),
      readyBatch,
      hasGap: gapStatus.hasGap,
      ...(gapStatus.reason ? { reason: gapStatus.reason } : {})
    };
  }
}
