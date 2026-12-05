export function TimelineBar({
  collapsed,
  onToggle
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <section className="timeline-bar" aria-label="Event Timeline">
      <div className="timeline-bar__header">
        <span style={{ fontWeight: 600, fontSize: "13px" }}>
          Timeline · Frame Submit / Input / Witness / Commit
        </span>
        <button
          type="button"
          className="btn"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls="timeline-track"
        >
          {collapsed ? "Expand Timeline" : "Collapse Timeline"}
        </button>
      </div>
      {!collapsed && (
        <div id="timeline-track" className="timeline-bar__track">
          No recorded frames or events loaded. Deterministic timeline playback activates in C17 and C34.
        </div>
      )}
    </section>
  );
}
