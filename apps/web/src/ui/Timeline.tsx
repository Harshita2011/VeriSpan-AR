export interface TimelineStepMarker {
  readonly index: number;
  readonly monotonicMs: number;
  readonly label: string;
  readonly hasCommit?: boolean;
}

export function Timeline({
  steps,
  currentIndex,
  playing,
  onSelectIndex,
  onTogglePlay,
  onStepDelta,
  onReset
}: {
  steps: readonly TimelineStepMarker[];
  currentIndex: number;
  playing: boolean;
  onSelectIndex: (index: number) => void;
  onTogglePlay: () => void;
  onStepDelta: (delta: -1 | 1) => void;
  onReset: () => void;
}) {
  const maxIndex = Math.max(0, steps.length - 1);
  const current = steps[currentIndex];

  return (
    <div style={{ display: "grid", gap: "8px" }}>
      <div className="control-strip" role="toolbar" aria-label="Lab playback controls">
        <button type="button" className="btn btn--primary" onClick={onTogglePlay}>
          {playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => onStepDelta(-1)}
          disabled={currentIndex <= 0}
        >
          Step Back
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => onStepDelta(1)}
          disabled={currentIndex >= maxIndex}
        >
          Step Forward
        </button>
        <button type="button" className="btn" onClick={onReset}>
          Reset
        </button>
        <span className="badge" aria-live="polite">
          Step {currentIndex + 1} / {steps.length} ({current ? `${current.monotonicMs} ms` : "0 ms"})
        </span>
      </div>

      <label style={{ display: "grid", gap: "4px" }}>
        <span className="muted-note">
          Frame / Input / Commit Scrubber (use Left/Right arrow keys when focused)
        </span>
        <input
          type="range"
          min={0}
          max={maxIndex}
          step={1}
          value={currentIndex}
          aria-label="Simulation timeline step"
          onChange={(e) => onSelectIndex(Number(e.target.value))}
          style={{ width: "100%", minHeight: "32px" }}
        />
      </label>

      <div className="control-strip" aria-label="Timeline step markers">
        {steps.map((step) => (
          <button
            key={step.index}
            type="button"
            className={step.index === currentIndex ? "btn btn--primary" : "btn"}
            onClick={() => onSelectIndex(step.index)}
            style={{ minHeight: "36px", padding: "0 12px", fontSize: "12px" }}
          >
            {step.label}
            {step.hasCommit ? " [Commit]" : ""}
          </button>
        ))}
      </div>
    </div>
  );
}
