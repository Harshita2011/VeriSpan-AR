import {
  ImmutableFrameStore,
  buildExactConsensusPixelMap,
  type SnapshotIdentityEntry
} from "@verispan/core";
import type { CandidateSet, FrameRecord, ViewportSpec } from "@verispan/schema";

export interface SerializedSnapshotTransfer {
  readonly frame: FrameRecord;
  readonly entries: readonly SnapshotIdentityEntry[];
  readonly identitySlotsBuffer: ArrayBuffer;
  readonly depthMetersBuffer: ArrayBuffer;
}

export interface WitnessWorkerJobRequest {
  readonly kind: "BUILD_PIXEL_MAP";
  readonly jobId: string;
  readonly generation: number;
  readonly candidateSignature: string;
  readonly viewport: ViewportSpec;
  readonly candidateSet: CandidateSet;
  readonly snapshots: readonly SerializedSnapshotTransfer[];
}

export interface WitnessWorkerJobSuccess {
  readonly ok: true;
  readonly jobId: string;
  readonly generation: number;
  readonly candidateSignature: string;
  readonly viewport: ViewportSpec;
  readonly entries: readonly { id: string; generation: number }[];
  readonly acceptedSlotsBuffer: ArrayBuffer;
  readonly reasonTable: readonly string[];
  readonly reasonIndicesBuffer: ArrayBuffer;
  readonly certifiedPixels: number;
  readonly buildMs: number;
}

export interface WitnessWorkerJobError {
  readonly ok: false;
  readonly jobId: string;
  readonly generation: number;
  readonly candidateSignature: string;
  readonly detail: string;
}

export type WitnessWorkerResponse = WitnessWorkerJobSuccess | WitnessWorkerJobError;

export function executeWitnessWorkerJob(
  req: WitnessWorkerJobRequest
): { response: WitnessWorkerResponse; transferables: Transferable[] } {
  try {
    const store = new ImmutableFrameStore(Math.max(4, req.snapshots.length));
    for (const snap of req.snapshots) {
      store.submit({
        frame: snap.frame,
        entries: [...snap.entries],
        identitySlots: new Int32Array(snap.identitySlotsBuffer),
        depthMeters: new Float64Array(snap.depthMetersBuffer)
      });
    }

    const built = buildExactConsensusPixelMap(store, req.candidateSet, req.viewport);
    if (!built.ok) {
      return {
        response: {
          ok: false,
          jobId: req.jobId,
          generation: req.generation,
          candidateSignature: req.candidateSignature,
          detail: built.detail
        },
        transferables: []
      };
    }

    const acceptedCopy = new Int32Array(built.map.acceptedSlots);
    const reasonCopy = new Uint8Array(built.map.reasonIndices);
    const response: WitnessWorkerJobSuccess = {
      ok: true,
      jobId: req.jobId,
      generation: req.generation,
      candidateSignature: req.candidateSignature,
      viewport: built.map.viewport,
      entries: built.map.entries,
      acceptedSlotsBuffer: acceptedCopy.buffer,
      reasonTable: built.map.reasonTable,
      reasonIndicesBuffer: reasonCopy.buffer,
      certifiedPixels: built.map.certifiedPixels,
      buildMs: built.map.buildMs
    };
    return {
      response,
      transferables: [acceptedCopy.buffer, reasonCopy.buffer]
    };
  } catch (err) {
    return {
      response: {
        ok: false,
        jobId: req.jobId,
        generation: req.generation,
        candidateSignature: req.candidateSignature,
        detail: err instanceof Error ? err.message : "Worker compute failure"
      },
      transferables: []
    };
  }
}

// Register DedicatedWorkerGlobalScope listener when executed inside a real Web Worker
const workerScope = globalThis as unknown as {
  postMessage?: (message: unknown, transfer?: Transferable[]) => void;
  onmessage?: ((ev: MessageEvent<WitnessWorkerJobRequest>) => void) | null;
  window?: unknown;
};

if (typeof workerScope.window === "undefined" && typeof workerScope.postMessage === "function") {
  workerScope.onmessage = (event: MessageEvent<WitnessWorkerJobRequest>) => {
    const { response, transferables } = executeWitnessWorkerJob(event.data);
    workerScope.postMessage?.(response, transferables);
  };
}
