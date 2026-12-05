import type { NonAcceptReasonCode } from "@verispan/schema";
import arucoPkg, { type AR as ARNamespace } from "js-aruco2";

const AR = arucoPkg.AR;

export type MarkerDictionaryName = "ARUCO_MIP_36h12" | "ARUCO";

export interface MarkerCorner2D {
  readonly x: number;
  readonly y: number;
}

export type MarkerCornersTuple = readonly [
  MarkerCorner2D,
  MarkerCorner2D,
  MarkerCorner2D,
  MarkerCorner2D
];

export interface DetectedPlanarMarker {
  readonly id: number;
  readonly hammingDistance: number;
  /** Clockwise starting top-left of canonical unrotated marker: [TL, TR, BR, BL]. */
  readonly corners: MarkerCornersTuple;
  readonly clockwiseValid: boolean;
}

export interface MarkerDetectionResult {
  readonly status: "TRACKED" | "NO_TRACKING" | "INVALID_INPUT";
  readonly reason?: NonAcceptReasonCode;
  readonly dictionaryName: MarkerDictionaryName;
  readonly markers: readonly DetectedPlanarMarker[];
  readonly poseClaimed: false;
  readonly detectionMs: number;
}

export interface MarkerAdapterConfig {
  readonly dictionaryName?: MarkerDictionaryName;
  readonly maxHammingDistance?: number;
  readonly expectedMarkerId?: number;
}

export interface RgbaFrameInput {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/**
 * Verifies that 4 image-space corners are finite, non-degenerate, and ordered clockwise
 * in top-left image coordinates (+x right, +y down) via positive signed shoelace area.
 */
export function isClockwiseNonDegenerateQuad(corners: readonly MarkerCorner2D[]): boolean {
  if (corners.length !== 4) return false;
  for (const pt of corners) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return false;
  }
  let twiceSignedArea = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    twiceSignedArea += a.x * b.y - b.x * a.y;
  }
  // In top-left (+x right, +y down), clockwise winding produces positive shoelace sum.
  return twiceSignedArea > 1.0;
}

/**
 * Generates a printable/displayable SVG for a canonical planar marker with quiet zone.
 */
export function generateMarkerSvg(
  markerId: number,
  dictionaryName: MarkerDictionaryName = "ARUCO_MIP_36h12"
): string {
  const dict = new AR.Dictionary(dictionaryName);
  return dict.generateSVG(markerId);
}

/**
 * Renders a known planar marker into an RGBA image buffer (with white quiet zone)
 * for deterministic adapter smoke testing without camera hardware.
 */
export function renderMarkerToRgba(options: {
  readonly markerId: number;
  readonly dictionaryName?: MarkerDictionaryName;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly cellSizePx: number;
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly rotateQuarterTurns?: 0 | 1 | 2 | 3;
}): RgbaFrameInput {
  const dictName = options.dictionaryName ?? "ARUCO_MIP_36h12";
  const dict = new AR.Dictionary(dictName);
  const code = dict.codeList[options.markerId];
  if (code === undefined) {
    throw new RangeError(`Marker ID ${options.markerId} not in dictionary ${dictName}`);
  }

  const innerSize = dict.markSize - 2; // 6 for ARUCO_MIP_36h12, 5 for ARUCO
  const fullCells = dict.markSize; // inner + 2 black border cells
  const cellPx = Math.max(4, Math.floor(options.cellSizePx));
  const markerPx = fullCells * cellPx;
  const offsetX = options.offsetX ?? Math.floor((options.imageWidth - markerPx) / 2);
  const offsetY = options.offsetY ?? Math.floor((options.imageHeight - markerPx) / 2);
  const turns = options.rotateQuarterTurns ?? 0;

  const data = new Uint8ClampedArray(options.imageWidth * options.imageHeight * 4);
  // White background (also serves as quiet zone around the black marker border).
  data.fill(255);

  const fillCell = (cellX: number, cellY: number, isWhite: boolean) => {
    // Rotate cell coordinates clockwise around the marker grid if requested.
    let rx = cellX;
    let ry = cellY;
    for (let t = 0; t < turns; t += 1) {
      const nextX = fullCells - 1 - ry;
      const nextY = rx;
      rx = nextX;
      ry = nextY;
    }

    const startX = offsetX + rx * cellPx;
    const startY = offsetY + ry * cellPx;
    const val = isWhite ? 255 : 0;
    for (let py = startY; py < startY + cellPx; py += 1) {
      if (py < 0 || py >= options.imageHeight) continue;
      for (let px = startX; px < startX + cellPx; px += 1) {
        if (px < 0 || px >= options.imageWidth) continue;
        const idx = (py * options.imageWidth + px) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
  };

  for (let cy = 0; cy < fullCells; cy += 1) {
    for (let cx = 0; cx < fullCells; cx += 1) {
      const isBorder = cx === 0 || cy === 0 || cx === fullCells - 1 || cy === fullCells - 1;
      if (isBorder) {
        fillCell(cx, cy, false);
      } else {
        const bitIdx = (cy - 1) * innerSize + (cx - 1);
        fillCell(cx, cy, code[bitIdx] === "1");
      }
    }
  }

  return { width: options.imageWidth, height: options.imageHeight, data };
}

/**
 * Reusable planar marker detector adapter using js-aruco2 (C10).
 * Reports 2D image-space corners only; metric 3D pose requires C11 calibration.
 */
export class PlanarMarkerAdapter {
  private readonly dictionaryName: MarkerDictionaryName;
  private readonly expectedMarkerId: number | undefined;
  private readonly detector: ARNamespace.Detector;

  public constructor(config: MarkerAdapterConfig = {}) {
    this.dictionaryName = config.dictionaryName ?? "ARUCO_MIP_36h12";
    this.expectedMarkerId = config.expectedMarkerId;
    this.detector = new AR.Detector({
      dictionaryName: this.dictionaryName,
      ...(config.maxHammingDistance !== undefined
        ? { maxHammingDistance: config.maxHammingDistance }
        : {})
    });
  }

  public detect(image: RgbaFrameInput): MarkerDetectionResult {
    const t0 = performance.now();
    if (
      !Number.isInteger(image.width) ||
      !Number.isInteger(image.height) ||
      image.width <= 0 ||
      image.height <= 0 ||
      image.data.length !== image.width * image.height * 4
    ) {
      return {
        status: "INVALID_INPUT",
        reason: "INVALID_COORDINATE",
        dictionaryName: this.dictionaryName,
        markers: [],
        poseClaimed: false,
        detectionMs: Math.max(0, performance.now() - t0)
      };
    }

    const rawMarkers = this.detector.detectImage(image.width, image.height, image.data);
    const parsed: DetectedPlanarMarker[] = [];

    for (const raw of rawMarkers) {
      if (raw.corners.length !== 4) continue;
      const corners: MarkerCornersTuple = [
        { x: raw.corners[0]!.x, y: raw.corners[0]!.y },
        { x: raw.corners[1]!.x, y: raw.corners[1]!.y },
        { x: raw.corners[2]!.x, y: raw.corners[2]!.y },
        { x: raw.corners[3]!.x, y: raw.corners[3]!.y }
      ];
      const clockwiseValid = isClockwiseNonDegenerateQuad(corners);
      if (!clockwiseValid) continue;
      if (this.expectedMarkerId !== undefined && raw.id !== this.expectedMarkerId) continue;

      parsed.push({
        id: raw.id,
        hammingDistance: raw.hammingDistance,
        corners,
        clockwiseValid
      });
    }

    const detectionMs = Math.max(0, performance.now() - t0);
    if (parsed.length === 0) {
      return {
        status: "NO_TRACKING",
        reason: "NO_TRACKING",
        dictionaryName: this.dictionaryName,
        markers: [],
        poseClaimed: false,
        detectionMs
      };
    }

    return {
      status: "TRACKED",
      dictionaryName: this.dictionaryName,
      markers: parsed,
      poseClaimed: false,
      detectionMs
    };
  }
}
