import type { SourceIdentityCategory, ViewportSpec } from "@verispan/schema";
import {
  encloseBoundsOutward,
  pixelCenter,
  validatePositiveCameraDepth,
  validateViewport
} from "@verispan/core";
import * as THREE from "three";

export const ID_BUFFER_BACKGROUND = 0;
export const ID_BUFFER_UNKNOWN = -1;

export interface RenderableIdEntry {
  readonly id: string;
  readonly generation: number;
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
}

export interface OrthographicBoxItem {
  readonly id: string;
  readonly generation: number;
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
  /** World-space center [x, y, z] in meters. */
  readonly center: readonly [number, number, number];
  /** World-space dimensions [width, height, depth] in meters. */
  readonly sizeMeters: readonly [number, number, number];
  /** Positive camera depth to front face in meters. */
  readonly cameraDepthFrontMeters: number;
  /** Must be true; non-opaque geometry fails closed as UNKNOWN. */
  readonly opaque: boolean;
}

export interface OrthographicCameraBounds {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface IdDepthReadbackPolicy {
  readonly antialias: false;
  readonly samples: 0;
  readonly blending: "none";
  readonly filtering: "nearest";
  readonly generateMipmaps: false;
  readonly depthTieEpsilonMeters: number;
}

export const DEFAULT_ID_PASS_POLICY: IdDepthReadbackPolicy = {
  antialias: false,
  samples: 0,
  blending: "none",
  filtering: "nearest",
  generateMipmaps: false,
  depthTieEpsilonMeters: 1e-9
};

export interface IdDepthBuffer {
  readonly viewport: ViewportSpec;
  readonly policy: IdDepthReadbackPolicy;
  /** Table indexed by (slot - 1) for slot >= 1. */
  readonly entries: readonly RenderableIdEntry[];
  /** Length = width * height. 0 = BACKGROUND, -1 = UNKNOWN, >= 1 = entries[slot - 1]. */
  readonly identitySlots: Int32Array;
  /** Positive camera depth in meters; Infinity = BACKGROUND; NaN = UNKNOWN. */
  readonly depthMeters: Float64Array;
  readonly unknownPixelCount: number;
  readonly readbackMs: number;
  readonly complete: boolean;
}

export interface PixelLookupResult {
  readonly status: "IDENTITY" | "BACKGROUND" | "UNKNOWN";
  readonly entry?: RenderableIdEntry;
  readonly depthMeters: number;
}

/**
 * Encodes a positive 1-based slot index (1..16_777_214) into RGB24 bytes.
 * Slot 0 (0x000000) is reserved for BACKGROUND; 0xFFFFFF is reserved for UNKNOWN.
 */
export function encodeSlotToRgb24(slot: number): readonly [number, number, number] {
  if (!Number.isInteger(slot) || slot < 0 || slot > 0xfffffe) {
    return [255, 255, 255];
  }
  const r = (slot >>> 16) & 0xff;
  const g = (slot >>> 8) & 0xff;
  const b = slot & 0xff;
  return [r, g, b];
}

export function decodeRgb24ToSlot(r: number, g: number, b: number, a: number): number {
  if (a !== 255) {
    return ID_BUFFER_UNKNOWN;
  }
  const code = ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
  if (code === 0) return ID_BUFFER_BACKGROUND;
  if (code === 0xffffff) return ID_BUFFER_UNKNOWN;
  return code;
}

/**
 * Creates a Three.js WebGLRenderTarget configured to prevent MSAA/filtering ID corruption.
 */
export function createStrictIdRenderTarget(width: number, height: number): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat
  });
}

/**
 * Creates a flat unlit material with blending strictly disabled for deterministic ID rendering.
 */
export function createStrictIdMaterial(slot: number): THREE.MeshBasicMaterial {
  const [r, g, b] = encodeSlotToRgb24(slot);
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(r / 255, g / 255, b / 255),
    blending: THREE.NoBlending,
    transparent: false,
    depthTest: true,
    depthWrite: true,
    toneMapped: false
  });
}

/**
 * Validates that a WebGL ID pass target & renderer config obey strict anti-corruption rules.
 * Any violation causes callers to mark pixels UNKNOWN rather than trusting corrupted IDs.
 */
export function isIdPassConfigSupported(config: {
  antialias: boolean;
  samples: number;
  blendingDisabled: boolean;
  nearestFiltering: boolean;
}): boolean {
  return !config.antialias && config.samples === 0 && config.blendingDisabled && config.nearestFiltering;
}

/**
 * Deterministic orthographic rasterizer for opaque axis-aligned boxes.
 * Evaluates exact pixel centers (col + 0.5, row + 0.5), marks depth ties and
 * unsupported/non-opaque geometry pixels as UNKNOWN, and measures execution time.
 */
export function rasterizeOrthographicIdBuffer(
  viewport: ViewportSpec,
  camera: OrthographicCameraBounds,
  items: readonly OrthographicBoxItem[],
  policy: IdDepthReadbackPolicy = DEFAULT_ID_PASS_POLICY,
  nowMs: () => number = () => performance.now()
): IdDepthBuffer {
  const tStart = nowMs();
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) {
    throw new RangeError(vpCheck.detail);
  }
  const camW = camera.right - camera.left;
  const camH = camera.top - camera.bottom;
  if (!Number.isFinite(camW) || !Number.isFinite(camH) || camW <= 0 || camH <= 0) {
    throw new RangeError("Invalid orthographic camera bounds");
  }

  const totalPixels = viewport.width * viewport.height;
  const identitySlots = new Int32Array(totalPixels);
  const depthMeters = new Float64Array(totalPixels);
  depthMeters.fill(Number.POSITIVE_INFINITY);

  const entries: RenderableIdEntry[] = items.map((item) => ({
    id: item.id,
    generation: item.generation,
    category: item.category,
    eligible: item.eligible
  }));

  if (!isIdPassConfigSupported({
    antialias: policy.antialias,
    samples: policy.samples,
    blendingDisabled: policy.blending === "none",
    nearestFiltering: policy.filtering === "nearest"
  })) {
    identitySlots.fill(ID_BUFFER_UNKNOWN);
    depthMeters.fill(Number.NaN);
    return {
      viewport,
      policy,
      entries,
      identitySlots,
      depthMeters,
      unknownPixelCount: totalPixels,
      readbackMs: Math.max(0, nowMs() - tStart),
      complete: false
    };
  }

  let complete = true;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]!;
    const slot = i + 1;

    const worldMinX = item.center[0] - item.sizeMeters[0] / 2;
    const worldMaxX = item.center[0] + item.sizeMeters[0] / 2;
    const worldMinY = item.center[1] - item.sizeMeters[1] / 2;
    const worldMaxY = item.center[1] + item.sizeMeters[1] / 2;

    const pxMinX = ((worldMinX - camera.left) / camW) * viewport.width;
    const pxMaxX = ((worldMaxX - camera.left) / camW) * viewport.width;
    const pxMinY = ((camera.top - worldMaxY) / camH) * viewport.height;
    const pxMaxY = ((camera.top - worldMinY) / camH) * viewport.height;

    const bounds = encloseBoundsOutward(pxMinX, pxMinY, pxMaxX, pxMaxY);
    if (!bounds.ok) {
      complete = false;
      continue;
    }

    const colStart = Math.max(0, bounds.value.x0);
    const colEnd = Math.min(viewport.width, bounds.value.x1);
    const rowStart = Math.max(0, bounds.value.y0);
    const rowEnd = Math.min(viewport.height, bounds.value.y1);

    const depthCheck = validatePositiveCameraDepth(item.cameraDepthFrontMeters);
    const itemUnsupported = !item.opaque || !depthCheck.ok;
    if (itemUnsupported) {
      complete = false;
    }

    for (let row = rowStart; row < rowEnd; row += 1) {
      for (let col = colStart; col < colEnd; col += 1) {
        const centerRes = pixelCenter(col, row, viewport);
        if (!centerRes.ok) continue;
        const cx = centerRes.value.x;
        const cy = centerRes.value.y;

        // Half-open pixel-center inclusion matching C05 convention.
        if (cx < pxMinX || cx >= pxMaxX || cy < pxMinY || cy >= pxMaxY) {
          continue;
        }

        const idx = row * viewport.width + col;
        if (itemUnsupported) {
          identitySlots[idx] = ID_BUFFER_UNKNOWN;
          depthMeters[idx] = Number.NaN;
          continue;
        }

        const prevSlot = identitySlots[idx]!;
        const prevDepth = depthMeters[idx]!;
        const depth = depthCheck.value;

        if (prevSlot === ID_BUFFER_UNKNOWN) {
          // Remain UNKNOWN if an unsupported/tie pixel was already marked here unless strictly in front.
          continue;
        }

        if (prevSlot === ID_BUFFER_BACKGROUND) {
          identitySlots[idx] = slot;
          depthMeters[idx] = depth;
          continue;
        }

        const diff = depth - prevDepth;
        if (Math.abs(diff) <= policy.depthTieEpsilonMeters) {
          // Exact or epsilon depth tie -> fail closed as UNKNOWN (S09, C08).
          identitySlots[idx] = ID_BUFFER_UNKNOWN;
          depthMeters[idx] = Number.NaN;
        } else if (diff < 0) {
          identitySlots[idx] = slot;
          depthMeters[idx] = depth;
        }
      }
    }
  }

  let unknownPixelCount = 0;
  for (let idx = 0; idx < totalPixels; idx += 1) {
    if (identitySlots[idx] === ID_BUFFER_UNKNOWN) {
      unknownPixelCount += 1;
    }
  }

  return {
    viewport,
    policy,
    entries,
    identitySlots,
    depthMeters,
    unknownPixelCount,
    readbackMs: Math.max(0, nowMs() - tStart),
    complete
  };
}

export function lookupIdDepthPixel(
  buffer: IdDepthBuffer,
  col: number,
  row: number
): PixelLookupResult {
  if (
    !Number.isInteger(col) ||
    !Number.isInteger(row) ||
    col < 0 ||
    col >= buffer.viewport.width ||
    row < 0 ||
    row >= buffer.viewport.height
  ) {
    return { status: "UNKNOWN", depthMeters: Number.NaN };
  }
  const idx = row * buffer.viewport.width + col;
  const slot = buffer.identitySlots[idx]!;
  const depth = buffer.depthMeters[idx]!;

  if (slot === ID_BUFFER_UNKNOWN) {
    return { status: "UNKNOWN", depthMeters: Number.NaN };
  }
  if (slot === ID_BUFFER_BACKGROUND) {
    return { status: "BACKGROUND", depthMeters: Number.POSITIVE_INFINITY };
  }
  const entry = buffer.entries[slot - 1];
  if (!entry) {
    return { status: "UNKNOWN", depthMeters: Number.NaN };
  }
  return { status: "IDENTITY", entry, depthMeters: depth };
}
