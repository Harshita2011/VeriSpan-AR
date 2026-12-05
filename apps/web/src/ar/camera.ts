import * as THREE from "three";

export type CameraLifecycleStatus =
  | "idle"
  | "requesting"
  | "active"
  | "denied"
  | "unavailable"
  | "error"
  | "stopped";

export interface CameraDeviceSummary {
  readonly deviceId: string;
  readonly label: string;
}

export interface CameraStartOptions {
  readonly deviceId?: string;
  readonly preferredFacingMode?: "environment" | "user";
}

export interface MediaTrackLike {
  stop(): void;
  readonly kind?: string;
  readonly label?: string;
}

export interface MediaStreamLike {
  getTracks(): MediaTrackLike[];
  getVideoTracks?(): MediaTrackLike[];
}

export interface MediaDevicesLike {
  getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStreamLike>;
  enumerateDevices?: () => Promise<Array<{ deviceId: string; kind: string; label: string }>>;
}

export interface CameraSnapshotState {
  readonly status: CameraLifecycleStatus;
  readonly devices: readonly CameraDeviceSummary[];
  readonly selectedDeviceId: string;
  readonly activeTrackLabel: string | null;
  readonly errorDetail: string | null;
  readonly recordingEnabled: false;
}

export interface CameraEnvAdapter {
  readonly isSecureContext: boolean;
  readonly mediaDevices: MediaDevicesLike | null;
}

function defaultEnvAdapter(): CameraEnvAdapter {
  return {
    isSecureContext: typeof window !== "undefined" ? Boolean(window.isSecureContext) : false,
    mediaDevices:
      typeof navigator !== "undefined" && navigator.mediaDevices
        ? (navigator.mediaDevices as unknown as MediaDevicesLike)
        : null
  };
}

function classifyMediaError(err: unknown): { status: CameraLifecycleStatus; detail: string } {
  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message : String(err);
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return { status: "denied", detail: message || "Camera permission denied by user or browser." };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
    return { status: "unavailable", detail: message || "No matching camera device found." };
  }
  return { status: "error", detail: message || "Failed to initialize camera stream." };
}

/**
 * Explicit local-only camera stream controller (C09).
 * - Never starts automatically.
 * - Audio and recording are strictly disabled by default.
 * - Releases every MediaStreamTrack on stop(), restart(), and dispose().
 */
export class CameraLifecycleController {
  private readonly env: CameraEnvAdapter;
  private stream: MediaStreamLike | null = null;
  private state: CameraSnapshotState = {
    status: "idle",
    devices: [],
    selectedDeviceId: "",
    activeTrackLabel: null,
    errorDetail: null,
    recordingEnabled: false
  };
  private readonly listeners = new Set<(snapshot: CameraSnapshotState) => void>();

  public constructor(env: CameraEnvAdapter = defaultEnvAdapter()) {
    this.env = env;
  }

  public getState(): CameraSnapshotState {
    return this.state;
  }

  public getStream(): MediaStreamLike | null {
    return this.stream;
  }

  public subscribe(listener: (snapshot: CameraSnapshotState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateState(patch: Partial<CameraSnapshotState>): void {
    this.state = { ...this.state, ...patch, recordingEnabled: false };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public async refreshDevices(): Promise<readonly CameraDeviceSummary[]> {
    if (!this.env.mediaDevices?.enumerateDevices) {
      return this.state.devices;
    }
    try {
      const all = await this.env.mediaDevices.enumerateDevices();
      const videoDevices: CameraDeviceSummary[] = all
        .filter((d) => d.kind === "videoinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`
        }));
      this.updateState({ devices: videoDevices });
      return videoDevices;
    } catch {
      return this.state.devices;
    }
  }

  public async start(options: CameraStartOptions = {}): Promise<CameraSnapshotState> {
    this.releaseStreamOnly();

    if (!this.env.isSecureContext) {
      this.updateState({
        status: "unavailable",
        activeTrackLabel: null,
        errorDetail: "Camera API requires a secure context (localhost or HTTPS)."
      });
      return this.state;
    }

    if (!this.env.mediaDevices || typeof this.env.mediaDevices.getUserMedia !== "function") {
      this.updateState({
        status: "unavailable",
        activeTrackLabel: null,
        errorDetail: "Browser MediaDevices.getUserMedia is unavailable."
      });
      return this.state;
    }

    this.updateState({ status: "requesting", errorDetail: null });

    const videoConstraint: MediaTrackConstraints = options.deviceId
      ? { deviceId: { exact: options.deviceId } }
      : { facingMode: { ideal: options.preferredFacingMode ?? "environment" } };

    try {
      const stream = await this.env.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: false
      });
      this.stream = stream;
      const videoTracks = stream.getVideoTracks ? stream.getVideoTracks() : stream.getTracks();
      const firstLabel = videoTracks[0]?.label ?? "Local RGB Camera";
      await this.refreshDevices();
      this.updateState({
        status: "active",
        selectedDeviceId: options.deviceId ?? this.state.selectedDeviceId,
        activeTrackLabel: firstLabel,
        errorDetail: null
      });
      return this.state;
    } catch (err) {
      const classified = classifyMediaError(err);
      this.stream = null;
      this.updateState({
        status: classified.status,
        activeTrackLabel: null,
        errorDetail: classified.detail
      });
      return this.state;
    }
  }

  public stop(): CameraSnapshotState {
    this.releaseStreamOnly();
    this.updateState({
      status: "stopped",
      activeTrackLabel: null,
      errorDetail: null
    });
    return this.state;
  }

  public dispose(): void {
    this.releaseStreamOnly();
    if (this.state.status === "active" || this.state.status === "requesting") {
      this.updateState({
        status: "stopped",
        activeTrackLabel: null,
        errorDetail: null
      });
    }
    this.listeners.clear();
  }

  private releaseStreamOnly(): void {
    if (!this.stream) return;
    for (const track of this.stream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Ignore individual track stop errors while releasing all tracks.
      }
    }
    this.stream = null;
  }
}

/**
 * Creates a Three.js VideoTexture bound to a local HTMLVideoElement without mipmaps.
 */
export function createLocalVideoTexture(videoEl: HTMLVideoElement): THREE.VideoTexture {
  const texture = new THREE.VideoTexture(videoEl);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}
