import { WitnessLegend } from "./StatusPrimitives";

export function InspectorPanel({
  isOpen,
  onClose,
  routeLabel
}: {
  isOpen: boolean;
  onClose: () => void;
  routeLabel: string;
}) {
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
          <dd>IDLE (No attempt)</dd>
          <dt>Reason</dt>
          <dd>NO_TRACKING</dd>
          <dt>Target ID / Gen</dt>
          <dd>—</dd>
          <dt>Candidates</dt>
          <dd>0</dd>
          <dt>Dependencies</dt>
          <dd>0</dd>
          <dt>Decision Time</dt>
          <dd>—</dd>
        </dl>
      </section>

      <section className="panel-card">
        <WitnessLegend />
      </section>
    </aside>
  );
}
