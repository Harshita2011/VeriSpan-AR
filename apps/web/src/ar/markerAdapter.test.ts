import { describe, expect, it } from "vitest";
import {
  PlanarMarkerAdapter,
  generateMarkerSvg,
  isClockwiseNonDegenerateQuad,
  renderMarkerToRgba
} from "./markerAdapter";

describe("C10 Planar Marker Tracking Adapter Spike", () => {
  it("detects known generated ARUCO_MIP_36h12 marker and verifies canonical clockwise corners", () => {
    const adapter = new PlanarMarkerAdapter({
      dictionaryName: "ARUCO_MIP_36h12",
      expectedMarkerId: 7
    });

    const image = renderMarkerToRgba({
      markerId: 7,
      dictionaryName: "ARUCO_MIP_36h12",
      imageWidth: 320,
      imageHeight: 240,
      cellSizePx: 16,
      offsetX: 96,
      offsetY: 56,
      rotateQuarterTurns: 0
    });

    const result = adapter.detect(image);
    expect(result.status).toBe("TRACKED");
    expect(result.poseClaimed).toBe(false);
    expect(result.markers).toHaveLength(1);

    const marker = result.markers[0]!;
    expect(marker.id).toBe(7);
    expect(marker.hammingDistance).toBe(0);
    expect(marker.clockwiseValid).toBe(true);

    // Canonical unrotated order: [TL, TR, BR, BL]
    const [tl, tr, br, bl] = marker.corners;
    expect(tl.x).toBeLessThan(tr.x);
    expect(bl.x).toBeLessThan(br.x);
    expect(tl.y).toBeLessThan(bl.y);
    expect(tr.y).toBeLessThan(br.y);
    expect(isClockwiseNonDegenerateQuad(marker.corners)).toBe(true);
  });

  it("preserves canonical marker corner identity under 90-degree clockwise rotation", () => {
    const adapter = new PlanarMarkerAdapter({
      dictionaryName: "ARUCO_MIP_36h12",
      expectedMarkerId: 7
    });

    const rotatedImage = renderMarkerToRgba({
      markerId: 7,
      dictionaryName: "ARUCO_MIP_36h12",
      imageWidth: 320,
      imageHeight: 240,
      cellSizePx: 16,
      offsetX: 96,
      offsetY: 56,
      rotateQuarterTurns: 1
    });

    const result = adapter.detect(rotatedImage);
    expect(result.status).toBe("TRACKED");
    expect(result.markers).toHaveLength(1);

    const [tl, tr, br, bl] = result.markers[0]!.corners;
    // After 90 deg CW rotation, marker's canonical TL corner sits on the right-top of the image!
    expect(tl.x).toBeGreaterThan(bl.x);
    expect(tr.y).toBeGreaterThan(tl.y);
    expect(br.x).toBeLessThan(tr.x);
  });

  it("returns NO_TRACKING when marker is absent or mismatched and INVALID_INPUT on bad buffers", () => {
    const adapter = new PlanarMarkerAdapter({
      dictionaryName: "ARUCO_MIP_36h12",
      expectedMarkerId: 7
    });

    const blank = new Uint8ClampedArray(320 * 240 * 4).fill(255);
    const absent = adapter.detect({ width: 320, height: 240, data: blank });
    expect(absent.status).toBe("NO_TRACKING");
    expect(absent.reason).toBe("NO_TRACKING");
    expect(absent.markers).toHaveLength(0);

    const wrongId = renderMarkerToRgba({
      markerId: 12,
      dictionaryName: "ARUCO_MIP_36h12",
      imageWidth: 320,
      imageHeight: 240,
      cellSizePx: 16
    });
    expect(adapter.detect(wrongId).status).toBe("NO_TRACKING");

    const invalid = adapter.detect({ width: 320, height: 240, data: new Uint8ClampedArray(10) });
    expect(invalid.status).toBe("INVALID_INPUT");
    expect(invalid.reason).toBe("INVALID_COORDINATE");
  });

  it("generates printable SVG markers", () => {
    const svg = generateMarkerSvg(7, "ARUCO_MIP_36h12");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('viewBox="0 0 10 10"');
  });
});
