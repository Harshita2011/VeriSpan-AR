import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";
import { APP_ROUTES, type AppRouteId } from "./routes";

interface SandboxRect {
  readonly id: "alpha" | "guard" | "beta";
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const SANDBOX_RECTS: readonly SandboxRect[] = [
  { id: "guard", label: "GUARD BLOCKER", x: 158, y: 44, w: 100, h: 160 },
  { id: "alpha", label: "PART ALPHA", x: 56, y: 66, w: 114, h: 116 },
  { id: "beta", label: "PART BETA", x: 274, y: 78, w: 94, h: 94 }
];

function hitTestSandbox(px: number, py: number): "alpha" | "guard" | "beta" | "empty" {
  for (const r of SANDBOX_RECTS) {
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      return r.id;
    }
  }
  return "empty";
}

interface AtelierPlate {
  readonly id: string;
  readonly indexLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly locationTag: string;
  readonly imageSrc: string;
  readonly alt: string;
  readonly routeId: AppRouteId;
  readonly ctaLabel: string;
  readonly caption: string;
}

const ATELIER_PLATES: readonly AtelierPlate[] = [
  {
    id: "plate-atelier",
    indexLabel: "PLATE 00",
    title: "Planar Calibration Bench",
    subtitle: "ArUco Fiducial & Vernier Optics",
    locationTag: "Conceptual Studio Plate",
    imageSrc: "/images/hero-atelier-ar.jpg",
    alt: "Minimalist limestone architectural studio desk showing a black-and-ivory fiducial marker board on brushed aluminum beside a vernier caliper and optical lens.",
    routeId: "studio",
    ctaLabel: "Open AR Studio",
    caption:
      "Illustrative studio plate depicting planar ArUco target anchoring and optical calibration geometry prior to multi-candidate consensus checks."
  },
  {
    id: "plate-studio",
    indexLabel: "PLATE 01",
    title: "AR Studio & Planar Anchoring",
    subtitle: "Live RGB Webcam",
    locationTag: "Aruco MIP 36h12",
    imageSrc: "/images/workspace-studio-marker.jpg",
    alt: "Overhead architectural closeup of an articulated matte black RGB camera pointing down toward a black-and-white geometric fiducial marker on stone.",
    routeId: "studio",
    ctaLabel: "Open AR Studio",
    caption:
      "Permission-gated RGB camera pipeline with sub-pixel homography pose estimation and poseEpoch fencing across tracking loss."
  },
  {
    id: "plate-lab",
    indexLabel: "PLATE 02",
    title: "Research Lab & Witness Inspector",
    subtitle: "Three.js Workbench",
    locationTag: "Adaptive Quadtree",
    imageSrc: "/images/workspace-lab-assembly.jpg",
    alt: "Architectural 3D studio render showing a brushed teal cylinder, matte black guard bracket, and milled ivory aluminum housing on an engraved optical bench.",
    routeId: "lab",
    ctaLabel: "Launch Research Lab",
    caption:
      "Interactive Assembly and Shelving workbenches inspecting certified clear interior tiles against ambiguous occlusion edges."
  },
  {
    id: "plate-replay",
    indexLabel: "PLATE 03",
    title: "Deterministic Replay Studio",
    subtitle: "Offline Trace",
    locationTag: "Schema v1.0",
    imageSrc: "/images/workspace-replay-trace.jpg",
    alt: "Architectural elevation drawing printed in fine oxidized teal ink on textured cotton paper beneath an optical glass scale and black drafting compasses.",
    routeId: "replay",
    ctaLabel: "Inspect Trace Replay",
    caption:
      "Frame-by-frame offline JSONL verification with auto-playback transport, event filters, and strict malformed-input quarantine."
  },
  {
    id: "plate-benchmarks",
    indexLabel: "PLATE 04",
    title: "Empirical Benchmarks & Audits",
    subtitle: "5,760 Held-Out Trials",
    locationTag: "Gate 5 Sweeps",
    imageSrc: "/images/workspace-shelving-array.jpg",
    alt: "Orthographic elevation of a modular anodized aluminum shelving rack holding stone grey, obsidian black, and oxidized teal containers.",
    routeId: "benchmarks",
    ctaLabel: "Explore Benchmarks",
    caption:
      "Frozen held-out error distributions (0 / 5,760 exact consensus errors vs 81 nominal mis-accepts) and explicit Gate 5 cost frontiers."
  }
];

function useScrollReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const id = window.setTimeout(() => setRevealed(true), 0);
      return () => window.clearTimeout(id);
    }

    const checkPosition = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.98) {
        setRevealed(true);
        return true;
      }
      return false;
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries, obs) => {
              for (const entry of entries) {
                if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
                  setRevealed(true);
                  obs.disconnect();
                }
              }
            },
            { threshold: 0.04, rootMargin: "80px 0px 40px 0px" }
          )
        : null;

    observer?.observe(el);
    const onScroll = () => {
      if (checkPosition()) {
        window.removeEventListener("scroll", onScroll);
        observer?.disconnect();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const initId = window.setTimeout(checkPosition, 16);
    return () => {
      window.clearTimeout(initId);
      window.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, []);

  return [ref, revealed] as const;
}

function MonographRow({
  item,
  plateIndex,
  onNavigate,
  onOpenLightbox
}: {
  item: AtelierPlate;
  plateIndex: number;
  onNavigate: (routeId: AppRouteId) => void;
  onOpenLightbox: (index: number) => void;
}) {
  const [rowRef, rowRevealed] = useScrollReveal<HTMLElement>();
  const [curtainRef, curtainRevealed] = useScrollReveal<HTMLDivElement>();

  return (
    <article
      ref={rowRef}
      data-revealed={rowRevealed}
      className="monograph-row arch-reveal"
    >
      <div className="monograph-row__left">
        <span className="landing-card__disclosure">
          {item.indexLabel} · Conceptual Studio Render
        </span>
        <h3 className="monograph-row__title">{item.title}</h3>
        <div className="monograph-row__rule" aria-hidden="true" />
        <p className="muted-note" style={{ margin: "6px 0 0 0" }}>
          {item.caption}
        </p>
      </div>

      <div
        ref={curtainRef}
        data-revealed={curtainRevealed}
        className="monograph-row__center arch-curtain"
      >
        <img
          src={item.imageSrc}
          alt={item.alt}
          className="monograph-row__img"
          loading="eager"
        />
        <button
          type="button"
          className="monograph-row__plus"
          onClick={() => onOpenLightbox(plateIndex)}
          aria-label={`Inspect full plate for ${item.title}`}
        >
          +
        </button>
      </div>

      <div className="monograph-row__right">
        <div className="monograph-row__meta">
          <span>{item.subtitle}</span>
          <span>{item.locationTag}</span>
        </div>
        <button
          type="button"
          className="landing-pill-btn landing-pill-btn--dark"
          onClick={() => onNavigate(item.routeId)}
        >
          {item.ctaLabel} →
        </button>
      </div>
    </article>
  );
}

export function LandingPage({
  theme,
  onToggleTheme,
  onNavigate,
  onOpenPalette
}: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigate: (routeId: AppRouteId) => void;
  onOpenPalette?: () => void;
}) {
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [plateMode, setPlateMode] = useState<"witness" | "nominal">("witness");
  const [cursor, setCursor] = useState<{ x: number; y: number }>({ x: 106, y: 122 });
  const [shiftRadius, setShiftRadius] = useState<number>(6);
  const [draggingCursor, setDraggingCursor] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const discoverRef = useRef<HTMLElement | null>(null);

  const heroSlides = ATELIER_PLATES.slice(0, 4);

  // Subtle architectural slide rotation every 6.5s
  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroSlideIndex((prev) => (prev + 1) % heroSlides.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [heroSlides.length]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const y = window.scrollY;
      setScrollProgress(Math.min(100, Math.max(0, Math.round((y / scrollable) * 100))));
      setScrolledPastHero(y > 110);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((i) => (i === null ? 0 : (i + 1) % ATELIER_PLATES.length));
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((i) =>
          i === null ? 0 : (i - 1 + ATELIER_PLATES.length) % ATELIER_PLATES.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex]);

  const updateCursorFromPointer = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(Math.min(390, Math.max(30, ((clientX - rect.left) / rect.width) * 420)));
    const y = Math.round(Math.min(220, Math.max(30, ((clientY - rect.top) / rect.height) * 250)));
    setCursor({ x, y });
  }, []);

  const handleSvgPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDraggingCursor(true);
    updateCursorFromPointer(event.clientX, event.clientY);
  };

  const handleSvgPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingCursor) return;
    updateCursorFromPointer(event.clientX, event.clientY);
  };

  const sandboxEval = useMemo(() => {
    const centerHit = hitTestSandbox(cursor.x, cursor.y);
    const stencil: ReadonlyArray<readonly [number, number]> = [
      [cursor.x, cursor.y],
      [cursor.x - shiftRadius, cursor.y],
      [cursor.x + shiftRadius, cursor.y],
      [cursor.x, cursor.y - shiftRadius],
      [cursor.x, cursor.y + shiftRadius]
    ];
    const hits = stencil.map(([sx, sy]) => hitTestSandbox(sx, sy));
    const unique = Array.from(new Set(hits));
    const unanimousTarget =
      unique.length === 1 && (unique[0] === "alpha" || unique[0] === "beta") ? unique[0] : null;
    const hasHazard = hits.some((h) => h !== centerHit) || centerHit === "guard";

    if (plateMode === "witness") {
      if (unanimousTarget) {
        return {
          status: "ACCEPT" as const,
          badgeTone: "badge--teal" as const,
          headline: `ACCEPT · ${unanimousTarget === "alpha" ? "PART ALPHA" : "PART BETA"}`,
          subline: `All 5 shifted samples (${shiftRadius}px envelope) agree unconditionally.`,
          stencil,
          hits
        };
      }
      return {
        status: "DEFER" as const,
        badgeTone: "badge--amber" as const,
        headline: "DEFER · AMBIGUOUS CORRIDOR",
        subline: `Boundary/blocker conflict across ±${shiftRadius}px envelope (${unique.join(" / ")}). Commit blocked.`,
        stencil,
        hits
      };
    }

    if (centerHit === "alpha" || centerHit === "beta") {
      if (hasHazard) {
        return {
          status: "RISK" as const,
          badgeTone: "badge--red" as const,
          headline: `NOMINAL RISK · BLIND ${centerHit.toUpperCase()}`,
          subline: `Center hits ${centerHit}, yet ±${shiftRadius}px latency shift crosses an adjacent boundary or blocker!`,
          stencil,
          hits
        };
      }
      return {
        status: "NOMINAL_OK" as const,
        badgeTone: "badge--teal" as const,
        headline: `NOMINAL ACCEPT · ${centerHit.toUpperCase()}`,
        subline: `Single-frame pick agrees here, though it remains blind to larger latency shifts.`,
        stencil,
        hits
      };
    }

    return {
      status: "NOMINAL_MISS" as const,
      badgeTone: "badge--amber" as const,
      headline: `NOMINAL HIT · ${centerHit.toUpperCase()}`,
      subline: "Nominal single-frame sampler targets blocker or empty background.",
      stencil,
      hits
    };
  }, [cursor.x, cursor.y, plateMode, shiftRadius]);

  const [discoverRevealRef, discoverRevealed] = useScrollReveal<HTMLDivElement>();
  const [obsidianRevealRef, obsidianRevealed] = useScrollReveal<HTMLDivElement>();
  const [ledgerRevealRef, ledgerRevealed] = useScrollReveal<HTMLDivElement>();
  const activeLightbox = lightboxIndex !== null ? ATELIER_PLATES[lightboxIndex] ?? null : null;

  return (
    <div className="landing-root">
      <a className="skip-link" href="#landing-main">
        Skip to main content
      </a>

      <header
        className={`landing-nav ${scrolledPastHero ? "landing-nav--scrolled" : "landing-nav--over-hero"}`}
      >
        <div className="landing-nav__inner">
          <div className="brand-mark">
            <span className="brand-mark__dot" aria-hidden="true" />
            <span>VeriSpan-AR</span>
          </div>

          <nav aria-label="Landing quick links" className="landing-nav__links">
            {APP_ROUTES.slice(0, 5).map((r, idx) => (
              <button
                key={r.id}
                type="button"
                className="landing-nav__link"
                onClick={() => onNavigate(r.id)}
              >
                <span className="landing-nav__num" aria-hidden="true">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span>{r.label}</span>
              </button>
            ))}
          </nav>

          <div className="top-bar__group">
            {onOpenPalette && (
              <button
                type="button"
                className="landing-pill-btn landing-pill-btn--ghost"
                onClick={onOpenPalette}
                aria-label="Open workspace command index"
              >
                Index ⌘K
              </button>
            )}
            <button
              type="button"
              className="landing-pill-btn landing-pill-btn--ghost"
              onClick={onToggleTheme}
              aria-label={`Toggle color theme (currently ${theme})`}
            >
              Theme: {theme === "light" ? "Light" : "Dark"}
            </button>
            <button
              type="button"
              className="landing-pill-btn landing-pill-btn--light"
              onClick={() => onNavigate("studio")}
            >
              Enter Studio
            </button>
          </div>
        </div>
        <div
          className="landing-nav__progress"
          style={{ width: `${scrollProgress}%` }}
          aria-hidden="true"
        />
      </header>

      <main id="landing-main" tabIndex={-1}>
        {/* 1. Fullscreen Cinematic Editorial Hero */}
        <section className="hero-stage" aria-label="VeriSpan-AR Studio Showcase">
          <div className="hero-stage__slides" aria-hidden="true">
            {heroSlides.map((slide, idx) => (
              <div
                key={slide.id}
                className={
                  idx === heroSlideIndex
                    ? "hero-stage__slide hero-stage__slide--active"
                    : "hero-stage__slide"
                }
              >
                <img src={slide.imageSrc} alt="" className="hero-stage__img" />
              </div>
            ))}
          </div>
          <div className="hero-stage__scrim" aria-hidden="true" />

          <div className="hero-stage__top-spacer">
            <span>VIT VELLORE · SCOPE · CSI4005</span>
            <span>{heroSlides[heroSlideIndex]?.indexLabel} · CONCEPTUAL STUDIO PLATE</span>
          </div>

          <div className="hero-stage__signature" aria-hidden="true">
            <span>VeriSpan</span>
            <span>&amp;</span>
            <span>Spatial</span>
            <span>Validation</span>
          </div>

          <div className="hero-stage__bottom">
            {/* Circular Hero Slide Thumbnails */}
            <div className="hero-thumbs" role="group" aria-label="Select background plate">
              {heroSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  className={
                    idx === heroSlideIndex ? "hero-thumb hero-thumb--active" : "hero-thumb"
                  }
                  onClick={() => setHeroSlideIndex(idx)}
                  aria-label={`Preview studio plate ${idx + 1}: ${slide.title}`}
                  aria-pressed={idx === heroSlideIndex}
                >
                  <img src={slide.imageSrc} alt={slide.alt} className="hero-thumb__img" />
                </button>
              ))}
            </div>

            <div className="hero-stage__statement-col">
              <h1 className="hero-stage__headline">
                Frame-aware geometry for reliable AR selection.
              </h1>
              <div className="hero-stage__actions">
                <div className="control-strip">
                  <button
                    type="button"
                    className="landing-pill-btn landing-pill-btn--light"
                    onClick={() => onNavigate("studio")}
                  >
                    Open Live AR Studio →
                  </button>
                  <button
                    type="button"
                    className="landing-pill-btn landing-pill-btn--ghost"
                    onClick={() => setLightboxIndex(heroSlideIndex)}
                  >
                    Inspect Full Plate
                  </button>
                </div>
                <button
                  type="button"
                  className="hero-discover-link"
                  onClick={() =>
                    discoverRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                >
                  ° Discover
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Oversized Typographic Manifesto Statement Band */}
        <div className="landing-container">
          <section ref={discoverRef} id="discover" className="discover-band" aria-label="Introduction">
            <div
              ref={discoverRevealRef}
              data-revealed={discoverRevealed}
              className="discover-band__lead-row arch-reveal"
            >
              <button
                type="button"
                className="discover-band__inset-card"
                onClick={() => setLightboxIndex(0)}
                aria-label="Open full bench plate lightbox"
              >
                <img src="/images/hero-atelier-ar.jpg" alt={ATELIER_PLATES[0]!.alt} />
                <span className="discover-band__inset-tag">Plate 00 · Optics</span>
              </button>

              <p className="discover-band__h1">
                VeriSpan-AR certifies camera-based virtual interactions before state mutation — rejecting transient occlusion mis-picks under explicit frame and shift uncertainty.
              </p>
            </div>

            <div className="discover-band__cols">
              <div>
                <p className="discover-band__col-title">Re-Imagined AR Selection</p>
                <p className="muted-note">Exact Multi-Candidate Consensus</p>
              </div>
              <div>
                <p className="discover-band__col-title">100% Local Verification</p>
                <p className="muted-note">CPU · Ordinary RGB Webcam · Zero Headsets</p>
              </div>
              <div style={{ display: "grid", gap: "14px" }}>
                <p style={{ margin: 0 }}>
                  Nominal single-frame picking commits unintended targets whenever an optical pose lags,
                  jitter shifts across a boundary, or a transient guard sweeps across the crosshair.
                  VeriSpan-AR treats presentation uncertainty as first-class geometry.
                </p>
                <p style={{ margin: 0 }}>
                  Every click queries all candidate frame delays and spatial shifts, accepting only
                  on unanimous agreement and fencing every state mutation behind a synchronous
                  epoch-locked commit owner.
                </p>
                <div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onNavigate("lab")}
                  >
                    ° Explore Research Lab →
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Signature Center-Framed Architectural Monograph Stack */}
          <section className="monographs-band" aria-label="Workspace monographs">
            {ATELIER_PLATES.slice(1).map((item, idx) => (
              <MonographRow
                key={item.id}
                item={item}
                plateIndex={idx + 1}
                onNavigate={onNavigate}
                onOpenLightbox={setLightboxIndex}
              />
            ))}
          </section>
        </div>

        {/* 4. Contrast Obsidian Chapter: Empirical Results & Live Draggable Witness Sandbox */}
        <section className="obsidian-band" aria-label="Interactive spatial witness sandbox and verified metrics">
          <div className="landing-container">
            <div
              ref={obsidianRevealRef}
              data-revealed={obsidianRevealed}
              className="obsidian-grid arch-reveal"
            >
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "24px" }}>
                <div style={{ display: "grid", gap: "14px" }}>
                  <p className="landing-eyebrow">INTERACTIVE SANDBOX · VERIFIED METRICS</p>
                  <h2 className="landing-section__title" style={{ color: "#f4f2ed" }}>
                    Sound spatial witnesses verified by independent Python rational oracles.
                  </h2>
                  <p style={{ margin: 0, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
                    Drag the crosshair across the right blueprint or expand the shift envelope δ.
                    Under Adaptive Witness, unanimity across all shifted samples certifies clear interior
                    selections while automatically deferring along ambiguous guard corridors.
                  </p>
                </div>

                <div className="obsidian-metrics">
                  <div className="obsidian-metric">
                    <span className="obsidian-metric__val">5,760</span>
                    <span className="obsidian-metric__label">Frozen Held-Out Attempts</span>
                  </div>
                  <div className="obsidian-metric">
                    <span className="obsidian-metric__val">0 / 5,760</span>
                    <span className="obsidian-metric__label">Exact Consensus Errors (vs 81 nominal)</span>
                  </div>
                  <div className="obsidian-metric">
                    <span className="obsidian-metric__val">13.2×</span>
                    <span className="obsidian-metric__label">Fewer Recomputed Nodes (1.27% patch)</span>
                  </div>
                  <div className="obsidian-metric">
                    <span className="obsidian-metric__val">100% CPU</span>
                    <span className="obsidian-metric__label">Offline Deterministic Replay</span>
                  </div>
                </div>
              </div>

              <aside className="landing-plate" aria-label="Interactive spatial witness sandbox">
                <div className="landing-plate__header">
                  <span className="badge" style={{ margin: 0 }}>
                    PLATE 01 · DRAG CROSSHAIR OR ADJUST SHIFT
                  </span>
                  <div className="control-strip">
                    <button
                      type="button"
                      className={plateMode === "witness" ? "btn btn--primary" : "btn"}
                      style={{ minHeight: "32px", fontSize: "12px", padding: "0 10px" }}
                      onClick={() => setPlateMode("witness")}
                    >
                      Adaptive Witness
                    </button>
                    <button
                      type="button"
                      className={plateMode === "nominal" ? "btn btn--primary" : "btn"}
                      style={{ minHeight: "32px", fontSize: "12px", padding: "0 10px" }}
                      onClick={() => setPlateMode("nominal")}
                    >
                      Nominal Single-Frame
                    </button>
                  </div>
                </div>

                <div className="landing-plate__sandbox-bar">
                  <span className={`badge ${sandboxEval.badgeTone}`} role="status">
                    {sandboxEval.headline}
                  </span>
                  <div className="control-strip" style={{ gap: "6px" }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: "28px", fontSize: "11px", padding: "0 8px" }}
                      onClick={() => setCursor({ x: 106, y: 122 })}
                    >
                      Safe Alpha
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: "28px", fontSize: "11px", padding: "0 8px" }}
                      onClick={() => setCursor({ x: 155, y: 122 })}
                    >
                      Edge Straddle
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: "28px", fontSize: "11px", padding: "0 8px" }}
                      onClick={() => setCursor({ x: 320, y: 124 })}
                    >
                      Safe Beta
                    </button>
                  </div>
                </div>

                <div className="landing-plate__canvas">
                  <svg
                    ref={svgRef}
                    viewBox="0 0 420 250"
                    role="application"
                    tabIndex={0}
                    aria-label="Interactive spatial consensus diagram. Click or drag to test pointer consensus; use arrow keys to nudge crosshair."
                    onPointerDown={handleSvgPointerDown}
                    onPointerMove={handleSvgPointerMove}
                    onPointerUp={() => setDraggingCursor(false)}
                    onPointerCancel={() => setDraggingCursor(false)}
                    onKeyDown={(e) => {
                      const step = 6;
                      if (e.key === "ArrowRight") {
                        e.preventDefault();
                        setCursor((c) => ({ ...c, x: Math.min(390, c.x + step) }));
                      } else if (e.key === "ArrowLeft") {
                        e.preventDefault();
                        setCursor((c) => ({ ...c, x: Math.max(30, c.x - step) }));
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setCursor((c) => ({ ...c, y: Math.min(220, c.y + step) }));
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setCursor((c) => ({ ...c, y: Math.max(30, c.y - step) }));
                      }
                    }}
                    style={{ width: "100%", height: "auto", display: "block", cursor: "crosshair", touchAction: "none" }}
                  >
                    <defs>
                      <pattern
                        id="landing-hatch"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <rect width="8" height="8" fill="var(--status-amber-soft)" fillOpacity="0.45" />
                        <line x1="0" y1="0" x2="0" y2="8" stroke="var(--status-amber)" strokeWidth="1.5" />
                      </pattern>
                    </defs>

                    <rect x="24" y="22" width="372" height="206" fill="none" stroke="var(--border-strong)" strokeWidth="1" />

                    <rect x="56" y="66" width="114" height="116" fill="var(--accent-teal-soft)" stroke="var(--accent-teal)" strokeWidth="1.5" />
                    <text x="104" y="84" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="var(--ink-primary)">
                      PART ALPHA
                    </text>

                    {plateMode === "witness" && (
                      <rect
                        x={56 + shiftRadius}
                        y={66 + shiftRadius}
                        width={Math.max(0, Math.min(158 - shiftRadius, 170) - (56 + shiftRadius))}
                        height={Math.max(0, 116 - shiftRadius * 2)}
                        fill="var(--accent-teal)"
                        fillOpacity="0.18"
                        stroke="var(--accent-teal)"
                        strokeWidth="1.5"
                      />
                    )}

                    <rect x="274" y="78" width="94" height="94" fill="var(--bg-elevated)" stroke="var(--border-strong)" strokeWidth="1.5" />
                    <text x="321" y="100" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="var(--ink-secondary)">
                      PART BETA
                    </text>
                    {plateMode === "witness" && (
                      <rect
                        x={274 + shiftRadius}
                        y={78 + shiftRadius}
                        width={Math.max(0, 94 - shiftRadius * 2)}
                        height={Math.max(0, 94 - shiftRadius * 2)}
                        fill="var(--accent-teal)"
                        fillOpacity="0.14"
                        stroke="var(--accent-teal)"
                        strokeWidth="1.2"
                      />
                    )}

                    <rect
                      x={158 - (plateMode === "witness" ? shiftRadius : 0)}
                      y={44 - (plateMode === "witness" ? shiftRadius : 0)}
                      width={100 + (plateMode === "witness" ? shiftRadius * 2 : 0)}
                      height={160 + (plateMode === "witness" ? shiftRadius * 2 : 0)}
                      fill={plateMode === "witness" ? "url(#landing-hatch)" : "var(--status-neutral-soft)"}
                      stroke={plateMode === "witness" ? "var(--status-amber)" : "var(--ink-secondary)"}
                      strokeWidth="1.5"
                      strokeDasharray={plateMode === "witness" ? "4 3" : undefined}
                    />
                    <text x="208" y="130" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="var(--ink-primary)">
                      GUARD BLOCKER
                    </text>

                    {plateMode === "witness" && shiftRadius > 0 && (
                      <>
                        <circle
                          cx={cursor.x}
                          cy={cursor.y}
                          r={shiftRadius}
                          fill="none"
                          stroke="var(--ink-primary)"
                          strokeWidth="1.2"
                          strokeDasharray="2 2"
                        />
                        {sandboxEval.stencil.map(([sx, sy], idx) => (
                          <circle
                            key={idx}
                            cx={sx}
                            cy={sy}
                            r={2.4}
                            fill={
                              sandboxEval.hits[idx] === "alpha" || sandboxEval.hits[idx] === "beta"
                                ? "var(--accent-teal)"
                                : "var(--status-amber)"
                            }
                          />
                        ))}
                      </>
                    )}

                    <circle
                      cx={cursor.x}
                      cy={cursor.y}
                      r={6}
                      fill="none"
                      stroke={
                        sandboxEval.status === "ACCEPT" || sandboxEval.status === "NOMINAL_OK"
                          ? "var(--accent-teal)"
                          : sandboxEval.status === "RISK"
                            ? "var(--status-red)"
                            : "var(--status-amber)"
                      }
                      strokeWidth="2"
                    />
                    <line x1={cursor.x - 10} y1={cursor.y} x2={cursor.x + 10} y2={cursor.y} stroke="var(--ink-primary)" strokeWidth="1" />
                    <line x1={cursor.x} y1={cursor.y - 10} x2={cursor.x} y2={cursor.y + 10} stroke="var(--ink-primary)" strokeWidth="1" />
                  </svg>
                </div>

                <div className="landing-plate__slider-row">
                  <label className="landing-slider-label">
                    <span>Shift Envelope δ = {shiftRadius} px</span>
                    <input
                      type="range"
                      min={0}
                      max={14}
                      step={1}
                      value={shiftRadius}
                      aria-label="Presentation shift envelope radius in pixels"
                      onChange={(e) => setShiftRadius(Number(e.target.value))}
                    />
                  </label>
                  <span className="muted-note" style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}>
                    Cursor ({cursor.x}, {cursor.y}) · {sandboxEval.subline}
                  </span>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* 5. Editorial Scope & Integrity Dossier Rows */}
        <div className="landing-container">
          <section
            ref={ledgerRevealRef}
            data-revealed={ledgerRevealed}
            className="ledger-band arch-reveal"
            aria-label="Engineering scope and empirical disclosure"
          >
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
              <div>
                <p className="landing-eyebrow">CONDITIONAL SOUNDNESS & DISCLOSURE</p>
                <h2 className="landing-section__title">Built with transparent empirical limits.</h2>
              </div>
              <button type="button" className="btn" onClick={() => onNavigate("benchmarks")}>
                Inspect Held-Out Evidence →
              </button>
            </div>

            <div className="ledger-rows">
              <div className="ledger-row">
                <span className="ledger-row__tag">PURE CORE</span>
                <div className="ledger-row__thumb">
                  <img src="/images/hero-atelier-ar.jpg" alt={ATELIER_PLATES[0]!.alt} />
                </div>
                <div>
                  <h3 className="ledger-row__title">One-Way Core & Commit Authority</h3>
                  <span className="ledger-row__pill">INVARIANTS</span>
                </div>
                <p className="muted-note" style={{ margin: 0 }}>
                  <code>packages/core</code> never imports React, Three.js, DOM, or camera streams.
                  Mutations pass a synchronous request owner fenced by poseEpoch and worker generation.
                </p>
              </div>

              <div className="ledger-row">
                <span className="ledger-row__tag">SPARSE REGIME</span>
                <div className="ledger-row__thumb">
                  <img src="/images/workspace-lab-assembly.jpg" alt={ATELIER_PLATES[2]!.alt} />
                </div>
                <div>
                  <h3 className="ledger-row__title">Disclosed Sparse Click Cost</h3>
                  <span className="ledger-row__pill">GATE 5 COST</span>
                </div>
                <p className="muted-note" style={{ margin: 0 }}>
                  Sparse queries (≤ 40 clicks/epoch) run faster via direct per-click consensus than
                  maintaining a quadtree; arbitrary 3D physical occluders stay outside modeled guarantees.
                </p>
              </div>

              <div className="ledger-row">
                <span className="ledger-row__tag">HARDWARE CHECK</span>
                <div className="ledger-row__thumb">
                  <img src="/images/workspace-studio-marker.jpg" alt={ATELIER_PLATES[1]!.alt} />
                </div>
                <div>
                  <h3 className="ledger-row__title">Manual RGB Webcam Scope</h3>
                  <span className="ledger-row__pill">LIVE STUDIO</span>
                </div>
                <p className="muted-note" style={{ margin: 0 }}>
                  All CI checks validate deterministic replay and synthetic suites. Live physical camera
                  verification remains a dedicated owner checklist (camera-manual.md).
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <span>VeriSpan-AR · VIT Vellore · School of Computer Science and Engineering (SCOPE)</span>
          <div className="top-bar__group">
            <button type="button" className="landing-nav__link" onClick={() => onNavigate("settings")}>
              Settings & Diagnostics
            </button>
            <button type="button" className="landing-nav__link" onClick={() => onNavigate("about")}>
              Architecture & Scope
            </button>
          </div>
        </div>
      </footer>

      {activeLightbox && (
        <div
          className="palette-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Architectural plate viewer: ${activeLightbox.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIndex(null);
          }}
        >
          <div className="lightbox-dialog">
            <div className="lightbox-dialog__head">
              <div>
                <span className="spec-pillar__index">
                  {activeLightbox.indexLabel} · {activeLightbox.subtitle}
                </span>
                <h3 style={{ margin: "2px 0 0 0", fontSize: "18px" }}>{activeLightbox.title}</h3>
              </div>
              <div className="control-strip">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setLightboxIndex((i) =>
                      i === null ? 0 : (i - 1 + ATELIER_PLATES.length) % ATELIER_PLATES.length
                    )
                  }
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setLightboxIndex((i) => (i === null ? 0 : (i + 1) % ATELIER_PLATES.length))
                  }
                >
                  Next →
                </button>
                <button type="button" className="btn" onClick={() => setLightboxIndex(null)}>
                  Close (Esc)
                </button>
              </div>
            </div>

            <div className="lightbox-dialog__stage">
              <img
                src={activeLightbox.imageSrc}
                alt={activeLightbox.alt}
                className="lightbox-dialog__img"
              />
            </div>

            <div className="lightbox-dialog__foot">
              <p className="muted-note" style={{ margin: 0 }}>
                {activeLightbox.caption}
              </p>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  const target = activeLightbox.routeId;
                  setLightboxIndex(null);
                  onNavigate(target);
                }}
              >
                {activeLightbox.ctaLabel} →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
