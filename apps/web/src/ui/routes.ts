export type AppRouteId =
  | "studio"
  | "lab"
  | "replay"
  | "benchmarks"
  | "settings"
  | "about";

export interface AppRouteMeta {
  readonly id: AppRouteId;
  readonly path: `/${AppRouteId}`;
  readonly label: string;
  readonly modeLabel: string;
  readonly modeTone: "teal" | "amber" | "neutral";
  readonly summary: string;
}

export const APP_ROUTES: readonly AppRouteMeta[] = [
  {
    id: "studio",
    path: "/studio",
    label: "AR Studio",
    modeLabel: "LIVE CAMERA · IDLE",
    modeTone: "neutral",
    summary: "Local RGB webcam capture, planar marker tracking, and virtual interaction controls."
  },
  {
    id: "lab",
    path: "/lab",
    label: "Research Lab",
    modeLabel: "SIMULATED",
    modeTone: "amber",
    summary: "Controlled synthetic scenes with configurable motion, delays, and policy comparisons."
  },
  {
    id: "replay",
    path: "/replay",
    label: "Replay Studio",
    modeLabel: "REPLAY · OFFLINE",
    modeTone: "teal",
    summary: "Deterministic frame-by-frame timeline replay of validated JSONL trace archives."
  },
  {
    id: "benchmarks",
    path: "/benchmarks",
    label: "Benchmarks",
    modeLabel: "ARTIFACTS · EMPTY",
    modeTone: "neutral",
    summary: "Measured experimental traces and manifests with explicit denominators and study partitions."
  },
  {
    id: "settings",
    path: "/settings",
    label: "Settings",
    modeLabel: "DIAGNOSTICS",
    modeTone: "neutral",
    summary: "Theme preferences, privacy guarantees, camera configuration, and schema diagnostics."
  },
  {
    id: "about",
    path: "/about",
    label: "About & Scope",
    modeLabel: "DOCUMENTATION",
    modeTone: "neutral",
    summary: "Research boundaries, hardware constraints, and conditional soundness assumptions."
  }
];

export function resolveRouteFromPath(pathname: string): AppRouteMeta {
  const normalized = pathname.replace(/\/+$/, "").toLowerCase();
  const found = APP_ROUTES.find((route) => route.path === normalized);
  return found ?? APP_ROUTES[0]!;
}
