import { useState, type KeyboardEvent } from "react";
import type { WitnessRecord } from "@verispan/schema";
import type { UiDecisionSummary } from "./DecisionCard";
import { WitnessLegend } from "./components/StatusPrimitives";

export function Inspector({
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
  const witnessInfo = decision?.witness ?? null;
  const leaves: readonly WitnessRecord[] = witnessInfo?.leaves ?? [];
  const [focusedWitnessId, setFocusedWitnessId] = useState<string | null>(null);

  const inspectedLeaf =
    leaves.find((l) => l.witnessId === focusedWitnessId) ??
    witnessInfo?.activeLeaf ??
    leaves[0] ??
    null;

  const selectLeaf = (id: string) => {
    setFocusedWitnessId(id);
    onSelectWitness?.(id);
  };

  const handleLeafKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (leaves.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = leaves[(index + 1) % leaves.length]!;
      selectLeaf(next.witnessId);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = leaves[(index - 1 + leaves.length) % leaves.length]!;
      selectLeaf(prev.witnessId);
    }
  };

  const activeDependencyKeys =
    inspectedLeaf?.dependencyKeys ?? witnessInfo?.dependencyKeys ?? [];

  return (
    <aside
      id="witness-inspector"
      aria-label="Witness and Decision Inspector"
      className={isOpen ? "inspector inspector--open" : "inspector"}
    >
      <div className="inspector__header">
        <h2 style={{ margin: 0, fontSize: "15px" }}>Inspector</h2>
        <button
          type="button"
          className="btn drawer-toggle drawer-toggle--inspector"
          onClick={onClose}
          aria-label="Close inspector drawer"
        >
          Close
        </button>
      </div>

      <section className="panel-card" aria-label="Decision summary">
        <h3 style={{ margin: "0 0 8px 0", fontSize: "13px" }}>Decision State</h3>
        <dl className="kv-list">
          <dt>Active View</dt>
          <dd>{routeLabel}</dd>
          <dt>Outcome</dt>
          <dd>{decision ? decision.outcome : "IDLE (No attempt)"}</dd>
          <dt>Reason</dt>
          <dd>{decision ? decision.reason : "NO_TRACKING"}</dd>
          <dt>Target ID / Gen</dt>
          <dd>{decision?.targetId ? `${decision.targetId}#${decision.generation ?? "?"}` : "—"}</dd>
          <dt>Candidates</dt>
          <dd>{decision ? decision.candidateCount : 0}</dd>
          <dt>Frame / Epoch</dt>
          <dd>{decision ? `${decision.frameId ?? "—"} / ${decision.poseEpoch ?? "—"}` : "—"}</dd>
          <dt>Candidate Sig</dt>
          <dd style={{ wordBreak: "break-all" }}>{witnessInfo?.candidateSignature ?? "—"}</dd>
          <dt>Provenance</dt>
          <dd>
            {witnessInfo && witnessInfo.candidateProvenance.length > 0
              ? witnessInfo.candidateProvenance.join(", ")
              : decision?.sourceMode ?? "—"}
          </dd>
          <dt>Dependencies</dt>
          <dd>{activeDependencyKeys.length}</dd>
        </dl>
      </section>

      <section className="panel-card" aria-label="Witness tile provenance">
        <h3 style={{ margin: "0 0 8px 0", fontSize: "13px" }}>Witness Tiles & Dependencies</h3>
        <p className="muted-note" style={{ marginBottom: "8px" }}>
          Computed witnesses only — never claims user intent.
        </p>

        {witnessInfo ? (
          <>
            <p className="muted-note" style={{ marginBottom: "8px" }}>
              Leaves: {witnessInfo.witnessCount} · CERT {witnessInfo.certifiedCount} · AMB{" "}
              {witnessInfo.ambiguousCount} · UNK {witnessInfo.unknownCount}
            </p>

            {inspectedLeaf && (
              <dl className="kv-list" style={{ marginBottom: "10px" }}>
                <dt>Witness ID</dt>
                <dd style={{ wordBreak: "break-all" }}>{inspectedLeaf.witnessId}</dd>
                <dt>Status / Reason</dt>
                <dd>
                  {inspectedLeaf.status} ({inspectedLeaf.reason})
                </dd>
                <dt>Tile Rect</dt>
                <dd>
                  [{inspectedLeaf.tile.x0},{inspectedLeaf.tile.x1}) × [
                  {inspectedLeaf.tile.y0},{inspectedLeaf.tile.y1})
                </dd>
                <dt>Certified Target</dt>
                <dd>
                  {inspectedLeaf.identity
                    ? `${inspectedLeaf.identity.id}#${inspectedLeaf.identity.generation} (${inspectedLeaf.identity.category})`
                    : "—"}
                </dd>
                <dt>Window (ms)</dt>
                <dd>
                  [{inspectedLeaf.validityWindowMs.startMs}, {inspectedLeaf.validityWindowMs.endMs}]
                </dd>
              </dl>
            )}

            {activeDependencyKeys.length > 0 && (
              <div style={{ marginBottom: "10px" }}>
                <strong style={{ fontSize: "12px" }}>Dependency Keys:</strong>
                <ul
                  aria-label="Dependency keys list"
                  style={{
                    margin: "4px 0 0 0",
                    paddingLeft: "16px",
                    fontSize: "11px",
                    fontFamily: "monospace",
                    maxHeight: "96px",
                    overflowY: "auto"
                  }}
                >
                  {activeDependencyKeys.map((key) => (
                    <li key={key}>{key}</li>
                  ))}
                </ul>
              </div>
            )}

            {leaves.length > 0 && (
              <div role="listbox" aria-label="Witness tiles" style={{ display: "grid", gap: "4px", maxHeight: "150px", overflowY: "auto" }}>
                {leaves.slice(0, 12).map((leaf, index) => {
                  const selected = inspectedLeaf?.witnessId === leaf.witnessId;
                  return (
                    <button
                      key={leaf.witnessId}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={selected ? "btn btn--primary" : "btn"}
                      style={{
                        justifyContent: "space-between",
                        fontSize: "11px",
                        padding: "4px 8px",
                        minHeight: "28px"
                      }}
                      onClick={() => selectLeaf(leaf.witnessId)}
                      onKeyDown={(e) => handleLeafKeyDown(index, e)}
                    >
                      <span>{leaf.status}</span>
                      <span>
                        [{leaf.tile.x0},{leaf.tile.y0}]→[{leaf.tile.x1},{leaf.tile.y1})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <p className="muted-note">No witness tiles computed for this view yet.</p>
        )}
      </section>

      <section className="panel-card">
        <WitnessLegend />
      </section>
    </aside>
  );
}
