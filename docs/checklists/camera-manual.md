# Manual Physical RGB Camera Verification Checklist (C09)

> Automated CI and Playwright tests exercise mocked `MediaDevices` streams only. Physical webcam verification MUST be performed manually on the target laptop in a `localhost` (or HTTPS) secure context and recorded separately from synthetic/mocked checks.

## Prerequisites
- Ordinary integrated or USB RGB webcam connected to laptop.
- Local dev/preview server running (`npm --prefix apps/web run dev` at `http://127.0.0.1:5173`).

## Procedure
1. **No Auto-Start:** Open `/studio`. Confirm the camera is `IDLE`, no browser permission prompt appears on page load, and the preview video element is inactive.
2. **Permission Denied Path:** Click **Start Camera** and deny permission in the browser prompt. Confirm status displays `Camera: DENIED` and `"Camera Permission Denied"` without uncaught exceptions.
3. **Grant & Preview:** Allow camera permission and click **Start Camera**. Confirm status transitions to `Camera: ACTIVE`, the live RGB webcam video renders locally, and no audio track is requested.
4. **Device Selection:** Switch between available video input devices (if >1 camera present). Confirm the previous stream stops cleanly before the new camera opens.
5. **Stop Cleanup:** Click **Stop**. Confirm status transitions to `Camera: STOPPED`, the webcam hardware indicator LED turns off, and the preview clears.
6. **Route-Switch Cleanup:** Start the camera again, then navigate to `/lab` or `/replay`. Confirm the webcam hardware indicator LED turns off immediately when leaving `/studio`.
7. **Marker Anchoring & Loss/Reacquisition (C12):** Click **Show Marker #7** (or print it), point your webcam at marker `#7`, verify `Anchor: TRACKED (Epoch 1)` and the two projected controls appear. Cover/remove the marker and confirm `Anchor: NO_TRACKING`, controls hide, and actions disable. Re-expose the marker and confirm `poseEpoch` increments (`Epoch 2`) with no stale selections allowed. Note that physical occluders between the camera and marker are not modeled.
