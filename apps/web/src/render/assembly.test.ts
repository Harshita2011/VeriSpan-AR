import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildAssemblyThreeScene,
  evaluateAssemblyState,
  pickEvaluatedAssemblyAtNormalized,
  type AssemblySceneSpec
} from "./assembly";

const fixturePath = path.resolve(import.meta.dirname, "../../../../fixtures/scenes/assembly.json");
const assemblySpec = JSON.parse(readFileSync(fixturePath, "utf8")) as AssemblySceneSpec;

describe("C07 Procedural Assembly Scene", () => {
  it("reproduces identical geometry deterministically for the same seed and monotonicMs", () => {
    const a = evaluateAssemblyState(assemblySpec, 42, 750);
    const b = evaluateAssemblyState(assemblySpec, 42, 750);
    const c = evaluateAssemblyState(assemblySpec, 99, 750);

    expect(a).toEqual(b);
    expect(a.objects).not.toEqual(c.objects);
  });

  it("distinguishes identity+generation from display labels and preserves positive camera depth", () => {
    const state = evaluateAssemblyState(assemblySpec, 42, 0);
    for (const obj of [state.taskPanel, ...state.objects]) {
      expect(obj.id).toBeTruthy();
      expect(obj.generation).toBeGreaterThanOrEqual(1);
      expect(obj.label).not.toBe(obj.id);
      expect(obj.cameraDepthFrontMeters).toBeGreaterThan(0);
    }
    const handles = buildAssemblyThreeScene(assemblySpec);
    handles.applyState(state);
    expect(handles.meshesById.size).toBe(4);
    expect(handles.meshesById.get("part-alpha")?.userData["generation"]).toBe(1);
    expect(handles.meshesById.get("blocker-shield")?.userData["eligible"]).toBe(false);
    handles.dispose();
  });

  it("picks center, boundary, background panel, and front-occluding blocker accurately", () => {
    const state = evaluateAssemblyState(assemblySpec, 42, 0);
    const worldToNorm = (wx: number, wy: number) => ({
      nx: (wx - assemblySpec.camera.left) / (assemblySpec.camera.right - assemblySpec.camera.left),
      ny: (assemblySpec.camera.top - wy) / (assemblySpec.camera.top - assemblySpec.camera.bottom)
    });

    // Pick center of part-beta (guaranteed unoccluded at t=0)
    const beta = state.objects.find((o) => o.id === "part-beta")!;
    const betaCenter = worldToNorm(beta.center[0], beta.center[1]);
    expect(pickEvaluatedAssemblyAtNormalized(assemblySpec, state, betaCenter.nx, betaCenter.ny)?.id).toBe("part-beta");

    // Pick near right edge of part-beta (just inside vs just outside)
    const insideEdge = worldToNorm(beta.center[0] + beta.sizeMeters[0] / 2 - 0.005, beta.center[1]);
    expect(pickEvaluatedAssemblyAtNormalized(assemblySpec, state, insideEdge.nx, insideEdge.ny)?.id).toBe("part-beta");
    const outsideEdge = worldToNorm(beta.center[0] + beta.sizeMeters[0] / 2 + 0.005, beta.center[1]);
    expect(pickEvaluatedAssemblyAtNormalized(assemblySpec, state, outsideEdge.nx, outsideEdge.ny)?.id).toBe("panel-workcell");

    // Pick center of blocker-shield (in front of panel and parts at z=0.35)
    const blocker = state.objects.find((o) => o.id === "blocker-shield")!;
    const blockerCenter = worldToNorm(blocker.center[0], blocker.center[1]);
    const pickedBlocker = pickEvaluatedAssemblyAtNormalized(assemblySpec, state, blockerCenter.nx, blockerCenter.ny);
    expect(pickedBlocker?.id).toBe("blocker-shield");
    expect(pickedBlocker?.eligible).toBe(false);

    // Pick outside panel -> null background void
    const corner = worldToNorm(-1.55, 0.85);
    expect(pickEvaluatedAssemblyAtNormalized(assemblySpec, state, corner.nx, corner.ny)).toBeNull();
  });
});
