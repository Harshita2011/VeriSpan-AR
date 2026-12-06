import { useState, type ChangeEvent } from "react";
import {
  getBuiltinHeldoutBundle,
  getBuiltinRepairBundle,
  parseBenchmarkArtifactJson,
  type LoadedBenchmarkArtifact
} from "./benchmarkHelpers";
import { EmptyState, ModeBadge } from "./components/StatusPrimitives";

export function Benchmarks() {
  const [loaded, setLoaded] = useState<LoadedBenchmarkArtifact | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHeldout = () => {
    setErrorMsg(null);
    setLoaded(getBuiltinHeldoutBundle());
  };

  const loadRepair = () => {
    setErrorMsg(null);
    setLoaded(getBuiltinRepairBundle());
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseBenchmarkArtifactJson(text);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    setErrorMsg(null);
    setLoaded(res.artifact);
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <div className="panel-card control-strip" role="toolbar" aria-label="Benchmark artifact loader">
        <ModeBadge
          label={loaded ? `LOADED · ${loaded.kind.toUpperCase()}` : "ARTIFACTS · EMPTY"}
          tone={loaded ? "teal" : "neutral"}
        />
        <button type="button" className="btn btn--primary" onClick={loadHeldout}>
          Load Verified Held-Out Summary (C54/N07)
        </button>
        <button type="button" className="btn" onClick={loadRepair}>
          Load Gate 5 Repair Sweep (C45)
        </button>
        <label className="btn" style={{ cursor: "pointer" }}>
          <span>Import Manifest JSON</span>
          <input
            type="file"
            accept=".json"
            onChange={(ev) => {
              void handleFileUpload(ev);
            }}
            style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}
          />
        </label>
        {loaded && (
          <button type="button" className="btn" onClick={() => setLoaded(null)}>
            Clear Loaded Artifact
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="panel-card" role="alert" style={{ borderColor: "var(--status-red)" }}>
          <strong>Manifest Validation Error:</strong> {errorMsg}
        </div>
      )}

      {!loaded && (
        <div className="panel-card">
          <EmptyState
            title="No Measured Benchmark Artifacts Loaded"
            description="Per research integrity rules, VeriSpan-AR never displays placeholder or fabricated charts. Load verified C54 held-out results, C45 repair sweep measurements, or import a manifest.json above."
          />
        </div>
      )}

      {loaded?.kind === "heldout" && (
        <>
          <div className="panel-card">
            <h2 style={{ margin: "0 0 8px 0", fontSize: "15px" }}>
              Frozen Held-Out Benchmark Summary (C54 / N07)
            </h2>
            <p className="muted-note" style={{ marginBottom: "12px" }}>
              Config SHA-256: <code>{loaded.manifest.configSha256.slice(0, 16)}…</code> ·{" "}
              {loaded.manifest.summary.totalAttempts.toLocaleString()} paired attempts across 8 independent seeds (701–708).
            </p>
            <dl className="kv-list">
              <dt>Latest / Nominal Wrong Accepts</dt>
              <dd>
                {loaded.manifest.summary.logicalMetrics.latestWrongAcceptCount} /{" "}
                {loaded.manifest.summary.totalAttempts} (
                {(loaded.manifest.summary.logicalMetrics.latestWrongRate * 100).toFixed(2)}%)
              </dd>
              <dt>Exact Consensus Wrong Accepts</dt>
              <dd>
                {loaded.manifest.summary.logicalMetrics.exactWrongAcceptCount} /{" "}
                {loaded.manifest.summary.totalAttempts} (
                {(loaded.manifest.summary.logicalMetrics.exactWrongRate * 100).toFixed(2)}%)
              </dd>
              <dt>Paired Wrong Reduction (95% Boot CI)</dt>
              <dd>
                {(loaded.stats.meanDeltaWrongReduction * 100).toFixed(2)}% [
                {(loaded.stats.bootstrap95CI[0] * 100).toFixed(2)}%,{" "}
                {(loaded.stats.bootstrap95CI[1] * 100).toFixed(2)}%]
              </dd>
              <dt>One-Sided Paired Wilcoxon p</dt>
              <dd>{loaded.stats.wilcoxonOneSidedP.toFixed(6)}</dd>
              <dt>Accept Retention vs Nominal</dt>
              <dd>{(loaded.stats.overallAcceptRetention * 100).toFixed(2)}%</dd>
              <dt>Python Oracle Timing (Median / p95)</dt>
              <dd>
                {loaded.manifest.summary.pythonTimingMetricsMs.medianExactEvalMs.toFixed(4)} ms /{" "}
                {loaded.manifest.summary.pythonTimingMetricsMs.p95ExactEvalMs.toFixed(4)} ms (CPU reference only)
              </dd>
            </dl>
          </div>

          <div className="panel-card">
            <h3 style={{ margin: "0 0 10px 0", fontSize: "14px" }}>
              Stratified Wrong-Accept Count & Exact Coverage
            </h3>
            <svg
              viewBox="0 0 600 180"
              role="img"
              aria-label="Grouped bar chart comparing Latest Wrong Accepts versus Exact Consensus Wrong Accepts across spatial strata"
              style={{ width: "100%", maxWidth: "620px", height: "auto", display: "block", marginBottom: "12px" }}
            >
              {Object.entries(loaded.stats.strata).map(([name, s], idx) => {
                const maxWrong = 75;
                const xBase = 56 + idx * 108;
                const hLatest = Math.round((s.latestWrong / maxWrong) * 110);
                const hExact = Math.max(2, Math.round((s.exactWrong / maxWrong) * 110));
                return (
                  <g key={name}>
                    <rect
                      x={xBase}
                      y={135 - hLatest}
                      width={26}
                      height={Math.max(2, hLatest)}
                      fill="var(--status-amber)"
                      rx={1}
                    >
                      <title>{`${name}: Latest/Nominal wrong accepts = ${s.latestWrong} / ${s.attempts}`}</title>
                    </rect>
                    <text x={xBase + 13} y={130 - hLatest} fontSize="10" textAnchor="middle" fill="var(--status-amber)" fontWeight="700">
                      {s.latestWrong}
                    </text>
                    <rect
                      x={xBase + 30}
                      y={135 - hExact}
                      width={26}
                      height={hExact}
                      fill="var(--accent-teal)"
                      rx={1}
                    >
                      <title>{`${name}: Exact consensus wrong accepts = ${s.exactWrong} / ${s.attempts}`}</title>
                    </rect>
                    <text x={xBase + 43} y={130 - hExact} fontSize="10" textAnchor="middle" fill="var(--accent-teal)" fontWeight="700">
                      {s.exactWrong}
                    </text>
                    <text x={xBase + 28} y={154} fontSize="10" textAnchor="middle" fill="currentColor">
                      {name}
                    </text>
                  </g>
                );
              })}
              <line x1="40" y1="135" x2="585" y2="135" stroke="currentColor" strokeOpacity="0.3" />
              <rect x="44" y="10" width="12" height="10" fill="var(--status-amber)" rx={1} />
              <text x="60" y="19" fontSize="11" fill="currentColor">Latest/Nominal Wrong</text>
              <rect x="210" y="10" width="12" height="10" fill="var(--accent-teal)" rx={1} />
              <text x="226" y="19" fontSize="11" fill="currentColor">Exact Consensus Wrong (0 across all strata)</text>
            </svg>
            <div style={{ overflowX: "auto" }}>
              <table className="spec-table">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)", textAlign: "left" }}>
                    <th style={{ padding: "6px" }}>Stratum</th>
                    <th style={{ padding: "6px" }}>Attempts</th>
                    <th style={{ padding: "6px" }}>Latest Wrong</th>
                    <th style={{ padding: "6px" }}>Exact Wrong</th>
                    <th style={{ padding: "6px" }}>Exact Accepts</th>
                    <th style={{ padding: "6px" }}>Fisher p</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(loaded.stats.strata).map(([name, s]) => (
                    <tr key={name} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "6px", fontWeight: 600 }}>{name}</td>
                      <td style={{ padding: "6px" }}>{s.attempts}</td>
                      <td style={{ padding: "6px" }}>{s.latestWrong}</td>
                      <td style={{ padding: "6px" }}>{s.exactWrong}</td>
                      <td style={{ padding: "6px" }}>{s.exactAccepts}</td>
                      <td style={{ padding: "6px", fontFamily: "monospace" }}>
                        {s.fisherP < 0.001 ? s.fisherP.toExponential(2) : s.fisherP.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {loaded?.kind === "repair" && (
        <div className="panel-card">
          <h2 style={{ margin: "0 0 8px 0", fontSize: "15px" }}>
            {loaded.manifest.gate} (Status: {loaded.manifest.status})
          </h2>
          <p className="muted-note" style={{ marginBottom: "12px" }}>
            128×96 Node.js CPU sweep (0 unexplained mismatches). Negative caching speedup holds at low query density (40 sparse queries under ExactClick take 0.06–0.46 ms vs full witness tree maintenance).
          </p>
          <svg
            viewBox="0 0 600 175"
            role="img"
            aria-label="Bar chart comparing Repair ms, Full Rebuild ms, and 40 sparse Exact Click queries across Gate 5 workloads"
            style={{ width: "100%", maxWidth: "620px", height: "auto", display: "block", marginBottom: "12px" }}
          >
            {loaded.manifest.measuredSweep128x96.map((row, idx) => {
              const maxMs = Math.max(
                25,
                ...loaded.manifest.measuredSweep128x96.map((r) => Math.max(r.repairMs, r.rebuildMs))
              );
              const xBase = 52 + idx * 136;
              const hRep = Math.max(2, Math.round((row.repairMs / maxMs) * 100));
              const hReb = Math.max(2, Math.round((row.rebuildMs / maxMs) * 100));
              const hEx = Math.max(2, Math.round((row.exact40Ms / maxMs) * 100));
              return (
                <g key={row.stratum}>
                  <rect x={xBase} y={132 - hRep} width={22} height={hRep} fill="var(--accent-teal)" rx={1} />
                  <rect x={xBase + 26} y={132 - hReb} width={22} height={hReb} fill="var(--status-neutral)" rx={1} />
                  <rect x={xBase + 52} y={132 - hEx} width={22} height={hEx} fill="var(--status-amber)" rx={1} />
                  <text x={xBase + 36} y={150} fontSize="10" textAnchor="middle" fill="currentColor">
                    {row.stratum.replace("_cutoff", "").replace("_reset", "")}
                  </text>
                </g>
              );
            })}
            <line x1="36" y1="132" x2="585" y2="132" stroke="currentColor" strokeOpacity="0.3" />
            <rect x="40" y="8" width="12" height="10" fill="var(--accent-teal)" rx={1} />
            <text x="56" y="17" fontSize="11" fill="currentColor">Repair (ms)</text>
            <rect x="140" y="8" width="12" height="10" fill="var(--status-neutral)" rx={1} />
            <text x="156" y="17" fontSize="11" fill="currentColor">Full Rebuild (ms)</text>
            <rect x="275" y="8" width="12" height="10" fill="var(--status-amber)" rx={1} />
            <text x="291" y="17" fontSize="11" fill="currentColor">ExactClick 40q (ms)</text>
          </svg>
          <div style={{ overflowX: "auto" }}>
            <table className="spec-table">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-subtle)", textAlign: "left" }}>
                  <th style={{ padding: "6px" }}>Stratum</th>
                  <th style={{ padding: "6px" }}>Mode</th>
                  <th style={{ padding: "6px" }}>Dirty</th>
                  <th style={{ padding: "6px" }}>Recomputed / Total</th>
                  <th style={{ padding: "6px" }}>Repair (ms)</th>
                  <th style={{ padding: "6px" }}>Rebuild (ms)</th>
                  <th style={{ padding: "6px" }}>Exact 40q (ms)</th>
                </tr>
              </thead>
              <tbody>
                {loaded.manifest.measuredSweep128x96.map((row) => (
                  <tr key={row.stratum} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <td style={{ padding: "6px", fontWeight: 600 }}>{row.stratum}</td>
                    <td style={{ padding: "6px" }}>{row.mode}</td>
                    <td style={{ padding: "6px" }}>{(row.dirtyFraction * 100).toFixed(2)}%</td>
                    <td style={{ padding: "6px" }}>
                      {row.recomputedNodes} / {row.fullRebuildNodes}
                    </td>
                    <td style={{ padding: "6px" }}>{row.repairMs.toFixed(2)}</td>
                    <td style={{ padding: "6px" }}>{row.rebuildMs.toFixed(2)}</td>
                    <td style={{ padding: "6px" }}>{row.exact40Ms.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
