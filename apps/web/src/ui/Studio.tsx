import { useCallback, useState } from "react";
import { StudioViewport } from "../ar/StudioViewport";
import { DecisionCard, type UiDecisionSummary } from "./DecisionCard";

const INITIAL_STUDIO_DECISION: UiDecisionSummary = {
  outcome: "IDLE",
  reason: "NO_TRACKING",
  sourceMode: "IDLE",
  frameId: null,
  poseEpoch: 0,
  candidateCount: 0,
  targetId: null,
  generation: null,
  coordinateLabel: "—",
  detail: "Start the local webcam or run a synthetic marker test to evaluate anchored controls."
};

export function Studio({
  onDecisionUpdate
}: {
  onDecisionUpdate?: (decision: UiDecisionSummary) => void;
}) {
  const [decision, setDecision] = useState<UiDecisionSummary>(INITIAL_STUDIO_DECISION);

  const handleUpdate = useCallback(
    (next: UiDecisionSummary) => {
      setDecision(next);
      onDecisionUpdate?.(next);
    },
    [onDecisionUpdate]
  );

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <StudioViewport onDecisionUpdate={handleUpdate} />
      <DecisionCard decision={decision} />
    </div>
  );
}
