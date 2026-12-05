import { NUMERICAL_POLICY_VERSION, SCHEMA_VERSION } from "@verispan/schema";
import type { UiDecisionSummary } from "../DecisionCard";
import { Lab } from "../Lab";
import { Replay } from "../Replay";
import { Studio } from "../Studio";
import { EmptyState } from "../components/StatusPrimitives";
import type { AppRouteId } from "../routes";

export function RouteContent({
  routeId,
  theme,
  onToggleTheme,
  onDecisionUpdate,
  selectedWitnessId
}: {
  routeId: AppRouteId;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onDecisionUpdate: (decision: UiDecisionSummary) => void;
  selectedWitnessId?: string | null | undefined;
}) {
  switch (routeId) {
    case "studio":
      return <Studio onDecisionUpdate={onDecisionUpdate} />;

    case "lab":
      return <Lab onDecisionUpdate={onDecisionUpdate} selectedWitnessId={selectedWitnessId} />;

    case "replay":
      return <Replay onDecisionUpdate={onDecisionUpdate} />;

    case "benchmarks":
      return (
        <div className="panel-card">
          <EmptyState
            title="No Measured Benchmark Artifacts Loaded"
            description="Per research integrity rules, VeriSpan-AR never displays placeholder or fabricated charts. Run experiments (C46+) and import verified manifests to inspect results."
          />
        </div>
      );

    case "settings":
      return (
        <div className="panel-card" style={{ display: "grid", gap: "16px" }}>
          <h2 style={{ margin: 0, fontSize: "16px" }}>Settings & System Diagnostics</h2>
          <div className="control-strip">
            <button type="button" className="btn btn--primary" onClick={onToggleTheme}>
              Switch to {theme === "light" ? "Dark" : "Light"} Theme
            </button>
          </div>
          <dl className="kv-list" style={{ maxWidth: "460px" }}>
            <dt>Schema Version</dt>
            <dd>{SCHEMA_VERSION}</dd>
            <dt>Numerical Policy</dt>
            <dd>{NUMERICAL_POLICY_VERSION}</dd>
            <dt>Network Telemetry</dt>
            <dd>Disabled (Local-only)</dd>
            <dt>Raw Camera Recording</dt>
            <dd>Disabled by default</dd>
          </dl>
        </div>
      );

    case "about":
      return (
        <div className="panel-card" style={{ display: "grid", gap: "12px" }}>
          <h2 style={{ margin: 0, fontSize: "16px" }}>VeriSpan-AR Scope & Assumptions</h2>
          <p className="muted-note">
            Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality (VIT Vellore · SCOPE · CSI4005).
          </p>
          <ul style={{ margin: 0, paddingLeft: "20px", display: "grid", gap: "8px" }}>
            <li>Hardware baseline: ordinary laptop CPU, integrated graphics, ordinary RGB webcam, 100% local execution.</li>
            <li>Virtual-only selection relative to registered planar markers; physical unknown occluders are outside model guarantees.</li>
            <li>All witness and consensus guarantees are conditional on the declared candidate uncertainty model.</li>
          </ul>
        </div>
      );
  }
}
