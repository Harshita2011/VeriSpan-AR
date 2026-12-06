import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { UiDecisionSummary } from "./DecisionCard";
import { LandingPage } from "./LandingPage";
import { CommandPalette } from "./components/CommandPalette";
import { InspectorPanel } from "./components/InspectorPanel";
import { ErrorBoundary, MarkerStatus, ModeBadge } from "./components/StatusPrimitives";
import { TimelineBar } from "./components/TimelineBar";
import { RouteContent } from "./pages/RouteViews";
import { APP_ROUTES, resolveRouteFromPath, type AppRouteId } from "./routes";

export function AppShell() {
  const [showLanding, setShowLanding] = useState<boolean>(() => window.location.pathname === "/");
  const [routeId, setRouteId] = useState<AppRouteId>(() =>
    resolveRouteFromPath(window.location.pathname).id
  );
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [decision, setDecision] = useState<UiDecisionSummary | null>(null);
  const [selectedWitnessId, setSelectedWitnessId] = useState<string | null>(null);
  const navButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeRoute = APP_ROUTES.find((r) => r.id === routeId) ?? APP_ROUTES[0]!;

  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === "/") {
        setShowLanding(true);
      } else {
        setShowLanding(false);
        setRouteId(resolveRouteFromPath(window.location.pathname).id);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigateTo = useCallback((nextId: AppRouteId) => {
    const target = APP_ROUTES.find((r) => r.id === nextId);
    if (!target) return;
    setShowLanding(false);
    setRouteId(nextId);
    setNavOpen(false);
    if (window.location.pathname !== target.path) {
      window.history.pushState({ routeId: nextId }, "", target.path);
    }
  }, []);

  const navigateHome = useCallback(() => {
    setShowLanding(true);
    setNavOpen(false);
    if (window.location.pathname !== "/") {
      window.history.pushState({ landing: true }, "", "/");
    }
  }, []);

  useEffect(() => {
    const onGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  if (showLanding) {
    return (
      <>
        <LandingPage
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
          onNavigate={navigateTo}
          onOpenPalette={() => setPaletteOpen(true)}
        />
        <CommandPalette
          open={paletteOpen}
          theme={theme}
          onClose={() => setPaletteOpen(false)}
          onNavigate={navigateTo}
          onNavigateHome={navigateHome}
          onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        />
      </>
    );
  }

  const handleNavKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = (index + 1) % APP_ROUTES.length;
      navButtonRefs.current[next]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = (index - 1 + APP_ROUTES.length) % APP_ROUTES.length;
      navButtonRefs.current[prev]?.focus();
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main workspace
      </a>

      <header className="top-bar">
        <div className="top-bar__group">
          <button
            type="button"
            className="btn drawer-toggle drawer-toggle--nav"
            onClick={() => setNavOpen((v) => !v)}
            aria-expanded={navOpen}
            aria-controls="primary-nav"
          >
            Menu
          </button>
          <button
            type="button"
            className="brand-mark"
            onClick={navigateHome}
            style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
            aria-label="VeriSpan-AR Overview"
          >
            <span className="brand-mark__dot" aria-hidden="true" />
            <span>VeriSpan-AR</span>
            <span className="brand-mark__tag" aria-hidden="true">Spatial Witness Studio</span>
          </button>
          <ModeBadge label={activeRoute.modeLabel} tone={activeRoute.modeTone} />
          <MarkerStatus status={decision?.trackingStatus ?? "NO_TRACKING"} />
        </div>

        <div className="top-bar__group">
          <span className="badge" aria-label="Current frame">
            Frame {decision?.frameId ?? "—"}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open quick workspace command palette"
          >
            Index ⌘K
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
            aria-label={`Toggle color theme (currently ${theme})`}
          >
            Theme: {theme === "light" ? "Light" : "Dark"}
          </button>
          <button
            type="button"
            className="btn drawer-toggle drawer-toggle--inspector"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-expanded={inspectorOpen}
            aria-controls="witness-inspector"
          >
            Inspector
          </button>
        </div>
      </header>

      <div className="workspace-grid">
        <nav
          id="primary-nav"
          aria-label="Primary"
          className={navOpen ? "side-nav side-nav--open" : "side-nav"}
        >
          <p className="side-nav__title">Workspaces</p>
          <ul className="nav-list">
            {APP_ROUTES.map((route, idx) => {
              const active = route.id === routeId;
              return (
                <li key={route.id}>
                  <button
                    ref={(el) => {
                      navButtonRefs.current[idx] = el;
                    }}
                    type="button"
                    className="nav-link"
                    aria-current={active ? "page" : undefined}
                    onClick={() => navigateTo(route.id)}
                    onKeyDown={(e) => handleNavKeyDown(idx, e)}
                  >
                    <span className="nav-link__num" aria-hidden="true">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{route.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <main id="main-content" className="main-viewport" tabIndex={-1}>
          <div className="sr-only" aria-live="polite">
            Active workspace: {activeRoute.label}. {activeRoute.modeLabel}.
          </div>
          <header className="studio-masthead">
            <div>
              <p className="studio-masthead__eyebrow">
                {`Section ${String(APP_ROUTES.findIndex((r) => r.id === activeRoute.id) + 1).padStart(2, "0")} / 06 · ${activeRoute.modeLabel}`}
              </p>
              <h1 className="studio-masthead__title">{activeRoute.label}</h1>
              <p className="studio-masthead__summary">{activeRoute.summary}</p>
            </div>
            <span className="badge" aria-hidden="true">
              LOCAL · CPU VERIFIED
            </span>
          </header>
          <ErrorBoundary>
            <RouteContent
              routeId={routeId}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              onDecisionUpdate={setDecision}
              selectedWitnessId={selectedWitnessId}
            />
          </ErrorBoundary>
        </main>

        <InspectorPanel
          isOpen={inspectorOpen}
          onClose={() => setInspectorOpen(false)}
          routeLabel={activeRoute.label}
          decision={decision}
          onSelectWitness={setSelectedWitnessId}
        />
      </div>

      <TimelineBar
        collapsed={timelineCollapsed}
        onToggle={() => setTimelineCollapsed((c) => !c)}
      />

      <CommandPalette
        open={paletteOpen}
        theme={theme}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigateTo}
        onNavigateHome={navigateHome}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
      />
    </div>
  );
}
