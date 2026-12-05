import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateAssemblyState, type AssemblySceneSpec } from "./assembly";
import {
  DEFAULT_ID_PASS_POLICY,
  decodeRgb24ToSlot,
  encodeSlotToRgb24,
  isIdPassConfigSupported,
  lookupIdDepthPixel,
  rasterizeOrthographicIdBuffer,
  type OrthographicBoxItem
} from "./idBuffer";
import { renderAssemblyIdDepthFrame } from "./renderFrame";

const fixturePath = path.resolve(import.meta.dirname, "../../../../fixtures/scenes/assembly.json");
const assemblySpec = JSON.parse(readFileSync(fixturePath, "utf8")) as AssemblySceneSpec;

describe("C08 Renderer Identity & Depth Buffers", () => {
  const viewport = { width: 100, height: 100, dpr: 1 };
  const camera = { left: 0, right: 100, top: 100, bottom: 0 };

  it("rasterizes known rectangle fixtures including background, occlusion, and depth ties", () => {
    const items: OrthographicBoxItem[] = [
      {
        id: "target-a",
        generation: 1,
        category: "SELECTABLE",
        eligible: true,
        center: [30, 50, 0],
        sizeMeters: [40, 40, 1], // x in [10, 50), y in [30, 70) -> image row in [30, 70)
        cameraDepthFrontMeters: 2.0,
        opaque: true
      },
      {
        id: "blocker-b",
        generation: 1,
        category: "BLOCKER",
        eligible: false,
        center: [45, 50, 0.5],
        sizeMeters: [20, 40, 1], // x in [35, 55), strictly in front of target-a
        cameraDepthFrontMeters: 1.5,
        opaque: true
      },
      {
        id: "tie-c",
        generation: 1,
        category: "SELECTABLE",
        eligible: true,
        center: [70, 50, 0],
        sizeMeters: [20, 20, 1], // x in [60, 80)
        cameraDepthFrontMeters: 2.0,
        opaque: true
      },
      {
        id: "tie-d",
        generation: 1,
        category: "SELECTABLE",
        eligible: true,
        center: [75, 50, 0],
        sizeMeters: [20, 20, 1], // x in [65, 85), overlaps [65, 80) at identical depth 2.0
        cameraDepthFrontMeters: 2.0,
        opaque: true
      }
    ];

    const buf = rasterizeOrthographicIdBuffer(viewport, camera, items);

    // Background corner (5, 5)
    expect(lookupIdDepthPixel(buf, 5, 5)).toEqual({
      status: "BACKGROUND",
      depthMeters: Number.POSITIVE_INFINITY
    });

    // Unoccluded target-a pixel (20, 50)
    const hitA = lookupIdDepthPixel(buf, 20, 50);
    expect(hitA.status).toBe("IDENTITY");
    expect(hitA.entry?.id).toBe("target-a");
    expect(hitA.depthMeters).toBe(2.0);

    // Occluded by blocker-b at (40, 50)
    const hitBlocker = lookupIdDepthPixel(buf, 40, 50);
    expect(hitBlocker.status).toBe("IDENTITY");
    expect(hitBlocker.entry?.id).toBe("blocker-b");
    expect(hitBlocker.entry?.eligible).toBe(false);
    expect(hitBlocker.depthMeters).toBe(1.5);

    // Depth tie region (70, 50) -> must fail closed as UNKNOWN
    const hitTie = lookupIdDepthPixel(buf, 70, 50);
    expect(hitTie.status).toBe("UNKNOWN");
    expect(buf.unknownPixelCount).toBeGreaterThan(0);

    // Non-overlapping portion of tie-c (62, 50) -> valid target tie-c
    expect(lookupIdDepthPixel(buf, 62, 50).entry?.id).toBe("tie-c");
  });

  it("marks non-opaque geometry and unsupported antialias/multisample configs UNKNOWN", () => {
    const nonOpaque: OrthographicBoxItem[] = [
      {
        id: "glass-part",
        generation: 1,
        category: "SELECTABLE",
        eligible: true,
        center: [50, 50, 0],
        sizeMeters: [20, 20, 1],
        cameraDepthFrontMeters: 1.0,
        opaque: false
      }
    ];
    const buf = rasterizeOrthographicIdBuffer(viewport, camera, nonOpaque);
    expect(buf.complete).toBe(false);
    expect(lookupIdDepthPixel(buf, 50, 50).status).toBe("UNKNOWN");

    expect(
      isIdPassConfigSupported({
        antialias: true,
        samples: 0,
        blendingDisabled: true,
        nearestFiltering: true
      })
    ).toBe(false);
    expect(
      isIdPassConfigSupported({
        antialias: false,
        samples: 4,
        blendingDisabled: true,
        nearestFiltering: true
      })
    ).toBe(false);
  });

  it("encodes/decodes RGB24 slots and measures assembly ID+depth frame readback cost", () => {
    for (const slot of [0, 1, 42, 65537, 0xfffffe]) {
      const [r, g, b] = encodeSlotToRgb24(slot);
      expect(decodeRgb24ToSlot(r, g, b, 255)).toBe(slot);
    }
    expect(decodeRgb24ToSlot(1, 2, 3, 128)).toBe(-1); // Blended alpha rejected as UNKNOWN
    expect(decodeRgb24ToSlot(255, 255, 255, 255)).toBe(-1);

    const state = evaluateAssemblyState(assemblySpec, 42, 250);
    const frame = renderAssemblyIdDepthFrame(
      assemblySpec,
      state,
      { width: 320, height: 180, dpr: 1 },
      DEFAULT_ID_PASS_POLICY
    );
    expect(frame.idDepthBuffer.complete).toBe(true);
    expect(frame.idDepthBuffer.identitySlots.length).toBe(320 * 180);
    expect(frame.idDepthBuffer.readbackMs).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(frame.idDepthBuffer.readbackMs)).toBe(true);
  });
});
