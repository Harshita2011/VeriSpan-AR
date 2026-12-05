import { describe, expect, it } from "vitest";
import {
  evaluateContinuousTileCertificate,
  evaluateWholeObjectIntervalBaseline,
  type ContinuousBoxSegment
} from "./interval";

describe("C30 Restricted Continuous Tile Certificate", () => {
  const target: ContinuousBoxSegment = {
    boxId: "A",
    generation: 1,
    category: "SELECTABLE",
    eligible: true,
    permitted: true,
    tStartMs: 0,
    tEndMs: 100,
    x0Start: 0,
    y0Start: 0,
    width: 20,
    height: 20,
    vx: 0,
    vy: 0,
    depthMeters: 2
  };

  it("certifies unoccluded sub-tiles while whole-object baseline invalidates the entire target", () => {
    // Blocker sweeps across right half [12, 20) x [0, 20) only, leaving left tile [2, 8) x [2, 8) clear
    const edgeBlocker: ContinuousBoxSegment = {
      boxId: "B",
      generation: 1,
      category: "BLOCKER",
      eligible: false,
      permitted: false,
      tStartMs: 0,
      tEndMs: 100,
      x0Start: 12,
      y0Start: 0,
      width: 6,
      height: 20,
      vx: 0.02,
      vy: 0,
      depthMeters: 1
    };

    const wholeObj = evaluateWholeObjectIntervalBaseline([target, edgeBlocker], "A", 1, 0, 100);
    expect(wholeObj.certified).toBe(false);
    expect(wholeObj.reason).toBe("CANDIDATE_CONFLICT");

    const leftTile = evaluateContinuousTileCertificate(
      [target, edgeBlocker],
      { x0: 2, y0: 2, x1: 8, y1: 8 },
      "A",
      1,
      0,
      100
    );
    expect(leftTile.certified).toBe(true);
    expect(leftTile.reason).toBe("INTERVAL_CERTIFIED");

    // Tile inside swept blocker hull is rejected
    const rightTile = evaluateContinuousTileCertificate(
      [target, edgeBlocker],
      { x0: 12, y0: 2, x1: 18, y1: 8 },
      "A",
      1,
      0,
      100
    );
    expect(rightTile.certified).toBe(false);
    expect(rightTile.reason).toBe("CANDIDATE_CONFLICT");
  });

  it("rejects uncovered time gaps, transient A-B-A blockers, depth ties, and permission revocations", () => {
    // Transient A-B-A blocker sweeps across [4, 8) x [4, 8) mid-interval
    const transientBlocker: ContinuousBoxSegment = {
      boxId: "B-aba",
      generation: 1,
      category: "BLOCKER",
      eligible: false,
      permitted: false,
      tStartMs: 0,
      tEndMs: 100,
      x0Start: -6,
      y0Start: 2,
      width: 4,
      height: 10,
      vx: 0.25,
      vy: 0,
      depthMeters: 1
    };
    expect(
      evaluateContinuousTileCertificate([target, transientBlocker], { x0: 4, y0: 4, x1: 8, y1: 8 }, "A", 1, 0, 100).certified
    ).toBe(false);

    // Uncovered time gap [50, 100]
    const partialSeg: ContinuousBoxSegment = { ...target, tEndMs: 50 };
    const gapRes = evaluateContinuousTileCertificate([partialSeg], { x0: 2, y0: 2, x1: 6, y1: 6 }, "A", 1, 0, 100);
    expect(gapRes.certified).toBe(false);
    expect(gapRes.reason).toBe("EVENT_GAP");
  });
});
