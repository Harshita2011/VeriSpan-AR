import { Component, type ErrorInfo, type ReactNode } from "react";

export function ModeBadge({
  label,
  tone
}: {
  label: string;
  tone: "teal" | "amber" | "red" | "neutral";
}) {
  const cls =
    tone === "teal"
      ? "badge badge--teal"
      : tone === "amber"
        ? "badge badge--amber"
        : tone === "red"
          ? "badge badge--red"
          : "badge";
  return (
    <span className={cls} data-testid="mode-badge">
      <span aria-hidden="true">[{tone === "teal" ? "OK" : tone === "amber" ? "SIM" : tone === "red" ? "ERR" : "--"}]</span>
      <span>{label}</span>
    </span>
  );
}

export function MarkerStatus({ status }: { status: "NO_TRACKING" | "TRACKED" | "STOPPED" }) {
  const tone = status === "TRACKED" ? "teal" : status === "STOPPED" ? "neutral" : "amber";
  return (
    <ModeBadge
      label={`Tracking: ${status}`}
      tone={tone}
    />
  );
}

export function WitnessLegend() {
  return (
    <section aria-label="Witness status legend">
      <h3 style={{ margin: "0 0 8px 0", fontSize: "13px" }}>Witness State Legend</h3>
      <ul className="legend-list">
        <li className="legend-item">
          <span className="legend-swatch legend-swatch--certified" aria-hidden="true" />
          <span>CERTIFIED (solid teal outline)</span>
        </li>
        <li className="legend-item">
          <span className="legend-swatch legend-swatch--ambiguous" aria-hidden="true" />
          <span>AMBIGUOUS (amber diagonal hatch)</span>
        </li>
        <li className="legend-item">
          <span className="legend-swatch legend-swatch--unknown" aria-hidden="true" />
          <span>UNKNOWN (gray reverse hatch)</span>
        </li>
        <li className="legend-item">
          <span className="legend-swatch legend-swatch--invalidated" aria-hidden="true" />
          <span>INVALIDATED (red dotted border)</span>
        </li>
      </ul>
    </section>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  disabledReason
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  disabledReason?: string;
}) {
  return (
    <div className="empty-state" role="status">
      <h2>{title}</h2>
      <p className="muted-note">{description}</p>
      {actionLabel && (
        <div style={{ marginTop: "16px" }}>
          <button
            type="button"
            className="btn btn--primary"
            onClick={onAction}
            disabled={Boolean(disabledReason) || !onAction}
            title={disabledReason}
          >
            {actionLabel}
          </button>
          {disabledReason && (
            <p className="muted-note" style={{ marginTop: "8px" }}>
              Status: {disabledReason}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <h2>Loading</h2>
      <p className="muted-note">{label}</p>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || "Unexpected UI error" };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error details intentionally stay local in component state.
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="panel-card error-state" role="alert">
          <h2>Interface Error</h2>
          <p className="muted-note">{this.state.message}</p>
          <button
            type="button"
            className="btn"
            style={{ marginTop: "16px" }}
            onClick={() => this.setState({ hasError: false, message: "" })}
          >
            Reset View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
