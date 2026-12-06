import { useEffect, useRef, useState } from "react";
import { SCHEMA_VERSION, type TraceEvent, type TraceManifest } from "@verispan/schema";
import { exportReplayJsonl } from "../replay/io";
import type { UiDecisionSummary } from "../ui/DecisionCard";
import { ModeBadge } from "../ui/components/StatusPrimitives";
import {
  MarkerAnchorController,
  type AnchorActionDecision,
  type AnchorStateSnapshot
} from "./anchor";
import { createApproximateIntrinsics } from "./calibration";
import { LiveAdapterCandidateBuilder } from "./candidateBuilder";
import { CameraLifecycleController, type CameraSnapshotState } from "./camera";
import { generateMarkerSvg, renderMarkerToRgba } from "./markerAdapter";

function cameraTone(status: CameraSnapshotState["status"]): "teal" | "amber" | "red" | "neutral" {
  switch (status) {
    case "active":
      return "teal";
    case "requesting":
    case "denied":
      return "amber";
    case "unavailable":
    case "error":
      return "red";
    default:
      return "neutral";
  }
}

export function StudioViewport({
  onDecisionUpdate
}: {
  onDecisionUpdate?: (decision: UiDecisionSummary) => void;
}) {
  const [cameraCtrl] = useState(() => new CameraLifecycleController());
  const [anchorCtrl] = useState(() => new MarkerAnchorController(7));
  const [candidateBuilder] = useState(() => new LiveAdapterCandidateBuilder(16));
  const [camState, setCamState] = useState<CameraSnapshotState>(() => cameraCtrl.getState());
  const [anchorState, setAnchorState] = useState<AnchorStateSnapshot>(() => anchorCtrl.getState());
  const [lastDecision, setLastDecision] = useState<AnchorActionDecision | null>(null);
  const [frameSourceLabel, setFrameSourceLabel] = useState<"IDLE" | "LIVE_CAMERA" | "SYNTHETIC_FRAME">(
    "IDLE"
  );
  const [showMarkerSheet, setShowMarkerSheet] = useState(false);
  const [telemetryCount, setTelemetryCount] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const telemetryLogRef = useRef<TraceEvent[]>([]);
  const liveTickRef = useRef<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const unsub = cameraCtrl.subscribe(setCamState);
    const onShutdown = () => cameraCtrl.dispose();
    window.addEventListener("pagehide", onShutdown);
    window.addEventListener("beforeunload", onShutdown);
    return () => {
      window.removeEventListener("pagehide", onShutdown);
      window.removeEventListener("beforeunload", onShutdown);
      unsub();
      cameraCtrl.dispose();
    };
  }, [cameraCtrl]);

  const drawOverlay = (snap: AnchorStateSnapshot, width: number, height: number) => {
    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width;
      overlay.height = height;
    }
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    if (snap.status !== "TRACKED" || !snap.detectedCorners) {
      return;
    }

    // Draw detected marker outline
    ctx.strokeStyle = "#087e83";
    ctx.lineWidth = 2;
    ctx.beginPath();
    snap.detectedCorners.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw projected marker-relative controls
    for (const ctrl of snap.projectedControls) {
      ctx.fillStyle = "rgba(8, 126, 131, 0.22)";
      ctx.strokeStyle = ctrl.spec.colorHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctrl.corners2D.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#152538";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText(ctrl.spec.id, ctrl.center2D.x - 28, ctrl.center2D.y + 4);
    }
  };

  useEffect(() => {
    const videoEl = videoRef.current;
    const stream = cameraCtrl.getStream();
    if (!videoEl || !stream || camState.status !== "active") {
      if (videoEl) videoEl.srcObject = null;
      return;
    }

    videoEl.srcObject = stream as unknown as MediaStream;
    void videoEl.play().catch(() => {});

    let rafId = 0;
    const step = () => {
      if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
        let cap = captureCanvasRef.current;
        if (!cap) {
          cap = document.createElement("canvas");
          captureCanvasRef.current = cap;
        }
        cap.width = videoEl.videoWidth;
        cap.height = videoEl.videoHeight;
        const capCtx = cap.getContext("2d", { willReadFrequently: true });
        if (capCtx) {
          capCtx.drawImage(videoEl, 0, 0, cap.width, cap.height);
          const img = capCtx.getImageData(0, 0, cap.width, cap.height);
          const intrinsics = createApproximateIntrinsics({
            widthPx: cap.width,
            heightPx: cap.height,
            markerSizeMeters: 0.12
          });
          const nextSnap = anchorCtrl.processFrame(
            { width: cap.width, height: cap.height, data: img.data },
            intrinsics
          );
          const nowMs = Math.round(performance.now());
          const frameRec = candidateBuilder.recordTrackedFrame({
            sessionId: "studio-live",
            monotonicSubmitMs: nowMs,
            viewport: { width: cap.width, height: cap.height, dpr: 1 },
            anchorSnapshot: nextSnap,
            calibrationMode: "approximate"
          });
          liveTickRef.current += 1;
          if (frameRec && liveTickRef.current % 10 === 1) {
            telemetryLogRef.current.push({
              schemaVersion: SCHEMA_VERSION,
              eventId: `evt-live-f-${telemetryLogRef.current.length + 1}`,
              monotonicMs: nowMs,
              type: "frame_submit",
              payload: frameRec
            });
            if (telemetryLogRef.current.length > 240) {
              telemetryLogRef.current.splice(0, telemetryLogRef.current.length - 240);
            }
            setTelemetryCount(telemetryLogRef.current.length);
          }
          setAnchorState(nextSnap);
          setFrameSourceLabel("LIVE_CAMERA");
          drawOverlay(nextSnap, cap.width, cap.height);
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      videoEl.srcObject = null;
    };
  }, [anchorCtrl, cameraCtrl, camState.status, candidateBuilder]);

  const handleStartCamera = async () => {
    await cameraCtrl.start({ preferredFacingMode: "environment" });
  };

  const handleStopCamera = () => {
    cameraCtrl.stop();
    const resetSnap = anchorCtrl.reset();
    setAnchorState(resetSnap);
    setFrameSourceLabel("IDLE");
    setLastDecision(null);
    drawOverlay(resetSnap, 640, 480);
    onDecisionUpdate?.({
      outcome: "IDLE",
      reason: "NO_TRACKING",
      sourceMode: "IDLE",
      trackingStatus: "STOPPED",
      frameId: null,
      poseEpoch: resetSnap.poseEpoch,
      candidateCount: 0,
      targetId: null,
      generation: null,
      coordinateLabel: "—",
      detail: resetSnap.detail
    });
  };

  const appendTelemetry = (event: TraceEvent) => {
    const log = telemetryLogRef.current;
    log.push(event);
    if (log.length > 240) {
      log.splice(0, log.length - 240);
    }
    setTelemetryCount(log.length);
  };

  const handleExportTelemetry = () => {
    const events = telemetryLogRef.current;
    if (events.length === 0) return;
    const isLive = events.some(
      (e) => e.type === "frame_submit" && e.payload.calibrationMode !== "simulated"
    );
    const manifest: TraceManifest = {
      schemaVersion: SCHEMA_VERSION,
      sessionId: isLive ? "studio-live-capture" : "studio-synthetic-capture",
      mode: isLive ? "live_camera" : "simulated_lab",
      evidenceLevel: isLive ? "tested_live_camera" : "tested_synthetic",
      exploratoryOrHeldout: "exploratory",
      createdAtIso: new Date().toISOString(),
      rawImageryIncluded: false,
      eventCount: events.length
    };
    const bundle = exportReplayJsonl({ manifest, events });
    const blob = new Blob([bundle.eventsJsonl + "\n"], { type: "application/x-ndjson" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${manifest.sessionId}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus(`Exported ${events.length} telemetry events to ${manifest.sessionId}.jsonl (raw imagery excluded).`);
  };

  const handleDownloadMarkerSvg = () => {
    const svg = generateMarkerSvg(7, "ARUCO_MIP_36h12");
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "verispan-aruco-mip-36h12-id7.svg";
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus("Downloaded printable vector Marker #7 (verispan-aruco-mip-36h12-id7.svg).");
  };

  const handleSyntheticMarkerSmoke = () => {
    const w = 640;
    const h = 480;
    const rgba = renderMarkerToRgba({
      markerId: 7,
      dictionaryName: "ARUCO_MIP_36h12",
      imageWidth: w,
      imageHeight: h,
      cellSizePx: 22
    });
    const intrinsics = createApproximateIntrinsics({
      widthPx: w,
      heightPx: h,
      markerSizeMeters: 0.12
    });
    const nextSnap = anchorCtrl.processFrame(rgba, intrinsics);
    const frameRec = candidateBuilder.recordTrackedFrame({
      sessionId: "studio-synthetic",
      monotonicSubmitMs: telemetryLogRef.current.length * 33,
      viewport: { width: w, height: h, dpr: 1 },
      anchorSnapshot: nextSnap,
      calibrationMode: "simulated"
    });
    if (frameRec) {
      appendTelemetry({
        schemaVersion: SCHEMA_VERSION,
        eventId: `evt-f-${telemetryLogRef.current.length + 1}`,
        monotonicMs: frameRec.monotonicSubmitMs,
        type: "frame_submit",
        payload: frameRec
      });
    }
    setAnchorState(nextSnap);
    setFrameSourceLabel("SYNTHETIC_FRAME");
    drawOverlay(nextSnap, w, h);
    onDecisionUpdate?.({
      outcome: nextSnap.status === "TRACKED" ? "IDLE" : "DEFER",
      reason: nextSnap.reason ?? "VERIFIED",
      sourceMode: "SYNTHETIC_FRAME",
      trackingStatus: nextSnap.status === "TRACKED" ? "TRACKED" : "NO_TRACKING",
      frameId: `marker-7-ep-${nextSnap.poseEpoch}`,
      poseEpoch: nextSnap.poseEpoch,
      candidateCount: nextSnap.status === "TRACKED" ? 1 : 0,
      targetId: null,
      generation: null,
      coordinateLabel: "—",
      detail: nextSnap.detail
    });
  };

  const handleSimulateMarkerLoss = () => {
    const w = 640;
    const h = 480;
    const blank = new Uint8ClampedArray(w * h * 4).fill(255);
    const intrinsics = createApproximateIntrinsics({
      widthPx: w,
      heightPx: h,
      markerSizeMeters: 0.12
    });
    const nextSnap = anchorCtrl.processFrame({ width: w, height: h, data: blank }, intrinsics);
    const ms = telemetryLogRef.current.length * 33;
    appendTelemetry({
      schemaVersion: SCHEMA_VERSION,
      eventId: `evt-loss-${telemetryLogRef.current.length + 1}`,
      monotonicMs: ms,
      type: "tracking_state",
      payload: {
        poseEpoch: nextSnap.poseEpoch,
        trackingValid: false,
        monotonicMs: ms,
        reason: "NO_TRACKING"
      }
    });
    setAnchorState(nextSnap);
    drawOverlay(nextSnap, w, h);
    onDecisionUpdate?.({
      outcome: "DEFER",
      reason: nextSnap.reason ?? "NO_TRACKING",
      sourceMode: frameSourceLabel === "LIVE_CAMERA" ? "LIVE_CAMERA" : "SYNTHETIC_FRAME",
      trackingStatus: "NO_TRACKING",
      frameId: null,
      poseEpoch: nextSnap.poseEpoch,
      candidateCount: 0,
      targetId: null,
      generation: null,
      coordinateLabel: "—",
      detail: nextSnap.detail
    });
  };

  const handleControlClick = (controlId: string, generation: number) => {
    const decision = anchorCtrl.authorizeControlSelection(
      anchorState.poseEpoch,
      controlId,
      generation
    );
    setLastDecision(decision);
    const proj = anchorState.projectedControls.find((c) => c.spec.id === controlId);
    const candidateEval =
      proj && decision.accepted
        ? candidateBuilder.evaluateSelectionAtPixel({
            anchorSnapshot: anchorState,
            px: proj.center2D.x,
            py: proj.center2D.y,
            options: {
              nowMs: candidateBuilder.getLatestSubmitMs() + 5,
              delayFrames: 0,
              shiftRadiusPx: 1,
              boundsAvailable: true,
              controlledInjection: false
            }
          })
        : null;

    const finalOutcome = candidateEval
      ? candidateEval.outcome
      : decision.accepted
        ? "ACCEPT"
        : "REJECT";
    const finalReason = candidateEval ? candidateEval.reason : decision.reason;

    onDecisionUpdate?.({
      outcome: finalOutcome,
      reason: finalReason,
      sourceMode: frameSourceLabel === "LIVE_CAMERA" ? "LIVE_CAMERA" : "SYNTHETIC_FRAME",
      trackingStatus: anchorState.status === "TRACKED" ? "TRACKED" : "NO_TRACKING",
      frameId: `marker-7-ep-${decision.poseEpoch}`,
      poseEpoch: decision.poseEpoch,
      candidateCount: candidateEval?.candidateCount ?? (anchorState.status === "TRACKED" ? 1 : 0),
      targetId: decision.controlId ?? controlId,
      generation: decision.generation ?? generation,
      coordinateLabel: proj
        ? `px(${proj.center2D.x.toFixed(1)}, ${proj.center2D.y.toFixed(1)})`
        : "—",
      detail: candidateEval
        ? `${candidateEval.detail} (poseEpoch=${decision.poseEpoch})`
        : decision.accepted
          ? `Authorized ${controlId} (gen ${generation}) on poseEpoch ${decision.poseEpoch}.`
          : `Blocked (${decision.reason}) on poseEpoch ${decision.poseEpoch}.`
    });
  };

  const markerSvg = generateMarkerSvg(7, "ARUCO_MIP_36h12");

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="panel-card control-strip" role="toolbar" aria-label="Studio AR controls">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => void handleStartCamera()}
          disabled={camState.status === "requesting"}
        >
          {camState.status === "requesting" ? "Starting..." : "Start Camera"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={handleStopCamera}
          disabled={camState.status !== "active" && frameSourceLabel === "IDLE"}
        >
          Stop / Reset
        </button>
        <button type="button" className="btn" onClick={handleSyntheticMarkerSmoke}>
          Test Marker #7
        </button>
        <button type="button" className="btn" onClick={handleSimulateMarkerLoss}>
          Simulate Loss
        </button>
        <button type="button" className="btn" onClick={() => setShowMarkerSheet((v) => !v)}>
          {showMarkerSheet ? "Hide Marker #7" : "Show Marker #7"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={handleExportTelemetry}
          disabled={telemetryCount === 0}
        >
          Export Telemetry JSONL ({telemetryCount})
        </button>
        <ModeBadge label={`Camera: ${camState.status.toUpperCase()}`} tone={cameraTone(camState.status)} />
        <ModeBadge
          label={`Anchor: ${anchorState.status} (Epoch ${anchorState.poseEpoch})`}
          tone={anchorState.status === "TRACKED" ? "teal" : "amber"}
        />
      </div>

      {exportStatus && (
        <div className="panel-card" role="status">
          <span className="muted-note">{exportStatus}</span>
        </div>
      )}

      {anchorState.pose?.calibrationMode === "approximate" && (
        <div className="panel-card" role="status">
          <strong>Approximate Calibration Mode:</strong> Metric pose uses default pinhole FOV
          estimate (RMS {anchorState.pose.rmsReprojectionErrorPx.toFixed(2)} px); physical
          occluders are not modeled.
        </div>
      )}

      <div className="viewport-frame" style={{ position: "relative", overflow: "hidden", padding: 0 }}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Live local camera preview"
          style={{
            display: camState.status === "active" ? "block" : "none",
            width: "100%",
            height: "100%",
            objectFit: "contain",
            background: "#0e1722"
          }}
        />
        <canvas
          ref={overlayCanvasRef}
          aria-label="Marker and anchored virtual controls overlay"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none"
          }}
        />
        {camState.status !== "active" && (
          <div className="empty-state" role="status" style={{ padding: "16px", position: "relative", zIndex: 1 }}>
            <h2>
              {frameSourceLabel === "SYNTHETIC_FRAME"
                ? `Synthetic Marker Frame (${anchorState.status})`
                : "Camera Not Started (Explicit Permission Required)"}
            </h2>
            <p className="muted-note">{anchorState.detail}</p>
          </div>
        )}
      </div>

      <div className="panel-card control-strip" aria-label="Anchored virtual controls">
        {anchorState.projectedControls.map((ctrl) => (
          <button
            key={ctrl.spec.id}
            type="button"
            className="btn btn--primary"
            disabled={!anchorState.actionsEnabled}
            onClick={() => handleControlClick(ctrl.spec.id, ctrl.spec.generation)}
          >
            {ctrl.spec.label}
          </button>
        ))}
        {!anchorState.controlsVisible && (
          <span className="muted-note">
            Anchored virtual controls hidden (`NO_TRACKING`) — invalid states block selection.
          </span>
        )}
        {lastDecision && (
          <ModeBadge
            label={`Last Action: ${lastDecision.accepted ? "ACCEPT" : "REJECT"} (${lastDecision.reason} · Epoch ${lastDecision.poseEpoch})`}
            tone={lastDecision.accepted ? "teal" : "red"}
          />
        )}
      </div>

      {showMarkerSheet && (
        <div className="panel-card" style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
          <div
            style={{ width: "140px", height: "140px", background: "#ffffff", padding: "8px", border: "1px solid var(--border-subtle)" }}
            // Safe static SVG generated deterministically by AR.Dictionary for marker #7
            dangerouslySetInnerHTML={{ __html: markerSvg }}
          />
          <div>
            <strong>Printable / Screen Marker #7 (ARUCO_MIP_36h12)</strong>
            <p className="muted-note" style={{ marginBottom: "8px" }}>
              Display this marker on another screen or print on paper (`0.12 m` assumed default size) and point your webcam at it after clicking Start Camera.
            </p>
            <button type="button" className="btn" onClick={handleDownloadMarkerSvg}>
              Download Marker SVG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
