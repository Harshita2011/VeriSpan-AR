import type { UiDecisionSummary } from "../DecisionCard";
import { Inspector } from "../Inspector";

export function InspectorPanel({
  isOpen,
  onClose,
  routeLabel,
  decision,
  onSelectWitness
}: {
  isOpen: boolean;
  onClose: () => void;
  routeLabel: string;
  decision: UiDecisionSummary | null;
  onSelectWitness?: ((witnessId: string | null) => void) | undefined;
}) {
  return (
    <Inspector
      isOpen={isOpen}
      onClose={onClose}
      routeLabel={routeLabel}
      decision={decision}
      onSelectWitness={onSelectWitness}
    />
  );
}
