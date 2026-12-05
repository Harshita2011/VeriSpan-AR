import { useEffect, useRef, useState } from "react";
import { ModeBadge } from "../ui/components/StatusPrimitives";
import {
  CameraLifecycleController,
  createLocalVideoTexture,
  type CameraSnapshotState
} from "./camera";

function statusTone(status: CameraSnapshotState["status"]): "teal" | "amber" | "red" | "neutral" {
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

export function CameraPanel() {
  const [controller] = useState(() => new CameraLifecycleController());
  const [snapshot, setSnapshot] = useState<CameraSnapshotState>(() => controller.getState());
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [facingPreference, setFacingPreference] = useState<"environment" | "user">("environment");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const unsubscribe = controller.subscribe(setSnapshot);
    const onShutdown = () => controller.dispose();
    window.addEventListener("pagehide", onShutdown);
    window.addEventListener("beforeunload", onShutdown);

    return () => {
      window.removeEventListener("pagehide", onShutdown);
      window.removeEventListener("beforeunload", onShutdown);
      unsubscribe();
      controller.dispose();
    };
  }, [controller]);

  useEffect(() => {
    const videoEl = videoRef.current;
    const stream = controller.getStream();
    if (!videoEl) return;

    if (!stream || snapshot.status !== "active") {
      videoEl.srcObject = null;
      return;
    }

    videoEl.srcObject = stream as unknown as MediaStream;
    const texture = createLocalVideoTexture(videoEl);
    void videoEl.play().catch(() => {
      // Autoplay policies may require user interaction; stream remains tracked.
    });
    return () => {
      texture.dispose();
      videoEl.srcObject = null;
    };
  }, [controller, snapshot.status]);

  const handleStart = async () => {
    await controller.start({
      ...(selectedDeviceId ? { deviceId: selectedDeviceId } : {}),
      preferredFacingMode: facingPreference
    });
  };

  const handleStop = () => {
    controller.stop();
  };

  const handleDeviceChange = async (nextId: string) => {
    setSelectedDeviceId(nextId);
    if (snapshot.status === "active") {
      await controller.start({
        ...(nextId ? { deviceId: nextId } : {}),
        preferredFacingMode: facingPreference
      });
    }
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="panel-card control-strip" role="toolbar" aria-label="Studio camera controls">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => void handleStart()}
          disabled={snapshot.status === "requesting"}
        >
          {snapshot.status === "requesting" ? "Starting Camera..." : "Start Camera"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={handleStop}
          disabled={snapshot.status !== "active" && snapshot.status !== "requesting"}
          title={snapshot.status === "active" ? "Stop active webcam stream" : "Camera is inactive"}
        >
          Stop
        </button>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
          <span className="muted-note">Camera:</span>
          <select
            aria-label="Select camera device"
            className="btn"
            value={selectedDeviceId}
            onChange={(e) => void handleDeviceChange(e.target.value)}
          >
            <option value="">Default ({facingPreference})</option>
            {snapshot.devices.map((dev) => (
              <option key={dev.deviceId} value={dev.deviceId}>
                {dev.label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
          <span className="muted-note">Prefer:</span>
          <select
            aria-label="Preferred camera facing mode"
            className="btn"
            value={facingPreference}
            onChange={(e) => setFacingPreference(e.target.value as "environment" | "user")}
          >
            <option value="environment">Rear (environment)</option>
            <option value="user">Front (user)</option>
          </select>
        </label>
        <ModeBadge label={`Camera: ${snapshot.status.toUpperCase()}`} tone={statusTone(snapshot.status)} />
      </div>

      <div className="viewport-frame" style={{ position: "relative", overflow: "hidden" }}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Live local camera preview"
          style={{
            display: snapshot.status === "active" ? "block" : "none",
            width: "100%",
            height: "100%",
            objectFit: "contain",
            background: "#0e1722"
          }}
        />
        {snapshot.status !== "active" && (
          <div className="empty-state" role="status">
            <h2>
              {snapshot.status === "denied"
                ? "Camera Permission Denied"
                : snapshot.status === "unavailable"
                  ? "Camera Unavailable"
                  : snapshot.status === "error"
                    ? "Camera Initialization Error"
                    : snapshot.status === "stopped"
                      ? "Camera Stopped (Stream Released)"
                      : "Camera Not Started (Explicit Permission Required)"}
            </h2>
            <p className="muted-note">
              {snapshot.errorDetail ??
                "VeriSpan-AR keeps live webcam frames in local memory only, disables recording by default, and stops media tracks on Stop or route switch."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
