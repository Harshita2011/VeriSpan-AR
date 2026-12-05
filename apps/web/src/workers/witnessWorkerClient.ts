import {
  BoundedCacheBudget,
  WorkerJobFence,
  asMonotonicMs,
  type CacheBudgetStats,
  type ImmutableFrameStore
} from "@verispan/core";
import type { CandidateSet, ReasonCode, ViewportSpec } from "@verispan/schema";
import {
  executeWitnessWorkerJob,
  type SerializedSnapshotTransfer,
  type WitnessWorkerJobRequest,
  type WitnessWorkerJobSuccess,
  type WitnessWorkerResponse
} from "./witnessWorker";

export interface FencedWorkerMapEntry {
  readonly candidateSignature: string;
  readonly generation: number;
  readonly viewport: ViewportSpec;
  readonly acceptedSlots: Int32Array;
  readonly entries: readonly { id: string; generation: number }[];
  readonly reasonTable: readonly ReasonCode[];
  readonly reasonIndices: Uint8Array;
  readonly queueWaitMs: number;
  readonly workerComputeMs: number;
}

export interface WorkerClientTelemetry {
  readonly generation: number;
  readonly activeQueueDepth: number;
  readonly droppedStaleCount: number;
  readonly crashResetCount: number;
  readonly lastQueueWaitMs: number;
  readonly lastWorkerComputeMs: number;
  readonly budget: CacheBudgetStats;
}

export type WorkerTransport = {
  postJob: (req: WitnessWorkerJobRequest, transferables: Transferable[]) => Promise<WitnessWorkerResponse>;
  terminate: () => void;
};

/**
 * Bounded Web Worker coordinator fenced by WorkerJobFence + candidateSignature (C44).
 * Cancels/discards superseded outputs, bounds queue & typed-array memory budget, and handles
 * worker crashes gracefully without corrupting commit state.
 */
export class FencedWitnessWorkerClient {
  private readonly fence = new WorkerJobFence();
  private readonly budget: BoundedCacheBudget<FencedWorkerMapEntry>;
  private transport: WorkerTransport | null = null;
  private activeQueueDepth = 0;
  private droppedStaleCount = 0;
  private crashResetCount = 0;
  private lastQueueWaitMs = 0;
  private lastWorkerComputeMs = 0;
  private generation = 0;

  public constructor(options?: {
    readonly maxEntries?: number;
    readonly maxMemoryBytes?: number;
    readonly maxQueueDepth?: number;
    readonly transport?: WorkerTransport;
  }) {
    this.budget = new BoundedCacheBudget<FencedWorkerMapEntry>({
      ...(options?.maxEntries !== undefined ? { maxEntries: options.maxEntries } : {}),
      ...(options?.maxMemoryBytes !== undefined ? { maxMemoryBytes: options.maxMemoryBytes } : {}),
      ...(options?.maxQueueDepth !== undefined ? { maxQueueDepth: options.maxQueueDepth } : {})
    });
    if (options?.transport) {
      this.transport = options.transport;
    }
  }

  public getCached(candidateSignature: string, nowMs: number): FencedWorkerMapEntry | undefined {
    return this.budget.get(candidateSignature, nowMs);
  }

  public invalidateAll(): void {
    this.generation += 1;
    this.fence.invalidateActive("STALE_EPOCH");
    this.budget.clear();
  }

  public handleContextLost(): void {
    this.crashResetCount += 1;
    this.invalidateAll();
    this.transport?.terminate();
    this.transport = null;
    this.activeQueueDepth = 0;
  }

  public async computeMapFenced(params: {
    store: ImmutableFrameStore;
    candidateSet: CandidateSet;
    viewport: ViewportSpec;
    nowMs: number;
    timeoutMs?: number;
  }): Promise<
    | { ok: true; entry: FencedWorkerMapEntry; fromCache: boolean }
    | { ok: false; reason: "SUPERSESSION_DROPPED" | "QUEUE_FULL" | "WORKER_FAILED"; detail: string }
  > {
    const cached = this.budget.get(params.candidateSet.signature, params.nowMs);
    if (cached && cached.viewport.width === params.viewport.width && cached.viewport.height === params.viewport.height) {
      return { ok: true, entry: cached, fromCache: true };
    }

    if (this.activeQueueDepth >= this.budget.maxQueueDepth) {
      this.budget.recordQueueDrop(1);
      return {
        ok: false,
        reason: "QUEUE_FULL",
        detail: `Worker queue depth reached limit (${this.budget.maxQueueDepth})`
      };
    }

    this.generation += 1;
    const gen = this.generation;
    const ticket = this.fence.issueJob({
      inputSignature: params.candidateSet.signature,
      sceneEpoch: params.candidateSet.sceneEpoch,
      viewportEpoch: params.candidateSet.viewportEpoch,
      issuedAtMs: params.nowMs,
      timeoutMs: params.timeoutMs ?? 500
    });

    const monoRes = asMonotonicMs(params.nowMs);
    const monoMs = monoRes.ok ? monoRes.value : undefined;

    const seenFrameIds = new Set<string>();
    const snapshots: SerializedSnapshotTransfer[] = [];
    const reqTransfers: Transferable[] = [];

    for (const c of params.candidateSet.candidates) {
      for (const fid of c.sourceFrameIds) {
        if (seenFrameIds.has(fid)) continue;
        seenFrameIds.add(fid);
        const got = params.store.get(fid, monoMs);
        if (!got.ok) continue;
        const idCopy = new Int32Array(got.snapshot.identitySlots);
        const depthCopy = new Float64Array(got.snapshot.depthMeters);
        snapshots.push({
          frame: got.snapshot.frame,
          entries: got.snapshot.entries,
          identitySlotsBuffer: idCopy.buffer,
          depthMetersBuffer: depthCopy.buffer
        });
        reqTransfers.push(idCopy.buffer, depthCopy.buffer);
      }
    }

    const req: WitnessWorkerJobRequest = {
      kind: "BUILD_PIXEL_MAP",
      jobId: ticket.workerJobId,
      generation: gen,
      candidateSignature: params.candidateSet.signature,
      viewport: params.viewport,
      candidateSet: params.candidateSet,
      snapshots
    };

    this.activeQueueDepth += 1;
    const tEnqueue = performance.now();

    try {
      let response: WitnessWorkerResponse;
      if (this.transport) {
        response = await this.transport.postJob(req, reqTransfers);
      } else {
        response = executeWitnessWorkerJob(req).response;
      }
      const totalElapsed = Math.max(0, performance.now() - tEnqueue);

      const gate = this.fence.receiveResult(
        {
          workerJobId: response.jobId,
          inputSignature: response.candidateSignature,
          sceneEpoch: params.candidateSet.sceneEpoch,
          viewportEpoch: params.candidateSet.viewportEpoch,
          payload: response
        },
        params.nowMs,
        {
          sceneEpoch: params.candidateSet.sceneEpoch,
          viewportEpoch: params.candidateSet.viewportEpoch
        }
      );

      if (!gate.accepted) {
        this.droppedStaleCount += 1;
        return {
          ok: false,
          reason: "SUPERSESSION_DROPPED",
          detail: `Discarded stale worker result (${gate.reason})`
        };
      }

      if (!response.ok) {
        return { ok: false, reason: "WORKER_FAILED", detail: response.detail };
      }

      const okResp: WitnessWorkerJobSuccess = response;
      const acceptedSlots = new Int32Array(okResp.acceptedSlotsBuffer);
      const reasonIndices = new Uint8Array(okResp.reasonIndicesBuffer);
      const byteSize = acceptedSlots.byteLength + reasonIndices.byteLength;

      this.lastWorkerComputeMs = okResp.buildMs;
      this.lastQueueWaitMs = Math.max(0, totalElapsed - okResp.buildMs);

      const entry: FencedWorkerMapEntry = {
        candidateSignature: okResp.candidateSignature,
        generation: okResp.generation,
        viewport: okResp.viewport,
        acceptedSlots,
        entries: okResp.entries,
        reasonTable: okResp.reasonTable as ReasonCode[],
        reasonIndices,
        queueWaitMs: this.lastQueueWaitMs,
        workerComputeMs: this.lastWorkerComputeMs
      };

      this.budget.put(okResp.candidateSignature, entry, byteSize, params.nowMs);
      return { ok: true, entry, fromCache: false };
    } catch (err) {
      this.crashResetCount += 1;
      return {
        ok: false,
        reason: "WORKER_FAILED",
        detail: err instanceof Error ? err.message : "Worker transport threw"
      };
    } finally {
      this.activeQueueDepth = Math.max(0, this.activeQueueDepth - 1);
    }
  }

  public getTelemetry(): WorkerClientTelemetry {
    return {
      generation: this.generation,
      activeQueueDepth: this.activeQueueDepth,
      droppedStaleCount: this.droppedStaleCount,
      crashResetCount: this.crashResetCount,
      lastQueueWaitMs: this.lastQueueWaitMs,
      lastWorkerComputeMs: this.lastWorkerComputeMs,
      budget: this.budget.getStats()
    };
  }
}
