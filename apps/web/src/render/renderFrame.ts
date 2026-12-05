import type { ViewportSpec } from "@verispan/schema";
import { validateViewport } from "@verispan/core";
import type { AssemblySceneSpec, EvaluatedAssemblyState } from "./assembly";
import {
  DEFAULT_ID_PASS_POLICY,
  rasterizeOrthographicIdBuffer,
  type IdDepthBuffer,
  type IdDepthReadbackPolicy,
  type OrthographicBoxItem
} from "./idBuffer";

export interface RenderedFrameBundle {
  readonly sceneId: string;
  readonly seed: number;
  readonly monotonicMs: number;
  readonly viewport: ViewportSpec;
  readonly idDepthBuffer: IdDepthBuffer;
  readonly policy: IdDepthReadbackPolicy;
}

/**
 * Renders a deterministic identity and depth buffer frame for an evaluated assembly scene.
 * Enforces opaque-only, antialias-off, blending-off, nearest-filter readback semantics.
 */
export function renderAssemblyIdDepthFrame(
  spec: AssemblySceneSpec,
  state: EvaluatedAssemblyState,
  viewport: ViewportSpec,
  policy: IdDepthReadbackPolicy = DEFAULT_ID_PASS_POLICY
): RenderedFrameBundle {
  const vpCheck = validateViewport(viewport);
  if (!vpCheck.ok) {
    throw new RangeError(vpCheck.detail);
  }

  const items: OrthographicBoxItem[] = [
    {
      id: state.taskPanel.id,
      generation: state.taskPanel.generation,
      category: state.taskPanel.category,
      eligible: state.taskPanel.eligible,
      center: state.taskPanel.center,
      sizeMeters: state.taskPanel.sizeMeters,
      cameraDepthFrontMeters: state.taskPanel.cameraDepthFrontMeters,
      opaque: true
    },
    ...state.objects.map((obj) => ({
      id: obj.id,
      generation: obj.generation,
      category: obj.category,
      eligible: obj.eligible,
      center: obj.center,
      sizeMeters: obj.sizeMeters,
      cameraDepthFrontMeters: obj.cameraDepthFrontMeters,
      opaque: true
    }))
  ];

  const idDepthBuffer = rasterizeOrthographicIdBuffer(
    viewport,
    {
      left: spec.camera.left,
      right: spec.camera.right,
      top: spec.camera.top,
      bottom: spec.camera.bottom
    },
    items,
    policy
  );

  return {
    sceneId: state.sceneId,
    seed: state.seed,
    monotonicMs: state.monotonicMs,
    viewport,
    idDepthBuffer,
    policy
  };
}
