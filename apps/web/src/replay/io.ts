import {
  SCHEMA_VERSION,
  parseAndValidateJson,
  serializeValidatedJson,
  validateTraceEvent,
  validateTraceManifest,
  validateTraceStream,
  type TraceEvent,
  type TraceManifest
} from "@verispan/schema";

export const DEFAULT_MAX_REPLAY_BYTES = 2 * 1024 * 1024; // 2 MiB safety cap

export interface ReplayImportSuccess {
  readonly ok: true;
  readonly manifest: TraceManifest | null;
  readonly events: readonly TraceEvent[];
  readonly byteSize: number;
  readonly rawImagesExcluded: true;
}

export interface ReplayImportFailure {
  readonly ok: false;
  readonly errorCode:
    | "SIZE_LIMIT_EXCEEDED"
    | "EMPTY_INPUT"
    | "MALFORMED_JSON"
    | "SCHEMA_INVALID"
    | "RAW_IMAGE_FORBIDDEN";
  readonly message: string;
  readonly lineNumber?: number;
}

export type ReplayImportResult = ReplayImportSuccess | ReplayImportFailure;

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function importReplayJsonl(params: {
  eventsJsonl: string;
  manifestJson?: string;
  maxBytes?: number;
  allowRawImages?: boolean;
}): ReplayImportResult {
  const maxBytes = params.maxBytes ?? DEFAULT_MAX_REPLAY_BYTES;
  const totalBytes =
    utf8ByteLength(params.eventsJsonl) +
    (params.manifestJson ? utf8ByteLength(params.manifestJson) : 0);

  if (totalBytes > maxBytes) {
    return {
      ok: false,
      errorCode: "SIZE_LIMIT_EXCEEDED",
      message: `Replay payload (${totalBytes} bytes) exceeds maximum limit (${maxBytes} bytes).`
    };
  }

  let parsedManifest: TraceManifest | null = null;
  if (params.manifestJson && params.manifestJson.trim().length > 0) {
    const manifestCheck = parseAndValidateJson(params.manifestJson, validateTraceManifest);
    if (!manifestCheck.ok) {
      const first = manifestCheck.issues[0];
      return {
        ok: false,
        errorCode: first?.code === "MALFORMED_JSON" ? "MALFORMED_JSON" : "SCHEMA_INVALID",
        message: `Manifest invalid: ${first?.path ?? ""} ${first?.message ?? "validation failed"}`.trim()
      };
    }
    if (manifestCheck.value.rawImageryIncluded && !params.allowRawImages) {
      return {
        ok: false,
        errorCode: "RAW_IMAGE_FORBIDDEN",
        message: "Raw camera images are excluded by default under privacy policy."
      };
    }
    parsedManifest = manifestCheck.value;
  }

  const lines = params.eventsJsonl
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      ok: false,
      errorCode: "EMPTY_INPUT",
      message: "Replay JSONL contains zero trace events."
    };
  }

  const rawEvents: TraceEvent[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const lineResult = parseAndValidateJson(lines[i]!, validateTraceEvent);
    if (!lineResult.ok) {
      const first = lineResult.issues[0];
      return {
        ok: false,
        errorCode: first?.code === "MALFORMED_JSON" ? "MALFORMED_JSON" : "SCHEMA_INVALID",
        lineNumber: i + 1,
        message: `Line ${i + 1}: ${first?.code ?? "INVALID"} (${first?.path ?? ""} ${first?.message ?? ""})`.trim()
      };
    }
    rawEvents.push(lineResult.value);
  }

  const streamCheck = validateTraceStream(rawEvents);
  if (!streamCheck.ok) {
    const first = streamCheck.issues[0];
    return {
      ok: false,
      errorCode: "SCHEMA_INVALID",
      message: `Stream validation failed: ${first?.path ?? ""} ${first?.message ?? "invalid trace stream"}`.trim()
    };
  }

  return {
    ok: true,
    manifest: parsedManifest,
    events: streamCheck.value,
    byteSize: totalBytes,
    rawImagesExcluded: true
  };
}

export function exportReplayJsonl(params: {
  manifest: TraceManifest;
  events: readonly TraceEvent[];
}): { readonly manifestJson: string; readonly eventsJsonl: string } {
  const safeManifest: TraceManifest = {
    ...params.manifest,
    rawImageryIncluded: false
  };
  const manifestJson = serializeValidatedJson(safeManifest, validateTraceManifest);
  const streamCheck = validateTraceStream(params.events);
  if (!streamCheck.ok) {
    const first = streamCheck.issues[0];
    throw new Error(`Invalid trace stream for export: ${first?.message ?? "unknown"}`);
  }
  const eventsJsonl = streamCheck.value
    .map((evt) => serializeValidatedJson(evt, validateTraceEvent))
    .join("\n");

  return { manifestJson, eventsJsonl };
}

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

export function buildSampleReplayBundle(): {
  readonly manifest: TraceManifest;
  readonly events: readonly TraceEvent[];
} {
  const viewport = { width: 320, height: 180, dpr: 1 };
  const events: TraceEvent[] = [
    {
      schemaVersion: SCHEMA_VERSION,
      eventId: "evt-f1",
      monotonicMs: 0,
      type: "frame_submit",
      payload: {
        schemaVersion: SCHEMA_VERSION,
        sessionId: "replay-aba-sample",
        frameId: "f-1",
        sceneEpoch: 1,
        taskEpoch: 1,
        viewportEpoch: 1,
        poseEpoch: 1,
        monotonicSubmitMs: 0,
        viewport,
        projection: IDENTITY_MATRIX,
        view: IDENTITY_MATRIX,
        sourceIdentityMapRef: "snapshot:f-1:id",
        depthRef: "snapshot:f-1:depth",
        geometryRef: "snapshot:f-1:geom",
        complete: true,
        trackingValid: true,
        calibrationMode: "simulated"
      }
    },
    {
      schemaVersion: SCHEMA_VERSION,
      eventId: "evt-cset-1",
      monotonicMs: 16,
      type: "candidate_set",
      payload: {
        schemaVersion: SCHEMA_VERSION,
        signature: "cset-replay-1",
        sceneEpoch: 1,
        taskEpoch: 1,
        viewportEpoch: 1,
        poseEpoch: 1,
        complete: true,
        uncertaintyModel: "controlled_discrete",
        candidates: [
          {
            candidateId: "cand-0",
            sourceFrameIds: ["f-1"],
            transformModel: { kind: "integer_shift", dx: 0, dy: 0 },
            filterSupport: { kind: "nearest", radiusPx: 0 },
            clippingRect: { x0: 0, y0: 0, x1: 320, y1: 180 },
            viewport,
            timingWindowMs: { startMs: 0, endMs: 50 },
            layerOrder: ["assembly", "guard"],
            complete: true,
            provenance: "replay"
          },
          {
            candidateId: "cand-shift",
            sourceFrameIds: ["f-1"],
            transformModel: { kind: "integer_shift", dx: 2, dy: 0 },
            filterSupport: { kind: "nearest", radiusPx: 0 },
            clippingRect: { x0: 0, y0: 0, x1: 320, y1: 180 },
            viewport,
            timingWindowMs: { startMs: 0, endMs: 50 },
            layerOrder: ["assembly", "guard"],
            complete: true,
            provenance: "replay"
          }
        ]
      }
    },
    {
      schemaVersion: SCHEMA_VERSION,
      eventId: "evt-req-1",
      monotonicMs: 24,
      type: "input_request",
      payload: {
        schemaVersion: SCHEMA_VERSION,
        requestId: "req-replay-1",
        candidateSignature: "cset-replay-1",
        frameId: "f-1",
        coordinate: { kind: "pixel", x: 120.5, y: 90.5 },
        action: "select",
        policy: "witness",
        sceneEpoch: 1,
        taskEpoch: 1,
        viewportEpoch: 1,
        poseEpoch: 1,
        monotonicEventMs: 24
      }
    },
    {
      schemaVersion: SCHEMA_VERSION,
      eventId: "evt-commit-1",
      monotonicMs: 25,
      type: "commit_result",
      payload: {
        schemaVersion: SCHEMA_VERSION,
        requestId: "req-replay-1",
        outcome: "DEFER",
        reason: "CANDIDATE_CONFLICT",
        effectCount: 0,
        idempotentReplay: false,
        originalOutcome: "DEFER",
        candidateSignature: "cset-replay-1",
        decisionMs: 1,
        recordedAtMs: 25
      }
    }
  ];

  const manifest: TraceManifest = {
    schemaVersion: SCHEMA_VERSION,
    sessionId: "replay-aba-sample",
    mode: "deterministic_replay",
    evidenceLevel: "tested_synthetic",
    exploratoryOrHeldout: "exploratory",
    createdAtIso: "2026-12-05T00:00:00Z",
    rawImageryIncluded: false,
    eventCount: events.length,
    objects: [
      { id: "part-alpha", generation: 1, eligible: true, category: "SELECTABLE" },
      { id: "blocker-shield", generation: 1, eligible: false, category: "BLOCKER" }
    ]
  };

  return { manifest, events };
}
