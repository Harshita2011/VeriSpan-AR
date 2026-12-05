import { describe, expect, it } from "vitest";
import {
  ASSEMBLY_TUNING_SEEDS,
  DEFAULT_SHELVING_SPEC,
  SHELVING_HELD_OUT_SEEDS,
  SHELVING_TUNING_SEEDS,
  evaluateShelvingState,
  generateDenseShelvingSpec,
  renderShelvingIdDepthFrame
} from "./shelving";

describe("C35 Dense Shelving Scene", () => {
  it("keeps tuning seeds and held-out seeds disjoint from assembly seeds", () => {
    const assemblySet = new Set<number>(ASSEMBLY_TUNING_SEEDS);
    const shelvingTuneSet = new Set<number>(SHELVING_TUNING_SEEDS);
    for (const s of SHELVING_TUNING_SEEDS) {
      expect(assemblySet.has(s)).toBe(false);
    }
    for (const h of SHELVING_HELD_OUT_SEEDS) {
      expect(assemblySet.has(h)).toBe(false);
      expect(shelvingTuneSet.has(h)).toBe(false);
    }
  });

  it("renders deterministic dense rows, adjacent controls, and moving occluders", () => {
    expect(DEFAULT_SHELVING_SPEC.objects.filter((o) => o.category === "SELECTABLE")).toHaveLength(12);
    expect(DEFAULT_SHELVING_SPEC.objects.filter((o) => o.category === "BLOCKER")).toHaveLength(3);

    const vp = { width: 160, height: 90, dpr: 1 };
    const f1 = renderShelvingIdDepthFrame(SHELVING_TUNING_SEEDS[0], 120, vp);
    const f2 = renderShelvingIdDepthFrame(SHELVING_TUNING_SEEDS[0], 120, vp);
    expect(f1.idDepthBuffer.identitySlots).toEqual(f2.idDepthBuffer.identitySlots);

    const sAlt = evaluateShelvingState(SHELVING_HELD_OUT_SEEDS[0], 120);
    const sTune = evaluateShelvingState(SHELVING_TUNING_SEEDS[0], 120);
    expect(sAlt.objects[0]!.center).not.toEqual(sTune.objects[0]!.center);

    const generated = generateDenseShelvingSpec({ rows: 2, cols: 3, defaultSeed: 205 });
    expect(generated.objects.filter((o) => o.category === "SELECTABLE")).toHaveLength(6);
  });
});
