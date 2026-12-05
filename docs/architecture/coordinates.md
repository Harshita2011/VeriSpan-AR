# VeriSpan-AR Coordinate & Timing Conventions (C05 / S09)

## 1. World & Camera Space
- **Units:** All 3D world and camera coordinates are measured in **meters (`m`)**.
- **Right-handed World Frame:** `+X` right, `+Y` up, `+Z` toward the viewer (right-handed).
- **Right-handed Camera Frame (OpenGL / Three.js convention):**
  - Camera optical origin at `(0, 0, 0)` in view space.
  - `+X_cam` points right in the image plane.
  - `+Y_cam` points up in the image plane.
  - Camera looks along `-Z_cam`; points in front of the camera satisfy `z_cam < 0`.
- **Positive Camera Depth:** `depthMeters = -z_cam > 0`. Zero, negative, `NaN`, or non-finite depths fail closed (`INVALID_COORDINATE` / `UNKNOWN`).

## 2. Image & Pixel Space
- **Origin & Axes:** Top-left origin `(0, 0)`, `+x` right, `+y` down.
- **Half-open Viewport:** Buffer dimensions `width x height` span `[0, width) x [0, height)` in continuous pixel coordinates.
- **Pixel Footprint & Center:** Integer pixel `(col, row)` with `0 <= col < width` and `0 <= row < height` covers the half-open square `[col, col + 1) x [row, row + 1)`, with its geometric pixel center at `(col + 0.5, row + 0.5)`.
- **Half-open Rectangles:** `[x0, x1) x [y0, y1)` includes points `(x, y)` where `x0 <= x < x1` and `y0 <= y < y1`. Right edge `x1` and bottom edge `y1` are excluded.
- **Outward Rounding (`S11`):** Continuous bounds `[minX, maxX] x [minY, maxY]` enclose integer pixels conservatively via `[floor(minX), ceil(maxX)) x [floor(minY), ceil(maxY))`.

## 3. Coordinate Kind Separation & CSS-to-Buffer Mapping
- `NormalizedPoint` (`kind: "normalized"`): `[0, 1) x [0, 1)` relative to the canvas viewport.
- `CssPoint` (`kind: "css"`): `[0, cssRect.width) x [0, cssRect.height)` in CSS pixels relative to `cssRect.left, cssRect.top`.
- `PixelPoint` (`kind: "pixel"`): `[0, buffer.width) x [0, buffer.height)` in backing buffer pixels.
- Conversions require explicit source/target kinds and fail closed on `NaN`, `Infinity`, non-positive dimensions/DPR, or out-of-bounds coordinates.
- CSS-to-buffer mapping computes `norm = (css - rectOrigin) / cssExtent`, then `pixel = norm * bufferExtent`, preserving exact round-trip behavior across DPR `1`, DPR `2`, and viewport resizes.

## 4. Monotonic Timing Policy
- All interval, latency, and witness validity calculations use monotonic session-relative milliseconds (`MonotonicMs >= 0`).
- Regressing timestamps (`nextMs < prevMs`) or non-finite values fail closed (`STALE_EPOCH` / `INVALID_COORDINATE`).
- Wall-clock ISO timestamps (`createdAtIso`) are manifest metadata only and are never mixed with monotonic session timestamps.
