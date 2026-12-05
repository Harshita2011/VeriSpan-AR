import { useEffect, useRef } from "react";
import * as THREE from "three";
import assemblyFixture from "../../../../fixtures/scenes/assembly.json";
import {
  buildAssemblyThreeScene,
  evaluateAssemblyState,
  type AssemblySceneSpec
} from "./assembly";

const spec = assemblyFixture as unknown as AssemblySceneSpec;

export function AssemblyCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "WebGL context unavailable";
      const fallback = document.createElement("div");
      fallback.className = "empty-state";
      fallback.setAttribute("role", "status");
      fallback.style.padding = "16px";
      const heading = document.createElement("h2");
      heading.textContent = "SIMULATED Assembly Preview (WebGL Fallback)";
      const note = document.createElement("p");
      note.className = "muted-note";
      note.textContent = `WebGL renderer unavailable (${msg}). Deterministic geometry remains testable offline.`;
      fallback.append(heading, note);
      container.replaceChildren(fallback);
      return () => {
        fallback.remove();
      };
    }

    const width = Math.max(320, container.clientWidth || 640);
    const height = Math.max(180, Math.round((width * 9) / 16));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.setAttribute("aria-label", "Procedural assembly scene (seed 42, t=0)");
    container.replaceChildren(renderer.domElement);

    const handles = buildAssemblyThreeScene(spec);
    const initialState = evaluateAssemblyState(spec, spec.defaultSeed, 0);
    handles.applyState(initialState);
    renderer.render(handles.scene, handles.camera);

    return () => {
      handles.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, []);

  return (
    <div style={{ display: "grid", gap: "12px" }}>
      <div className="control-strip">
        <span className="badge badge--amber">[SIM] Seed: {spec.defaultSeed}</span>
        <span className="badge">Scene: {spec.sceneId}</span>
        <span className="badge">Objects: {spec.objects.length} (2 selectable, 1 blocker)</span>
      </div>
      <div
        ref={containerRef}
        className="viewport-frame"
        style={{ padding: 0, overflow: "hidden", position: "relative" }}
      />
    </div>
  );
}
