import { describe, expect, it, vi } from "vitest";
import {
  CameraLifecycleController,
  type MediaDevicesLike,
  type MediaStreamLike,
  type MediaTrackLike
} from "./camera";

function createFakeStream(label = "Integrated RGB Camera"): {
  stream: MediaStreamLike;
  track: MediaTrackLike & { stop: ReturnType<typeof vi.fn> };
} {
  const track = {
    kind: "video",
    label,
    stop: vi.fn()
  };
  return {
    track,
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track]
    }
  };
}

describe("C09 Camera Permission Lifecycle", () => {
  it("never auto-starts and releases all media tracks on stop, switch, and dispose", async () => {
    const first = createFakeStream("Cam 1");
    const second = createFakeStream("Cam 2");
    const getUserMedia = vi
      .fn<MediaDevicesLike["getUserMedia"]>()
      .mockResolvedValueOnce(first.stream)
      .mockResolvedValueOnce(second.stream);

    const enumerateDevices = vi.fn().mockResolvedValue([
      { deviceId: "dev-1", kind: "videoinput", label: "Cam 1" },
      { deviceId: "dev-2", kind: "videoinput", label: "Cam 2" },
      { deviceId: "mic-1", kind: "audioinput", label: "Mic" }
    ]);

    const controller = new CameraLifecycleController({
      isSecureContext: true,
      mediaDevices: { getUserMedia, enumerateDevices }
    });

    expect(controller.getState().status).toBe("idle");
    expect(controller.getState().recordingEnabled).toBe(false);
    expect(getUserMedia).not.toHaveBeenCalled();

    const started = await controller.start({ preferredFacingMode: "environment" });
    expect(started.status).toBe("active");
    expect(started.activeTrackLabel).toBe("Cam 1");
    expect(started.devices).toHaveLength(2);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });

    // Switching devices stops previous tracks before opening new stream
    const switched = await controller.start({ deviceId: "dev-2" });
    expect(first.track.stop).toHaveBeenCalledTimes(1);
    expect(switched.status).toBe("active");
    expect(switched.activeTrackLabel).toBe("Cam 2");

    // Stop releases active tracks
    const stopped = controller.stop();
    expect(second.track.stop).toHaveBeenCalledTimes(1);
    expect(stopped.status).toBe("stopped");
    expect(controller.getStream()).toBeNull();

    // Re-start then dispose (simulating route switch unmount) also stops tracks
    const third = createFakeStream("Cam 3");
    getUserMedia.mockResolvedValueOnce(third.stream);
    await controller.start();
    controller.dispose();
    expect(third.track.stop).toHaveBeenCalledTimes(1);
    expect(controller.getStream()).toBeNull();
  });

  it("handles permission denied, missing device, and insecure context cleanly", async () => {
    const deniedErr = new Error("User denied permission");
    deniedErr.name = "NotAllowedError";
    const ctrlDenied = new CameraLifecycleController({
      isSecureContext: true,
      mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(deniedErr) }
    });
    const resDenied = await ctrlDenied.start();
    expect(resDenied.status).toBe("denied");

    const notFoundErr = new Error("No camera");
    notFoundErr.name = "NotFoundError";
    const ctrlNotFound = new CameraLifecycleController({
      isSecureContext: true,
      mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(notFoundErr) }
    });
    expect((await ctrlNotFound.start()).status).toBe("unavailable");

    const ctrlInsecure = new CameraLifecycleController({
      isSecureContext: false,
      mediaDevices: { getUserMedia: vi.fn() }
    });
    expect((await ctrlInsecure.start()).status).toBe("unavailable");

    const ctrlNoApi = new CameraLifecycleController({
      isSecureContext: true,
      mediaDevices: null
    });
    expect((await ctrlNoApi.start()).status).toBe("unavailable");
  });
});
