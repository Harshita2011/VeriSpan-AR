import type { ViewportSpec } from "@verispan/schema";
import shelvingFixture from "../../../../fixtures/scenes/shelving.json";
import {
  evaluateAssemblyState,
  type AssemblyObjectSpec,
  type AssemblySceneSpec,
  type EvaluatedAssemblyState
} from "./assembly";
import { renderAssemblyIdDepthFrame, type RenderedFrameBundle } from "./renderFrame";

export const ASSEMBLY_TUNING_SEEDS = [42, 77, 108] as const;
export const SHELVING_TUNING_SEEDS = [201, 202, 203] as const;
export const SHELVING_HELD_OUT_SEEDS = [301, 302, 303, 304] as const;

export const DEFAULT_SHELVING_SPEC = shelvingFixture as unknown as AssemblySceneSpec;

export function generateDenseShelvingSpec(options?: {
  readonly rows?: number;
  readonly cols?: number;
  readonly defaultSeed?: number;
}): AssemblySceneSpec {
  const rows = options?.rows ?? 3;
  const cols = options?.cols ?? 4;
  const defaultSeed = options?.defaultSeed ?? 201;

  const objects: AssemblyObjectSpec[] = [];
  const palette = ["#087e83", "#1c6b9a", "#0b876e", "#1e7a8c"] as const;

  for (let r = 0; r < rows; r += 1) {
    const y = ((rows - 1) / 2 - r) * 0.44;
    for (let c = 0; c < cols; c += 1) {
      const x = (c - (cols - 1) / 2) * 0.6;
      const idx = r * cols + c;
      objects.push({
        id: `shelf-r${r + 1}-c${c + 1}`,
        generation: 1,
        label: `Rack R${r + 1}-C${c + 1} Bin`,
        category: "SELECTABLE",
        eligible: true,
        sizeMeters: [0.48, 0.3, 0.14],
        basePosition: [x, y, 0.0],
        motionAmplitude: [0.04 + (idx % 2) * 0.01, 0.02, 0.0],
        frequencyHz: 0.24 + (idx % 5) * 0.03,
        colorHex: palette[idx % palette.length]!
      });
    }
  }

  objects.push(
    {
      id: "shelf-divider-mid",
      generation: 1,
      label: "Shelf Crossbar Divider",
      category: "BLOCKER",
      eligible: false,
      sizeMeters: [2.7, 0.08, 0.18],
      basePosition: [0.0, 0.22, 0.22],
      motionAmplitude: [0.0, 0.0, 0.0],
      frequencyHz: 0.0,
      colorHex: "#4b5563"
    },
    {
      id: "gantry-occluder-a",
      generation: 1,
      label: "Gantry Sweeper Arm A",
      category: "BLOCKER",
      eligible: false,
      sizeMeters: [0.38, 0.92, 0.14],
      basePosition: [-0.32, 0.05, 0.38],
      motionAmplitude: [0.75, 0.08, 0.0],
      frequencyHz: 0.44,
      colorHex: "#64748b"
    },
    {
      id: "gantry-occluder-b",
      generation: 1,
      label: "Gantry Sweeper Arm B",
      category: "BLOCKER",
      eligible: false,
      sizeMeters: [0.34, 0.72, 0.14],
      basePosition: [0.42, -0.18, 0.42],
      motionAmplitude: [0.65, 0.06, 0.0],
      frequencyHz: 0.39,
      colorHex: "#475569"
    }
  );

  return {
    schemaVersion: "1.0.0",
    sceneId: `shelving-dense-${rows}x${cols}`,
    defaultSeed,
    camera: DEFAULT_SHELVING_SPEC.camera,
    taskPanel: DEFAULT_SHELVING_SPEC.taskPanel,
    objects
  };
}

export function evaluateShelvingState(
  seed: number,
  monotonicMs: number,
  spec: AssemblySceneSpec = DEFAULT_SHELVING_SPEC
): EvaluatedAssemblyState {
  return evaluateAssemblyState(spec, seed, monotonicMs);
}

export function renderShelvingIdDepthFrame(
  seed: number,
  monotonicMs: number,
  viewport: ViewportSpec,
  spec: AssemblySceneSpec = DEFAULT_SHELVING_SPEC
): RenderedFrameBundle {
  const state = evaluateShelvingState(seed, monotonicMs, spec);
  return renderAssemblyIdDepthFrame(spec, state, viewport);
}
