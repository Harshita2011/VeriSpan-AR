import type { NonAcceptReasonCode } from "@verispan/schema";

export interface WorkerJobTicket {
  readonly workerJobId: string;
  readonly inputSignature: string;
  readonly sceneEpoch: number;
  readonly viewportEpoch: number;
  readonly issuedAtMs: number;
  readonly deadlineMs: number;
}

export interface WorkerComputationMessage<TResult> {
  readonly workerJobId: string;
  readonly inputSignature: string;
  readonly sceneEpoch: number;
  readonly viewportEpoch: number;
  readonly payload: TResult;
}

export type WorkerFenceOutcome<TResult> =
  | { readonly accepted: true; readonly payload: TResult }
  | { readonly accepted: false; readonly status: "DISCARDED_STALE"; readonly reason: NonAcceptReasonCode };

/**
 * Fences asynchronous Web Worker computations by immutable job ID, input signature,
 * epochs, and explicit wait deadline (C28, S04, S14). Workers never mutate commit state.
 */
export class WorkerJobFence {
  private activeTicket: WorkerJobTicket | null = null;
  private jobSeq = 0;

  public issueJob(params: {
    readonly inputSignature: string;
    readonly sceneEpoch: number;
    readonly viewportEpoch: number;
    readonly issuedAtMs: number;
    readonly timeoutMs: number;
  }): WorkerJobTicket {
    this.jobSeq += 1;
    const ticket: WorkerJobTicket = {
      workerJobId: `wj-${this.jobSeq}`,
      inputSignature: params.inputSignature,
      sceneEpoch: params.sceneEpoch,
      viewportEpoch: params.viewportEpoch,
      issuedAtMs: params.issuedAtMs,
      deadlineMs: params.issuedAtMs + params.timeoutMs
    };
    this.activeTicket = ticket;
    return ticket;
  }

  public invalidateActive(reason: NonAcceptReasonCode = "STALE_EPOCH"): NonAcceptReasonCode {
    this.activeTicket = null;
    return reason;
  }

  public getActiveTicket(): WorkerJobTicket | null {
    return this.activeTicket;
  }

  public receiveResult<TResult>(
    message: WorkerComputationMessage<TResult>,
    nowMs: number,
    currentEpochs: { readonly sceneEpoch: number; readonly viewportEpoch: number }
  ): WorkerFenceOutcome<TResult> {
    const active = this.activeTicket;
    if (!active) {
      return { accepted: false, status: "DISCARDED_STALE", reason: "STALE_EPOCH" };
    }
    if (message.workerJobId !== active.workerJobId) {
      return { accepted: false, status: "DISCARDED_STALE", reason: "STALE_EPOCH" };
    }
    if (
      message.inputSignature !== active.inputSignature ||
      message.sceneEpoch !== currentEpochs.sceneEpoch ||
      message.viewportEpoch !== currentEpochs.viewportEpoch ||
      message.sceneEpoch !== active.sceneEpoch ||
      message.viewportEpoch !== active.viewportEpoch
    ) {
      return { accepted: false, status: "DISCARDED_STALE", reason: "STALE_EPOCH" };
    }
    if (nowMs > active.deadlineMs) {
      this.activeTicket = null;
      return { accepted: false, status: "DISCARDED_STALE", reason: "DEADLINE" };
    }

    this.activeTicket = null;
    return { accepted: true, payload: message.payload };
  }
}
