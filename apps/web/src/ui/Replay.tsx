import { useEffect, useState, type ChangeEvent } from "react";
import type { TraceEvent, TraceManifest } from "@verispan/schema";
import {
  buildSampleReplayBundle,
  exportReplayJsonl,
  importReplayJsonl
} from "../replay/io";
import { DecisionCard, type UiDecisionSummary } from "./DecisionCard";
import { Timeline, type TimelineStepMarker } from "./Timeline";
import { EmptyState, ModeBadge } from "./components/StatusPrimitives";

function summarizeReplayStep(
  events: readonly TraceEvent[],
  index: number,
  manifest: TraceManifest | null
): UiDecisionSummary {
  const evt = events[index];
  if (!evt) {
    return {
      outcome: "IDLE",
      reason: "IDLE",
      sourceMode: "SIMULATED",
      frameId: null,
      poseEpoch: null,
      candidateCount: 0,
      targetId: null,
      generation: null,
      coordinateLabel: "—",
      detail: "No replay event selected."
    };
  }

  let frameId: string | null = null;
  let poseEpoch: number | null = null;
  let sceneEpoch = 1;
  let taskEpoch = 1;
  let viewportEpoch = 1;
  let candidateCount = 0;
  let coordLabel = "—";
  let candidateSig = "—";
  let provenance: string[] = [];

  for (let i = 0; i <= index; i += 1) {
    const item = events[i]!;
    if (item.type === "frame_submit") {
      frameId = item.payload.frameId;
      poseEpoch = item.payload.poseEpoch;
      sceneEpoch = item.payload.sceneEpoch;
      taskEpoch = item.payload.taskEpoch;
      viewportEpoch = item.payload.viewportEpoch;
    } else if (item.type === "candidate_set") {
      candidateCount = item.payload.candidates.length;
      candidateSig = item.payload.signature;
      provenance = Array.from(
        new Set(item.payload.candidates.map((c) => `${c.candidateId}:${c.provenance}`))
      );
    } else if (item.type === "input_request") {
      coordLabel = `${item.payload.coordinate.kind}(${item.payload.coordinate.x.toFixed(1)}, ${item.payload.coordinate.y.toFixed(1)})`;
    }
  }

  if (evt.type === "commit_result") {
    return {
      outcome: evt.payload.outcome,
      reason: evt.payload.reason,
      sourceMode: "SIMULATED",
      frameId,
      poseEpoch,
      candidateCount,
      targetId: evt.payload.appliedIdentity?.id ?? null,
      generation: evt.payload.appliedIdentity?.generation ?? null,
      coordinateLabel: coordLabel,
      detail: `Replay commit_result for ${evt.payload.requestId} (effects=${evt.payload.effectCount}, idempotent=${String(evt.payload.idempotentReplay)}).`,
      witness: {
        witnessCount: 0,
        certifiedCount: 0,
        ambiguousCount: 0,
        unknownCount: 0,
        candidateSignature: evt.payload.candidateSignature,
        candidateProvenance: provenance,
        dependencyKeys: [`epochs:${sceneEpoch}:${taskEpoch}:${viewportEpoch}:${poseEpoch ?? 1}`],
        activeLeaf: null,
        leaves: []
      }
    };
  }

  return {
    outcome: "IDLE",
    reason: "IDLE",
    sourceMode: "SIMULATED",
    frameId,
    poseEpoch,
    candidateCount,
    targetId: null,
    generation: null,
    coordinateLabel: coordLabel,
    detail: `Replay event [${evt.eventId}] (${evt.type}) from session ${manifest?.sessionId ?? "unmanifested"} at ${evt.monotonicMs} ms.`,
    witness: {
      witnessCount: 0,
      certifiedCount: 0,
      ambiguousCount: 0,
      unknownCount: 0,
      candidateSignature: candidateSig,
      candidateProvenance: provenance,
      dependencyKeys: [],
      activeLeaf: null,
      leaves: []
    }
  };
}

export function Replay({
  onDecisionUpdate
}: {
  onDecisionUpdate?: (decision: UiDecisionSummary) => void;
}) {
  const [manifest, setManifest] = useState<TraceManifest | null>(null);
  const [events, setEvents] = useState<readonly TraceEvent[]>([]);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [playing, setPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.5 | 1 | 2>(1);
  const [eventFilter, setEventFilter] = useState<"all" | "commits" | "defers">("all");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const visibleIndices = events
    .map((evt, idx) => ({ evt, idx }))
    .filter(({ evt }) => {
      if (eventFilter === "all") return true;
      if (eventFilter === "commits") return evt.type === "commit_result";
      return evt.type === "commit_result" && evt.payload.outcome !== "ACCEPT";
    })
    .map(({ idx }) => idx);

  const safeStepIndex =
    visibleIndices.length === 0
      ? 0
      : visibleIndices.includes(stepIndex)
        ? stepIndex
        : visibleIndices[0]!;

  const activeDecision = summarizeReplayStep(events, safeStepIndex, manifest);

  useEffect(() => {
    if (events.length > 0) {
      onDecisionUpdate?.(summarizeReplayStep(events, safeStepIndex, manifest));
    }
  }, [events, manifest, onDecisionUpdate, safeStepIndex]);

  useEffect(() => {
    if (!playing || visibleIndices.length <= 1) return;
    const intervalMs = Math.round(650 / speedMultiplier);
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        const currentPos = visibleIndices.indexOf(prev);
        if (currentPos < 0 || currentPos >= visibleIndices.length - 1) {
          setPlaying(false);
          return visibleIndices[visibleIndices.length - 1] ?? prev;
        }
        return visibleIndices[currentPos + 1]!;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, speedMultiplier, visibleIndices]);

  const loadSample = () => {
    const sample = buildSampleReplayBundle();
    const exported = exportReplayJsonl(sample);
    const validated = importReplayJsonl(exported);
    if (!validated.ok) {
      setErrorMessage(validated.message);
      return;
    }
    setErrorMessage(null);
    setManifest(validated.manifest);
    setEvents(validated.events);
    setStepIndex(validated.events.length - 1);
    setExportStatus("Loaded validated A-B-A sample trace (raw images excluded).");
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage(`File size (${file.size} bytes) exceeds 2 MiB safety cap.`);
      return;
    }
    const text = await file.text();
    const res = importReplayJsonl({ eventsJsonl: text });
    if (!res.ok) {
      setErrorMessage(`${res.errorCode}: ${res.message}`);
      return;
    }
    setErrorMessage(null);
    setManifest(res.manifest);
    setEvents(res.events);
    setStepIndex(0);
    setExportStatus(`Imported ${res.events.length} validated events (${res.byteSize} bytes).`);
  };

  const handleExport = () => {
    if (events.length === 0 || !manifest) return;
    const bundle = exportReplayJsonl({ manifest, events });
    const blob = new Blob([bundle.eventsJsonl + "\n"], { type: "application/x-ndjson" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${manifest.sessionId}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus(`Exported ${events.length} events (${bundle.eventsJsonl.length} chars JSONL, rawImageryIncluded=false).`);
  };

  const visibleSteps: readonly TimelineStepMarker[] = visibleIndices.map((origIdx, displayIdx) => {
    const evt = events[origIdx]!;
    return {
      index: displayIdx,
      monotonicMs: evt.monotonicMs,
      label: `${evt.type} (#${origIdx + 1})`,
      hasCommit: evt.type === "commit_result"
    };
  });

  const activeDisplayIndex = Math.max(0, visibleIndices.indexOf(safeStepIndex));

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="panel-card control-strip" role="toolbar" aria-label="Replay JSONL controls">
        <ModeBadge label="REPLAY · OFFLINE · NO CAMERA" tone="teal" />
        <button type="button" className="btn btn--primary" onClick={loadSample}>
          Load Sample A-B-A Trace
        </button>
        <label className="btn" style={{ cursor: "pointer" }}>
          <span>Import Trace JSONL</span>
          <input
            type="file"
            accept=".jsonl,.txt,.ndjson"
            onChange={(e) => {
              void handleFileChange(e);
            }}
            style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}
          />
        </label>
        <button
          type="button"
          className="btn"
          onClick={handleExport}
          disabled={events.length === 0 || !manifest}
        >
          Export Validated JSONL
        </button>
      </div>

      {errorMessage && (
        <div className="panel-card" role="alert" style={{ borderColor: "var(--status-red)" }}>
          <strong>Replay Validation Error:</strong> {errorMessage}
        </div>
      )}

      {exportStatus && (
        <div className="panel-card" role="status">
          <span className="muted-note">{exportStatus}</span>
        </div>
      )}

      {events.length === 0 ? (
        <div className="viewport-frame">
          <EmptyState
            title="Replay Studio · Offline Trace Mode"
            description="Import a schema-validated .jsonl trace archive or load the built-in A-B-A sample trace. Raw camera images are excluded by default."
            actionLabel="Load Built-In A-B-A Trace"
            onAction={loadSample}
          />
        </div>
      ) : (
        <>
          <div className="panel-card">
            <h2 style={{ margin: "0 0 8px 0", fontSize: "15px" }}>
              Trace Provenance & Manifest
            </h2>
            <dl className="kv-list">
              <dt>Session / Mode</dt>
              <dd>
                {manifest?.sessionId ?? "unmanifested"} / {manifest?.mode ?? "replay"}
              </dd>
              <dt>Partition / Evidence</dt>
              <dd>
                {manifest?.exploratoryOrHeldout ?? "—"} / {manifest?.evidenceLevel ?? "tested_synthetic"}
              </dd>
              <dt>Raw Camera Images</dt>
              <dd>Excluded (immutable snapshot refs only)</dd>
              <dt>Validated Events</dt>
              <dd>{events.length}</dd>
            </dl>
          </div>

          <div className="panel-card" style={{ display: "grid", gap: "12px" }}>
            <div className="control-strip" style={{ justifyContent: "space-between" }}>
              <div className="control-strip" role="group" aria-label="Filter trace events">
                <button
                  type="button"
                  className={eventFilter === "all" ? "btn btn--primary" : "btn"}
                  onClick={() => setEventFilter("all")}
                  style={{ minHeight: "34px", fontSize: "12px" }}
                >
                  All Events ({events.length})
                </button>
                <button
                  type="button"
                  className={eventFilter === "commits" ? "btn btn--primary" : "btn"}
                  onClick={() => setEventFilter("commits")}
                  style={{ minHeight: "34px", fontSize: "12px" }}
                >
                  Commits Only
                </button>
                <button
                  type="button"
                  className={eventFilter === "defers" ? "btn btn--primary" : "btn"}
                  onClick={() => setEventFilter("defers")}
                  style={{ minHeight: "34px", fontSize: "12px" }}
                >
                  Defers & Rejects
                </button>
              </div>
              <div className="control-strip" role="group" aria-label="Playback speed">
                {([0.5, 1, 2] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    className={speedMultiplier === rate ? "btn btn--primary" : "btn"}
                    onClick={() => setSpeedMultiplier(rate)}
                    style={{ minHeight: "34px", fontSize: "12px", padding: "0 10px" }}
                  >
                    {rate}×
                  </button>
                ))}
              </div>
            </div>

            {visibleSteps.length === 0 ? (
              <p className="muted-note">No trace events match this filter.</p>
            ) : (
              <Timeline
                steps={visibleSteps}
                currentIndex={activeDisplayIndex}
                playing={playing}
                onSelectIndex={(displayIdx) => {
                  setPlaying(false);
                  const orig = visibleIndices[displayIdx];
                  if (orig !== undefined) setStepIndex(orig);
                }}
                onTogglePlay={() => {
                  if (activeDisplayIndex >= visibleSteps.length - 1) {
                    const first = visibleIndices[0];
                    if (first !== undefined) setStepIndex(first);
                  }
                  setPlaying((p) => !p);
                }}
                onStepDelta={(d) => {
                  setPlaying(false);
                  const nextDisplay = Math.min(
                    visibleIndices.length - 1,
                    Math.max(0, activeDisplayIndex + d)
                  );
                  const orig = visibleIndices[nextDisplay];
                  if (orig !== undefined) setStepIndex(orig);
                }}
                onReset={() => {
                  setPlaying(false);
                  const first = visibleIndices[0];
                  if (first !== undefined) setStepIndex(first);
                }}
              />
            )}
          </div>

          <DecisionCard decision={activeDecision} />
        </>
      )}
    </div>
  );
}
