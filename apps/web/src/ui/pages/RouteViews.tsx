import { NUMERICAL_POLICY_VERSION, SCHEMA_VERSION } from "@verispan/schema";
import { Benchmarks } from "../Benchmarks";
import type { UiDecisionSummary } from "../DecisionCard";
import { Lab } from "../Lab";
import { Replay } from "../Replay";
import { Studio } from "../Studio";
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
      return <Benchmarks />;

    case "settings": {
      const hasMediaDevices =
        typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
      const hasWorker = typeof Worker !== "undefined";
      return (
        <div style={{ display: "grid", gap: "16px" }}>
          <div className="panel-card" style={{ display: "grid", gap: "16px" }}>
            <h2 style={{ margin: 0, fontSize: "16px" }}>Settings & System Diagnostics</h2>
            <div className="control-strip">
              <button type="button" className="btn btn--primary" onClick={onToggleTheme}>
                Switch to {theme === "light" ? "Dark" : "Light"} Theme
              </button>
            </div>
            <dl className="kv-list" style={{ maxWidth: "520px" }}>
              <dt>Schema Version</dt>
              <dd>{SCHEMA_VERSION}</dd>
              <dt>Numerical Policy</dt>
              <dd>{NUMERICAL_POLICY_VERSION}</dd>
              <dt>Network Telemetry</dt>
              <dd>Disabled (Local-only)</dd>
              <dt>Raw Camera Recording</dt>
              <dd>Disabled by default</dd>
              <dt>Browser MediaDevices API</dt>
              <dd>{hasMediaDevices ? "Available (Permission-gated)" : "Unavailable"}</dd>
              <dt>Web Worker Offloading</dt>
              <dd>{hasWorker ? "Supported (Fenced)" : "Inline fallback"}</dd>
            </dl>
          </div>
        </div>
      );
    }

    case "about":
      return (
        <div style={{ display: "grid", gap: "16px" }}>
          <div className="panel-card" style={{ display: "grid", gap: "10px" }}>
            <h2 style={{ margin: 0, fontSize: "16px" }}>VeriSpan-AR Architectural Specification</h2>
            <p className="muted-note">
              Frame-Aware Interaction Validation for Reliable Object Selection in Camera-Based Augmented Reality (VIT Vellore · SCOPE · CSI4005).
            </p>
            <svg
              viewBox="0 0 640 120"
              role="img"
              aria-label="One-way dependency architecture diagram showing apps/web depending on packages/core and packages/schema, isolated from Python oracle"
              style={{ width: "100%", maxWidth: "660px", height: "auto", display: "block", marginTop: "6px" }}
            >
              <rect x="12" y="22" width="142" height="64" fill="var(--bg-subtle)" stroke="var(--border-strong)" rx="2" />
              <text x="83" y="48" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">apps/web</text>
              <text x="83" y="66" textAnchor="middle" fontSize="10" fill="var(--ink-muted)">React · Three · Webcam</text>

              <line x1="154" y1="54" x2="188" y2="54" stroke="var(--accent-teal)" strokeWidth="2" />
              <polygon points="188,54 180,49 180,59" fill="var(--accent-teal)" />

              <rect x="190" y="22" width="148" height="64" fill="var(--accent-teal-soft)" stroke="var(--accent-teal)" rx="2" />
              <text x="264" y="48" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">packages/core</text>
              <text x="264" y="66" textAnchor="middle" fontSize="10" fill="var(--ink-secondary)">Pure TS · Commit · Witness</text>

              <line x1="338" y1="54" x2="372" y2="54" stroke="var(--accent-teal)" strokeWidth="2" />
              <polygon points="372,54 364,49 364,59" fill="var(--accent-teal)" />

              <rect x="374" y="22" width="124" height="64" fill="var(--bg-subtle)" stroke="var(--border-strong)" rx="2" />
              <text x="436" y="48" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">schema v1.0</text>
              <text x="436" y="66" textAnchor="middle" fontSize="10" fill="var(--ink-muted)">Zero dependencies</text>

              <line x1="504" y1="54" x2="526" y2="54" stroke="var(--status-amber)" strokeWidth="1.5" strokeDasharray="3 3" />
              <rect x="528" y="22" width="102" height="64" fill="var(--status-amber-soft)" stroke="var(--status-amber)" rx="2" />
              <text x="579" y="48" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">oracle/ (Py)</text>
              <text x="579" y="66" textAnchor="middle" fontSize="10" fill="var(--ink-muted)">Isolated Truth</text>
            </svg>
          </div>

          <div className="spec-pillars">
            <article className="spec-pillar">
              <span className="spec-pillar__index">Pillar 01 · Presentation Set</span>
              <h3 style={{ margin: 0, fontSize: "14px" }}>Explicit Uncertainty Bounds</h3>
              <p className="muted-note">
                Selection requires unanimous agreement across declared frame delays and spatial shifts, failing closed on incomplete candidate sets or conflict.
              </p>
            </article>
            <article className="spec-pillar">
              <span className="spec-pillar__index">Pillar 02 · Sound Geometry</span>
              <h3 style={{ margin: 0, fontSize: "14px" }}>Outward Rounding & Quadtree</h3>
              <p className="muted-note">
                Inverse footprints round strictly outward across fractional shifts and filter radii; adaptive tiles preserve exact-baseline equivalence.
              </p>
            </article>
            <article className="spec-pillar">
              <span className="spec-pillar__index">Pillar 03 · Commit Owner</span>
              <h3 style={{ margin: 0, fontSize: "14px" }}>Atomic Fencing & Idempotence</h3>
              <p className="muted-note">
                Single synchronous commit authority gates state mutations on epoch locks, request-ID deduplication, and fenced worker generations.
              </p>
            </article>
            <article className="spec-pillar">
              <span className="spec-pillar__index">Pillar 04 · Scope Boundary</span>
              <h3 style={{ margin: 0, fontSize: "14px" }}>CPU Local & Virtual-Only AR</h3>
              <p className="muted-note">
                Runs 100% locally with ordinary RGB webcams and planar markers; arbitrary real-world physical occluders remain outside modeled guarantees.
              </p>
            </article>
          </div>
        </div>
      );
  }
}
