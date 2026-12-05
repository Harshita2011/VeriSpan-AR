# ADR-007 (C10): Planar Marker Detector Selection & Conventions

- **Ticket:** `C10 — Marker tracking adapter spike`
- **Status:** Implemented & Smoke-Tested (`js-aruco2@2.0.0`, MIT License)
- **Date:** 2026-12-05

## 1. Evaluated Candidates
| Candidate | Version | License | Footprint | Findings |
| :--- | :--- | :--- | :--- | :--- |
| **`js-aruco2`** (Chosen) | `2.0.0` | MIT | ~424 KB unpacked, 0 deps | Pure JS synchronous RGBA `ImageData` detector; runs identically in Vite browser bundle, Web Workers, and Vitest Node without WASM initialization or network fetches; includes `ARUCO_MIP_36h12` (250 IDs, minimum Hamming distance `tau = 12`) and SVG generator. |
| `@techstark/opencv-js` | `5.0.0-release.1` | Apache-2.0 | Multi-MB WASM/JS | Deferred; heavier bundle/WASM initialization overhead for ordinary CPU-only ArUco planar board tracking. |
| `apriltag` | `2.0.3` | MIT | ~2.66 MB unpacked | Deferred; larger package footprint and WASM bundling complexity vs pure JS ArUco-compatible `js-aruco2`. |

## 2. Marker Board & Coordinate Conventions
- **Dictionary:** `ARUCO_MIP_36h12` (`6x6` inner payload bits + `1`-cell black border = `8x8` marker grid, surrounded by at least `1` cell white quiet zone = `10x10` total SVG layout).
- **Physical Board Requirement (No Special Hardware):** Print on ordinary paper or display on a secondary screen with known measured physical edge length `markerSizeMeters` (e.g. `0.12 m`) before computing metric pose in `C11`.
- **Corner Ordering (`[c0, c1, c2, c3]`):**
  - Image coordinates follow `C05` top-left origin (`+x` right, `+y` down).
  - `PlanarMarkerAdapter` verifies positive signed shoelace area (clockwise winding in image space) and preserves canonical marker orientation: `c0` = canonical top-left, `c1` = top-right, `c2` = bottom-right, `c3` = bottom-left.
  - Marker local 3D plane (`z_marker = 0`, right-handed):
    - `c0 -> (-s/2, +s/2, 0)`
    - `c1 -> (+s/2, +s/2, 0)`
    - `c2 -> (+s/2, -s/2, 0)`
    - `c3 -> (-s/2, -s/2, 0)`
    where `s = markerSizeMeters`.

## 3. Intrinsics, Calibration & Failure Boundaries
- **No guessed metric pose in C10:** `PlanarMarkerAdapter` outputs 2D image-space corners only (`poseClaimed: false`).
- **Calibration policy (`C11`):** Metric pose requires explicit camera intrinsics (`fx, fy, cx, cy`) and physical `markerSizeMeters`. When full checkerboard calibration is unavailable on an uncalibrated webcam, `C11` must explicitly label pose as `calibrationMode: "approximate"` (never claiming metric precision from guessed focal lengths).
- **Absent / corrupted input:** Missing marker, mismatched ID, or degenerate corners fail closed to `status: "NO_TRACKING"` (`reason: "NO_TRACKING"`). Malformed buffer dimensions return `INVALID_INPUT` (`INVALID_COORDINATE`).
