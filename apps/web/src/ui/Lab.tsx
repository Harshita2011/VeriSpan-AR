import { useEffect, useMemo, useRef, useState } from "react";
import {
  ImmutableFrameStore,
  buildAdaptiveWitnessTree,
  buildCandidateStep,
  evaluateDiscreteCandidateConsensus,
  pickFromFrameStore,
  queryAdaptiveWitnessTree,
  selectRepairExecutionStrategy,
  type SnapshotIdentityEntry
} from "@verispan/core";
import { SCHEMA_VERSION, type FrameRecord, type PolicyKind } from "@verispan/schema";
import * as THREE from "three";
import assemblyFixture from "../../../../fixtures/scenes/assembly.json";
import abaFixture from "../../../../fixtures/replay/aba-transient.json";
import {
  buildAssemblyThreeScene,
  evaluateAssemblyState,
  type AssemblySceneSpec
} from "../render/assembly";
import { renderAssemblyIdDepthFrame } from "../render/renderFrame";
import { DEFAULT_SHELVING_SPEC } from "../render/shelving";
import { ConfirmDialog } from "./ConfirmDialog";
import { DecisionCard, type UiDecisionSummary } from "./DecisionCard";
import { WitnessOverlay } from "./WitnessOverlay";
import { collectLeafWitnesses } from "./witnessHelpers";
import { ModeBadge } from "./components/StatusPrimitives";
import { Timeline, type TimelineStepMarker } from "./Timeline";

const assemblySpec = assemblyFixture as unknown as AssemblySceneSpec;

const IDENTITY_MATRIX = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1
] as const;

const SIM_VIEWPORT = { width: 320, height: 180, dpr: 1 } as const;

export function Lab({
  onDecisionUpdate,
  selectedWitnessId
}: {
  onDecisionUpdate?: ((decision: UiDecisionSummary) => void) | undefined;
  selectedWitnessId?: string | null | undefined;
}) {
  const [sceneKind, setSceneKind] = useState<"assembly" | "shelving">("assembly");
  const [seed, setSeed] = useState<number>(abaFixture.seed);
  const [shiftRadiusPx, setShiftRadiusPx] = useState<0 | 1 | 2>(2);
  const [delayFrames, setDelayFrames] = useState<0 | 1 | 2>(1);
  const [policy, setPolicy] = useState<Extract<PolicyKind, "latest" | "historical" | "exact" | "witness">>("witness");
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [queryNorm, setQueryNorm] = useState<{ x: number; y: number }>(abaFixture.targetCoordinateNorm);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [linkedConfirmNote, setLinkedConfirmNote] = useState<string | null>(null);

  const activeSpec = sceneKind === "shelving" ? DEFAULT_SHELVING_SPEC : assemblySpec;

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const frameTimes = abaFixture.frameTimesMs;

  const steps: readonly TimelineStepMarker[] = useMemo(
    () =>
      frameTimes.map((ms, idx) => ({
        index: idx,
        monotonicMs: ms,
        label: idx === 2 ? `F${idx + 1} (Blocker Peak)` : `F${idx + 1}`,
        hasCommit: idx === stepIndex
      })),
    [frameTimes, stepIndex]
  );

  // Auto-playback interval (stopped by default; explicit Play required per accessibility rules).
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % frameTimes.length);
    }, 650);
    return () => window.clearInterval(timer);
  }, [frameTimes.length, playing]);

  // Evaluate deterministic simulation sequence and isolate realized truth from engine.
  const evaluated = useMemo(() => {
    const store = new ImmutableFrameStore(16);
    const renderedFrames = frameTimes.map((ms, idx) => {
      const state = evaluateAssemblyState(activeSpec, seed, ms);
      const rendered = renderAssemblyIdDepthFrame(activeSpec, state, SIM_VIEWPORT);
      const frameRecord: FrameRecord = {
        schemaVersion: SCHEMA_VERSION,
        sessionId: `lab-seed-${seed}`,
        frameId: `f-${idx + 1}`,
        sceneEpoch: idx + 1,
        taskEpoch: 1,
        viewportEpoch: 1,
        poseEpoch: 1,
        monotonicSubmitMs: ms,
        viewport: SIM_VIEWPORT,
        projection: IDENTITY_MATRIX,
        view: IDENTITY_MATRIX,
        sourceIdentityMapRef: `lab:f-${idx + 1}:id`,
        depthRef: `lab:f-${idx + 1}:depth`,
        geometryRef: `lab:f-${idx + 1}:geom`,
        complete: rendered.idDepthBuffer.complete,
        trackingValid: true,
        calibrationMode: "simulated"
      };
      const entries: SnapshotIdentityEntry[] = rendered.idDepthBuffer.entries.map((e) => ({
        id: e.id,
        generation: e.generation,
        category: e.category,
        eligible: e.eligible
      }));
      store.submit({
        frame: frameRecord,
        entries,
        identitySlots: rendered.idDepthBuffer.identitySlots,
        depthMeters: rendered.idDepthBuffer.depthMeters
      });
      return { state, rendered, frameRecord };
    });

    const current = renderedFrames[stepIndex]!;
    const delayedIdx = Math.max(0, stepIndex - delayFrames);
    const delayed = renderedFrames[delayedIdx]!;

    const candidateConfigs =
      shiftRadiusPx === 0
        ? [{ candidateId: "c-0", sourceFrameId: delayed.frameRecord.frameId, dx: 0, dy: 0 }]
        : [
            { candidateId: "c-neg", sourceFrameId: delayed.frameRecord.frameId, dx: -shiftRadiusPx, dy: 0 },
            { candidateId: "c-0", sourceFrameId: delayed.frameRecord.frameId, dx: 0, dy: 0 },
            { candidateId: "c-pos", sourceFrameId: delayed.frameRecord.frameId, dx: shiftRadiusPx, dy: 0 }
          ];

    const isolatedStep = buildCandidateStep({
      seed,
      stepIndex,
      frame: delayed.frameRecord,
      candidates: candidateConfigs
    });

    const px = Math.min(SIM_VIEWPORT.width - 1, Math.max(0, Math.floor(queryNorm.x * SIM_VIEWPORT.width)));
    const py = Math.min(SIM_VIEWPORT.height - 1, Math.max(0, Math.floor(queryNorm.y * SIM_VIEWPORT.height)));

    const cset = isolatedStep.engineView.candidateSet;
    const witnessTree = buildAdaptiveWitnessTree(store, cset, SIM_VIEWPORT, {
      maxDepth: 4,
      minTileSize: 20,
      maxNodes: 256
    });
    const leaves = collectLeafWitnesses(witnessTree);
    const activeLeaf =
      leaves.find(
        (l) => px >= l.tile.x0 && px < l.tile.x1 && py >= l.tile.y0 && py < l.tile.y1
      ) ?? null;

    const depKeys = Array.from(
      new Set(leaves.flatMap((l) => l.dependencyKeys))
    ).slice(0, 12);
    const provenance = Array.from(
      new Set(cset.candidates.map((c) => `${c.candidateId}:${c.provenance}:${c.sourceFrameIds.join("+")}`))
    );

    const witnessInspection = {
      witnessCount: leaves.length,
      certifiedCount: leaves.filter((l) => l.status === "CERTIFIED").length,
      ambiguousCount: leaves.filter((l) => l.status === "AMBIGUOUS").length,
      unknownCount: leaves.filter((l) => l.status === "UNKNOWN").length,
      candidateSignature: cset.signature,
      candidateProvenance: provenance,
      dependencyKeys: activeLeaf ? activeLeaf.dependencyKeys : depKeys,
      activeLeaf,
      leaves
    };

    let decision: UiDecisionSummary;
    if (policy === "witness") {
      const res = queryAdaptiveWitnessTree(witnessTree, store, cset, px, py, {
        fallbackEnabled: true,
        budgetMs: 12
      });
      decision = {
        outcome: res.outcome,
        reason: res.reason,
        sourceMode: "SIMULATED",
        frameId: delayed.frameRecord.frameId,
        poseEpoch: 1,
        candidateCount: cset.candidates.length,
        targetId: res.identity?.id ?? null,
        generation: res.identity?.generation ?? null,
        coordinateLabel: `norm(${queryNorm.x.toFixed(2)}, ${queryNorm.y.toFixed(2)}) -> px(${px}, ${py})`,
        detail:
          res.outcome === "ACCEPT"
            ? `Adaptive witness (${res.source}): certified agreement across ${cset.candidates.length} candidate(s).`
            : `Adaptive witness deferred (${res.reason}, source=${res.source}).`,
        witness: witnessInspection
      };
    } else if (policy === "exact") {
      const res = evaluateDiscreteCandidateConsensus(store, cset, px, py);
      decision = {
        outcome: res.outcome,
        reason: res.outcome === "ACCEPT" ? "EXACT_AGREEMENT" : "CANDIDATE_CONFLICT",
        sourceMode: "SIMULATED",
        frameId: delayed.frameRecord.frameId,
        poseEpoch: 1,
        candidateCount: cset.candidates.length,
        targetId: res.identity?.id ?? null,
        generation: res.identity?.generation ?? null,
        coordinateLabel: `norm(${queryNorm.x.toFixed(2)}, ${queryNorm.y.toFixed(2)}) -> px(${px}, ${py})`,
        detail:
          res.outcome === "ACCEPT"
            ? `Exact consensus agreed across ${cset.candidates.length} candidate(s).`
            : `Deferred: candidate shifts (${shiftRadiusPx} px) disagree or hit non-selectable geometry.`,
        witness: witnessInspection
      };
    } else {
      const targetFrameId =
        policy === "historical" ? delayed.frameRecord.frameId : current.frameRecord.frameId;
      const pick = pickFromFrameStore(store, {
        policy,
        frameId: targetFrameId,
        coordinate: { kind: "pixel", x: px + 0.5, y: py + 0.5 }
      });
      decision = {
        outcome: pick.outcome,
        reason: pick.reason,
        sourceMode: "SIMULATED",
        frameId: pick.frameId,
        poseEpoch: 1,
        candidateCount: 1,
        targetId: pick.identity?.id ?? null,
        generation: pick.identity?.generation ?? null,
        coordinateLabel: `norm(${queryNorm.x.toFixed(2)}, ${queryNorm.y.toFixed(2)}) -> px(${px}, ${py})`,
        detail: `Single-frame ${policy} pick on ${pick.frameId ?? "none"} (${pick.hitCategory ?? "NONE"}).`,
        witness: witnessInspection
      };
    }

    // Side-by-side policy comparison across all 4 policies on identical frame & coordinate
    const latestPick = pickFromFrameStore(store, {
      policy: "latest",
      frameId: current.frameRecord.frameId,
      coordinate: { kind: "pixel", x: px + 0.5, y: py + 0.5 }
    });
    const histPick = pickFromFrameStore(store, {
      policy: "historical",
      frameId: delayed.frameRecord.frameId,
      coordinate: { kind: "pixel", x: px + 0.5, y: py + 0.5 }
    });
    const exactEval = evaluateDiscreteCandidateConsensus(store, cset, px, py);
    const witnessEval = queryAdaptiveWitnessTree(witnessTree, store, cset, px, py, {
      fallbackEnabled: true,
      budgetMs: 12
    });

    const policyMatrix = [
      { label: "Latest Frame", outcome: latestPick.outcome, reason: latestPick.reason, target: latestPick.identity?.id ?? "—" },
      { label: "Historical Frame", outcome: histPick.outcome, reason: histPick.reason, target: histPick.identity?.id ?? "—" },
      { label: "Exact Consensus", outcome: exactEval.outcome, reason: exactEval.outcome === "ACCEPT" ? "EXACT_AGREEMENT" : "CANDIDATE_CONFLICT", target: exactEval.identity?.id ?? "—" },
      { label: "Adaptive Witness", outcome: witnessEval.outcome, reason: witnessEval.reason, target: witnessEval.identity?.id ?? "—" }
    ] as const;

    // Post-evaluation realized oracle check (never exposed to decision engine above!)
    const realizedSampleIdx =
      Math.min(
        SIM_VIEWPORT.height - 1,
        Math.max(0, py - isolatedStep.realizedTruth.realizedDy)
      ) *
        SIM_VIEWPORT.width +
      Math.min(
        SIM_VIEWPORT.width - 1,
        Math.max(0, px - isolatedStep.realizedTruth.realizedDx)
      );
    const realizedSnap = store.get(isolatedStep.realizedTruth.realizedSourceFrameId);
    let realizedLabel = "UNKNOWN";
    if (realizedSnap.ok) {
      const slot = realizedSnap.snapshot.identitySlots[realizedSampleIdx]!;
      if (slot === 0) realizedLabel = "BACKGROUND";
      else if (slot === -1) realizedLabel = "UNKNOWN";
      else realizedLabel = realizedSnap.snapshot.entries[slot - 1]?.id ?? "UNKNOWN";
    }

    const stratSparse = selectRepairExecutionStrategy({
      hasPriorCache: true,
      dirtyFraction: 0.05,
      globalInvalidated: false,
      expectedQueriesUntilNextUpdate: 1,
      candidateCount: cset.candidates.length
    });
    const stratDense = selectRepairExecutionStrategy({
      hasPriorCache: true,
      dirtyFraction: 0.05,
      globalInvalidated: false,
      expectedQueriesUntilNextUpdate: 40,
      candidateCount: cset.candidates.length
    });

    return {
      currentState: current.state,
      witnessTree,
      policyMatrix,
      telemetrySummary: {
        nodes: witnessTree.nodeCount,
        leaves: witnessTree.leafCount,
        certifiedLeaves: witnessTree.certifiedLeafCount,
        buildMs: witnessTree.buildMs,
        strategyAtQ1: stratSparse.mode,
        strategyAtQ40: stratDense.mode
      },
      decision: {
        ...decision,
        realizedLabel: `${realizedLabel} (shift=${isolatedStep.realizedTruth.realizedDx} px)`
      }
    };
  }, [activeSpec, delayFrames, frameTimes, policy, queryNorm.x, queryNorm.y, seed, shiftRadiusPx, stepIndex]);

  useEffect(() => {
    onDecisionUpdate?.(evaluated.decision);
  }, [evaluated.decision, onDecisionUpdate]);

  // Render Three.js scene for current deterministic step
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
    } catch {
      const msg = document.createElement("div");
      msg.className = "empty-state";
      msg.setAttribute("role", "status");
      msg.textContent = "SIMULATED Lab (WebGL unavailable — deterministic CPU ID/consensus active)";
      host.replaceChildren(msg);
      return () => msg.remove();
    }

    const width = Math.max(320, host.clientWidth || 640);
    const height = Math.max(180, Math.round((width * 9) / 16));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.setAttribute("aria-label", "Simulated Lab 3D viewport (click to sample)");
    host.replaceChildren(renderer.domElement);

    const handles = buildAssemblyThreeScene(activeSpec);
    handles.applyState(evaluated.currentState);
    renderer.render(handles.scene, handles.camera);

    return () => {
      handles.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, [activeSpec, evaluated.currentState]);

  const handleViewportClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.min(0.999, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.999, Math.max(0, (e.clientY - rect.top) / rect.height));
    setQueryNorm({ x: nx, y: ny });
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="panel-card control-strip" role="toolbar" aria-label="Simulated Lab parameters">
        <ModeBadge label="SIMULATED · NO ORACLE LEAKAGE" tone="amber" />
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span className="muted-note">Scene:</span>
          <select
            className="btn"
            aria-label="Simulated scene"
            value={sceneKind}
            onChange={(e) => {
              const nextScene = e.target.value as "assembly" | "shelving";
              setSceneKind(nextScene);
              setSeed(nextScene === "shelving" ? 201 : abaFixture.seed);
            }}
          >
            <option value="assembly">Assembly (A-B-A)</option>
            <option value="shelving">Dense Shelving (3x4)</option>
          </select>
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span className="muted-note">Seed:</span>
          <select
            className="btn"
            aria-label="Simulation seed"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
          >
            <option value={42}>42 (Assembly A-B-A)</option>
            <option value={77}>77 (Assembly Phase 2)</option>
            <option value={108}>108 (Assembly Stress)</option>
            <option value={201}>201 (Shelving Tune 1)</option>
            <option value={202}>202 (Shelving Tune 2)</option>
          </select>
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span className="muted-note">Shift (±px):</span>
          <select
            className="btn"
            aria-label="Simulated candidate shift radius"
            value={shiftRadiusPx}
            onChange={(e) => setShiftRadiusPx(Number(e.target.value) as 0 | 1 | 2)}
          >
            <option value={0}>0 px (Exact)</option>
            <option value={1}>±1 px</option>
            <option value={2}>±2 px</option>
          </select>
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span className="muted-note">Delay:</span>
          <select
            className="btn"
            aria-label="Simulated frame delay"
            value={delayFrames}
            onChange={(e) => setDelayFrames(Number(e.target.value) as 0 | 1 | 2)}
          >
            <option value={0}>0 frames</option>
            <option value={1}>1 frame</option>
            <option value={2}>2 frames</option>
          </select>
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <span className="muted-note">Policy:</span>
          <select
            className="btn"
            aria-label="Selection policy"
            value={policy}
            onChange={(e) =>
              setPolicy(e.target.value as "latest" | "historical" | "exact" | "witness")
            }
          >
            <option value="witness">Adaptive Witness + Fallback</option>
            <option value="exact">Exact Consensus</option>
            <option value="historical">Historical Frame</option>
            <option value="latest">Latest Frame</option>
          </select>
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <input
            type="checkbox"
            checked={showOverlay}
            onChange={(e) => setShowOverlay(e.target.checked)}
          />
          <span className="muted-note">Witness Overlay</span>
        </label>
      </div>

      <div
        className="viewport-frame"
        onClick={handleViewportClick}
        style={{ padding: 0, overflow: "hidden", position: "relative", cursor: "crosshair" }}
      >
        <div ref={canvasHostRef} style={{ width: "100%", height: "100%" }} />
        <WitnessOverlay
          witnessTree={evaluated.witnessTree}
          visible={showOverlay}
          selectedWitnessId={selectedWitnessId}
        />
      </div>

      <div className="panel-card">
        <Timeline
          steps={steps}
          currentIndex={stepIndex}
          playing={playing}
          onSelectIndex={(idx) => {
            setPlaying(false);
            setStepIndex(idx);
          }}
          onTogglePlay={() => setPlaying((p) => !p)}
          onStepDelta={(delta) => {
            setPlaying(false);
            setStepIndex((prev) => Math.min(steps.length - 1, Math.max(0, prev + delta)));
          }}
          onReset={() => {
            setPlaying(false);
            setStepIndex(0);
            setQueryNorm(abaFixture.targetCoordinateNorm);
          }}
        />
      </div>

      <DecisionCard decision={evaluated.decision} />

      {evaluated.decision.outcome === "DEFER" && (
        <div className="panel-card control-strip" role="region" aria-label="Fresh confirmation action">
          <span className="muted-note">
            Deferred ({evaluated.decision.reason}) under simulated delay={delayFrames}, shift=±{shiftRadiusPx} px.
          </span>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setConfirmOpen(true)}
          >
            Request Fresh Confirmation
          </button>
        </div>
      )}

      {linkedConfirmNote && (
        <div className="panel-card" role="status">
          <span className="muted-note">{linkedConfirmNote}</span>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        deferredRequestId={`req-lab-s${seed}-f${stepIndex + 1}`}
        reasonCode={evaluated.decision.reason}
        targetLabel={evaluated.decision.coordinateLabel}
        onConfirmFresh={() => {
          setConfirmOpen(false);
          setDelayFrames(0);
          setShiftRadiusPx(0);
          setLinkedConfirmNote(
            `Confirmed linked fresh request from req-lab-s${seed}-f${stepIndex + 1} (delay=0, shift=0 px).`
          );
        }}
        onCancel={() => setConfirmOpen(false)}
      />

      <section className="panel-card" aria-label="Side-by-side policy comparison">
        <h2 style={{ margin: "0 0 8px 0", fontSize: "15px" }}>
          Policy Comparison Matrix (Same Step & Pixel)
        </h2>
        <div style={{ overflowX: "auto" }}>
          <table className="spec-table">
            <thead>
              <tr>
                <th>Policy</th>
                <th>Outcome</th>
                <th>Reason</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody>
              {evaluated.policyMatrix.map((row) => (
                <tr key={row.label}>
                  <td style={{ fontWeight: 600 }}>{row.label}</td>
                  <td>{row.outcome}</td>
                  <td style={{ fontFamily: "monospace" }}>{row.reason}</td>
                  <td>{row.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="kv-list" style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px solid var(--border-subtle)" }}>
          <dt>Quadtree Nodes / Leaves (Certified)</dt>
          <dd>
            {evaluated.telemetrySummary.nodes} / {evaluated.telemetrySummary.leaves} ({evaluated.telemetrySummary.certifiedLeaves})
          </dd>
          <dt>Tree Build Latency (Browser CPU)</dt>
          <dd>{evaluated.telemetrySummary.buildMs.toFixed(2)} ms</dd>
          <dt>Amortization Strategy (Q=1 vs Q=40 @ 5% dirty)</dt>
          <dd>
            {evaluated.telemetrySummary.strategyAtQ1} vs {evaluated.telemetrySummary.strategyAtQ40}
          </dd>
        </dl>
      </section>
    </div>
  );
}
