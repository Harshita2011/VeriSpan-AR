import type { SourceIdentityCategory } from "@verispan/schema";
import * as THREE from "three";

export interface AssemblyObjectSpec {
  readonly id: string;
  readonly generation: number;
  readonly label: string;
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
  readonly sizeMeters: readonly [number, number, number];
  readonly basePosition: readonly [number, number, number];
  readonly motionAmplitude: readonly [number, number, number];
  readonly frequencyHz: number;
  readonly colorHex: string;
}

export interface AssemblyTaskPanelSpec {
  readonly id: string;
  readonly generation: number;
  readonly label: string;
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
  readonly sizeMeters: readonly [number, number, number];
  readonly basePosition: readonly [number, number, number];
  readonly colorHex: string;
}

export interface AssemblyCameraSpec {
  readonly kind: "orthographic";
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly near: number;
  readonly far: number;
  readonly position: readonly [number, number, number];
}

export interface AssemblySceneSpec {
  readonly schemaVersion: string;
  readonly sceneId: string;
  readonly defaultSeed: number;
  readonly camera: AssemblyCameraSpec;
  readonly taskPanel: AssemblyTaskPanelSpec;
  readonly objects: readonly AssemblyObjectSpec[];
}

export interface EvaluatedObjectPose {
  readonly id: string;
  readonly generation: number;
  readonly label: string;
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
  readonly center: readonly [number, number, number];
  readonly sizeMeters: readonly [number, number, number];
  readonly colorHex: string;
  /** Positive camera depth in meters (camera at z = camera.position[2] looking along -Z). */
  readonly cameraDepthFrontMeters: number;
  readonly cameraDepthBackMeters: number;
}

export interface EvaluatedAssemblyState {
  readonly sceneId: string;
  readonly seed: number;
  readonly monotonicMs: number;
  readonly taskPanel: EvaluatedObjectPose;
  readonly objects: readonly EvaluatedObjectPose[];
}

/**
 * Deterministic Mulberry32 PRNG for repeatable scene phase/offset generation.
 */
export function createDeterministicPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates deterministic world-space poses and positive camera depths for a given seed and monotonicMs.
 */
export function evaluateAssemblyState(
  spec: AssemblySceneSpec,
  seed: number,
  monotonicMs: number
): EvaluatedAssemblyState {
  if (!Number.isInteger(seed)) {
    throw new RangeError(`Assembly seed must be an integer, got ${seed}`);
  }
  if (!Number.isFinite(monotonicMs) || monotonicMs < 0) {
    throw new RangeError(`monotonicMs must be finite >= 0, got ${monotonicMs}`);
  }

  const rng = createDeterministicPrng(seed);
  const timeSec = monotonicMs / 1000;
  const camZ = spec.camera.position[2];

  const panelHalfZ = spec.taskPanel.sizeMeters[2] / 2;
  const taskPanel: EvaluatedObjectPose = {
    id: spec.taskPanel.id,
    generation: spec.taskPanel.generation,
    label: spec.taskPanel.label,
    category: spec.taskPanel.category,
    eligible: spec.taskPanel.eligible,
    center: [...spec.taskPanel.basePosition],
    sizeMeters: [...spec.taskPanel.sizeMeters],
    colorHex: spec.taskPanel.colorHex,
    cameraDepthFrontMeters: camZ - (spec.taskPanel.basePosition[2] + panelHalfZ),
    cameraDepthBackMeters: camZ - (spec.taskPanel.basePosition[2] - panelHalfZ)
  };

  const objects: EvaluatedObjectPose[] = spec.objects.map((obj) => {
    const phaseX = rng() * Math.PI * 2;
    const phaseY = rng() * Math.PI * 2;
    const omega = 2 * Math.PI * obj.frequencyHz;
    const x = obj.basePosition[0] + obj.motionAmplitude[0] * Math.sin(omega * timeSec + phaseX);
    const y = obj.basePosition[1] + obj.motionAmplitude[1] * Math.cos(omega * timeSec + phaseY);
    const z = obj.basePosition[2];
    const halfZ = obj.sizeMeters[2] / 2;
    return {
      id: obj.id,
      generation: obj.generation,
      label: obj.label,
      category: obj.category,
      eligible: obj.eligible,
      center: [x, y, z],
      sizeMeters: [...obj.sizeMeters],
      colorHex: obj.colorHex,
      cameraDepthFrontMeters: camZ - (z + halfZ),
      cameraDepthBackMeters: camZ - (z - halfZ)
    };
  });

  return {
    sceneId: spec.sceneId,
    seed,
    monotonicMs,
    taskPanel,
    objects
  };
}

export interface AssemblyThreeHandles {
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  readonly meshesById: ReadonlyMap<string, THREE.Mesh>;
  applyState(state: EvaluatedAssemblyState): void;
  dispose(): void;
}

/**
 * Builds the procedural Three.js assembly scene with orthographic camera, lighting,
 * task panel, two selectable parts, and one opaque blocker.
 */
export function buildAssemblyThreeScene(spec: AssemblySceneSpec): AssemblyThreeHandles {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#eef3f8");

  const camera = new THREE.OrthographicCamera(
    spec.camera.left,
    spec.camera.right,
    spec.camera.top,
    spec.camera.bottom,
    spec.camera.near,
    spec.camera.far
  );
  camera.position.set(spec.camera.position[0], spec.camera.position[1], spec.camera.position[2]);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const ambient = new THREE.AmbientLight("#ffffff", 0.72);
  const keyLight = new THREE.DirectionalLight("#ffffff", 0.95);
  keyLight.position.set(1.5, 2.2, 4.0);
  scene.add(ambient);
  scene.add(keyLight);

  const meshesById = new Map<string, THREE.Mesh>();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const registerBox = (
    id: string,
    generation: number,
    label: string,
    category: SourceIdentityCategory,
    eligible: boolean,
    size: readonly [number, number, number],
    pos: readonly [number, number, number],
    colorHex: string
  ) => {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const material = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.55,
      metalness: 0.08
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.name = id;
    mesh.userData = { id, generation, label, category, eligible };
    scene.add(mesh);
    meshesById.set(id, mesh);
    geometries.push(geometry);
    materials.push(material);
  };

  registerBox(
    spec.taskPanel.id,
    spec.taskPanel.generation,
    spec.taskPanel.label,
    spec.taskPanel.category,
    spec.taskPanel.eligible,
    spec.taskPanel.sizeMeters,
    spec.taskPanel.basePosition,
    spec.taskPanel.colorHex
  );

  for (const obj of spec.objects) {
    registerBox(
      obj.id,
      obj.generation,
      obj.label,
      obj.category,
      obj.eligible,
      obj.sizeMeters,
      obj.basePosition,
      obj.colorHex
    );
  }

  return {
    scene,
    camera,
    meshesById,
    applyState(state: EvaluatedAssemblyState) {
      const panelMesh = meshesById.get(state.taskPanel.id);
      if (panelMesh) {
        panelMesh.position.set(
          state.taskPanel.center[0],
          state.taskPanel.center[1],
          state.taskPanel.center[2]
        );
        panelMesh.updateMatrixWorld();
      }
      for (const obj of state.objects) {
        const mesh = meshesById.get(obj.id);
        if (mesh) {
          mesh.position.set(obj.center[0], obj.center[1], obj.center[2]);
          mesh.userData["generation"] = obj.generation;
          mesh.updateMatrixWorld();
        }
      }
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    }
  };
}

/**
 * Analytic orthographic pick at normalized viewport coordinates [0, 1) x [0, 1)
 * using evaluated scene boxes (used for deterministic pick verification without WebGL readback).
 */
export function pickEvaluatedAssemblyAtNormalized(
  spec: AssemblySceneSpec,
  state: EvaluatedAssemblyState,
  normX: number,
  normY: number
): EvaluatedObjectPose | null {
  if (!Number.isFinite(normX) || !Number.isFinite(normY) || normX < 0 || normX >= 1 || normY < 0 || normY >= 1) {
    return null;
  }
  const worldX = spec.camera.left + normX * (spec.camera.right - spec.camera.left);
  // Top-left image y=0 maps to camera.top; y=1 maps to camera.bottom.
  const worldY = spec.camera.top - normY * (spec.camera.top - spec.camera.bottom);

  const candidates = [...state.objects, state.taskPanel];
  let best: EvaluatedObjectPose | null = null;

  for (const obj of candidates) {
    const hx = obj.sizeMeters[0] / 2;
    const hy = obj.sizeMeters[1] / 2;
    const x0 = obj.center[0] - hx;
    const x1 = obj.center[0] + hx;
    const y0 = obj.center[1] - hy;
    const y1 = obj.center[1] + hy;
    // Half-open in world X/Y matching rasterization edge convention.
    if (worldX >= x0 && worldX < x1 && worldY > y0 && worldY <= y1) {
      if (!best || obj.cameraDepthFrontMeters < best.cameraDepthFrontMeters) {
        best = obj;
      }
    }
  }
  return best;
}
