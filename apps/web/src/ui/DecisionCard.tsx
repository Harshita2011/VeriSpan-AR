import type { CommitOutcome, ReasonCode, WitnessRecord } from "@verispan/schema";
import { ModeBadge } from "./components/StatusPrimitives";

export interface UiWitnessInspection {
  readonly witnessCount: number;
  readonly certifiedCount: number;
  readonly ambiguousCount: number;
  readonly unknownCount: number;
  readonly candidateSignature: string;
  readonly candidateProvenance: readonly string[];
  readonly dependencyKeys: readonly string[];
  readonly activeLeaf: WitnessRecord | null;
  readonly leaves: readonly WitnessRecord[];
}

export interface UiDecisionSummary {
  readonly outcome: CommitOutcome | "IDLE";
  readonly reason: ReasonCode | "IDLE";
  readonly sourceMode: "LIVE_CAMERA" | "SYNTHETIC_FRAME" | "SIMULATED" | "IDLE";
  readonly frameId: string | null;
  readonly poseEpoch: number | null;
  readonly candidateCount: number;
  readonly targetId: string | null;
  readonly generation: number | null;
  readonly coordinateLabel: string;
  readonly detail: string;
  readonly realizedLabel?: string | null | undefined;
  readonly witness?: UiWitnessInspection | null | undefined;
  readonly trackingStatus?: "NO_TRACKING" | "TRACKED" | "STOPPED" | undefined;
}

function outcomeTone(outcome: UiDecisionSummary["outcome"]): "teal" | "amber" | "red" | "neutral" {
  switch (outcome) {
    case "ACCEPT":
      return "teal";
    case "DEFER":
      return "amber";
    case "REJECT":
      return "red";
    default:
      return "neutral";
  }
}

export function DecisionCard({ decision }: { decision: UiDecisionSummary }) {
  const tone = outcomeTone(decision.outcome);
  return (
    <section
      className={`panel-card panel-card--accent-${tone}`}
      aria-label="Interaction decision summary"
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: "15px" }}>Decision</h2>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <ModeBadge
            label={`${decision.outcome}: ${decision.reason}`}
            tone={tone}
          />
          <ModeBadge
            label={`Source: ${decision.sourceMode}`}
            tone={decision.sourceMode === "SIMULATED" ? "amber" : "neutral"}
          />
        </div>
      </div>

      <dl className="kv-list" style={{ marginTop: "12px" }}>
        <dt>Frame / Pose Epoch</dt>
        <dd>
          {decision.frameId ?? "—"} / {decision.poseEpoch ?? "—"}
        </dd>
        <dt>Target ID / Generation</dt>
        <dd>
          {decision.targetId ?? "—"} / {decision.generation ?? "—"}
        </dd>
        <dt>Pointer Coordinate</dt>
        <dd>{decision.coordinateLabel}</dd>
        <dt>Candidate Count</dt>
        <dd>{decision.candidateCount}</dd>
        {decision.realizedLabel && (
          <>
            <dt>Oracle Realized (Post-Eval)</dt>
            <dd>{decision.realizedLabel}</dd>
          </>
        )}
      </dl>

      <p className="muted-note" style={{ marginTop: "8px" }}>
        {decision.detail}
      </p>
    </section>
  );
}
