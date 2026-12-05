import {
  SCHEMA_VERSION,
  type CandidateSet,
  type FrameRecord,
  type ObjectIdentity,
  type PresentationCandidate,
  type SourceIdentityCategory,
  type TraceEvent
} from "@verispan/schema";
import type { ImmutableFrameSnapshot, ImmutableFrameStore, SnapshotIdentityEntry } from "./frameStore";

export interface SimulatorCandidateConfig {
  readonly candidateId: string;
  readonly sourceFrameId: string;
  readonly dx: number;
  readonly dy: number;
  readonly provenance?: "simulated" | "replay";
}

export interface SimulatorEngineView {
  readonly candidateSet: CandidateSet;
  readonly frameIdsReferenced: readonly string[];
}

export interface SimulatorRealizedTruth {
  readonly realizedCandidateId: string;
  readonly realizedSourceFrameId: string;
  readonly realizedDx: number;
  readonly realizedDy: number;
}

/**
 * Isolated simulation step record: exposes ONLY `engineView` to decision code,
 * keeping `realizedTruth` hidden for post-run oracle evaluation (S10, S15, C16).
 */
export interface IsolatedSimulationStep {
  readonly stepIndex: number;
  readonly monotonicMs: number;
  readonly engineView: SimulatorEngineView;
  readonly realizedTruth: SimulatorRealizedTruth;
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a CandidateSet from configured candidate shifts/repeats/skips without exposing
 * which candidate was realized by the isolated presentation sampler.
 */
export function buildCandidateStep(options: {
  readonly seed: number;
  readonly stepIndex: number;
  readonly frame: FrameRecord;
  readonly candidates: readonly SimulatorCandidateConfig[];
  readonly complete?: boolean;
}): IsolatedSimulationStep {
  const { seed, stepIndex, frame, candidates } = options;
  const complete = options.complete ?? true;
  if (candidates.length === 0) {
    throw new RangeError("At least one candidate is required");
  }

  const rng = createSeededRng((seed ^ (stepIndex * 0x9e3779b1)) >>> 0);
  const realizedIdx = Math.floor(rng() * candidates.length);
  const realized = candidates[realizedIdx]!;

  const presentationCandidates: PresentationCandidate[] = candidates.map((c) => ({
    candidateId: c.candidateId,
    sourceFrameIds: [c.sourceFrameId],
    transformModel: {
      kind: Number.isInteger(c.dx) && Number.isInteger(c.dy) ? "integer_shift" : "fractional_translation",
      dx: c.dx,
      dy: c.dy
    },
    filterSupport: { kind: "nearest", radiusPx: 0 },
    clippingRect: {
      x0: 0,
      y0: 0,
      x1: frame.viewport.width,
      y1: frame.viewport.height
    },
    viewport: { ...frame.viewport },
    timingWindowMs: {
      startMs: frame.monotonicSubmitMs,
      endMs: frame.monotonicSubmitMs + 16.67
    },
    layerOrder: ["panel", "objects"],
    complete,
    provenance: c.provenance ?? "simulated"
  }));

  const signature = `csig:${frame.frameId}:${frame.sceneEpoch}:${candidates
    .map((c) => `${c.candidateId}@${c.sourceFrameId}(${c.dx},${c.dy})`)
    .join("|")}:${complete ? "1" : "0"}`;

  const candidateSet: CandidateSet = {
    schemaVersion: SCHEMA_VERSION,
    signature,
    sceneEpoch: frame.sceneEpoch,
    taskEpoch: frame.taskEpoch,
    viewportEpoch: frame.viewportEpoch,
    poseEpoch: frame.poseEpoch,
    complete,
    uncertaintyModel: "controlled_discrete",
    candidates: presentationCandidates
  };

  return {
    stepIndex,
    monotonicMs: frame.monotonicSubmitMs,
    engineView: {
      candidateSet,
      frameIdsReferenced: [...new Set(candidates.map((c) => c.sourceFrameId))]
    },
    realizedTruth: {
      realizedCandidateId: realized.candidateId,
      realizedSourceFrameId: realized.sourceFrameId,
      realizedDx: realized.dx,
      realizedDy: realized.dy
    }
  };
}

export interface SampleLookupOutcome {
  readonly category: SourceIdentityCategory;
  readonly eligible: boolean;
  readonly identity?: ObjectIdentity;
}

export function sampleSnapshotAtIntegerShift(
  snapshot: ImmutableFrameSnapshot,
  queryX: number,
  queryY: number,
  dx: number,
  dy: number
): SampleLookupOutcome {
  // Forward display shift (dx, dy): display pixel (x, y) reads source (x - dx, y - dy).
  const sx = queryX - dx;
  const sy = queryY - dy;
  if (
    !Number.isInteger(sx) ||
    !Number.isInteger(sy) ||
    sx < 0 ||
    sx >= snapshot.frame.viewport.width ||
    sy < 0 ||
    sy >= snapshot.frame.viewport.height
  ) {
    return { category: "HOLE", eligible: false };
  }
  const slot = snapshot.identitySlots[sy * snapshot.frame.viewport.width + sx]!;
  if (slot === -1) return { category: "UNKNOWN", eligible: false };
  if (slot === 0) return { category: "BACKGROUND", eligible: false };
  const entry: SnapshotIdentityEntry | undefined = snapshot.entries[slot - 1];
  if (!entry) return { category: "UNKNOWN", eligible: false };
  if (entry.category !== "SELECTABLE" || !entry.eligible) {
    return { category: entry.category, eligible: false };
  }
  if (snapshot.taskPermissions[entry.id] === false) {
    return { category: entry.category, eligible: false };
  }
  return {
    category: entry.category,
    eligible: true,
    identity: { id: entry.id, generation: entry.generation }
  };
}

/**
 * Evaluates exact discrete candidate consensus over a CandidateSet (using ONLY engineView)
 * against immutable snapshots in FrameStore.
 */
export function evaluateDiscreteCandidateConsensus(
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  queryX: number,
  queryY: number
): {
  readonly outcome: "ACCEPT" | "DEFER";
  readonly identity?: ObjectIdentity;
  readonly reason: string;
} {
  if (!candidateSet.complete || candidateSet.candidates.length === 0) {
    return { outcome: "DEFER", reason: "UNKNOWN_PRESENTATION" };
  }

  let agreedIdentity: ObjectIdentity | null = null;

  for (const cand of candidateSet.candidates) {
    if (!cand.complete || cand.sourceFrameIds.length !== 1) {
      return { outcome: "DEFER", reason: "UNKNOWN_PRESENTATION" };
    }
    if (cand.transformModel.kind !== "integer_shift") {
      return { outcome: "DEFER", reason: "UNSUPPORTED_GEOMETRY" };
    }
    const snapRes = store.get(cand.sourceFrameIds[0]!);
    if (!snapRes.ok) {
      return { outcome: "DEFER", reason: snapRes.reason };
    }
    const sample = sampleSnapshotAtIntegerShift(
      snapRes.snapshot,
      queryX,
      queryY,
      cand.transformModel.dx,
      cand.transformModel.dy
    );
    if (!sample.eligible || !sample.identity) {
      return { outcome: "DEFER", reason: "CANDIDATE_CONFLICT" };
    }
    if (agreedIdentity === null) {
      agreedIdentity = sample.identity;
    } else if (
      agreedIdentity.id !== sample.identity.id ||
      agreedIdentity.generation !== sample.identity.generation
    ) {
      return { outcome: "DEFER", reason: "CANDIDATE_CONFLICT" };
    }
  }

  return agreedIdentity
    ? { outcome: "ACCEPT", identity: agreedIdentity, reason: "EXACT_AGREEMENT" }
    : { outcome: "DEFER", reason: "UNKNOWN_PRESENTATION" };
}

export interface Exhaustive1DReport {
  readonly totalCases: number;
  readonly nominalAccepts: number;
  readonly nominalWrongAccepts: number;
  readonly consensusAccepts: number;
  readonly consensusDefers: number;
  readonly consensusWrongAccepts: number;
}

/**
 * Exhaustive 1D discrete presentation suite (C16):
 * Strip width = 7 (x in 0..6), 6 target splits (A on [0, k), B on [k, 7)),
 * 7 candidate sets covering static/repeat/skip/integer-shift uncertainty x 3 realized samples = 21 pairs,
 * yielding 6 * 7 * 21 = 882 total cases.
 */
export function runExhaustive1DPresentationSuite(): Exhaustive1DReport {
  const width = 7;
  const splits = [1, 2, 3, 4, 5, 6] as const;

  // 21 (candidateShifts, nominalShift, realizedShift) configurations modeling static, repeats, skips, and jitter:
  const configs: Array<{ shifts: readonly number[]; nominalShift: number; realizedShift: number }> = [
    // Static (3)
    { shifts: [0], nominalShift: 0, realizedShift: 0 },
    { shifts: [-1], nominalShift: -1, realizedShift: -1 },
    { shifts: [1], nominalShift: 1, realizedShift: 1 },
    // Repeated/lagged pairs (3 * 2 = 6)
    { shifts: [-1, 0], nominalShift: 0, realizedShift: -1 },
    { shifts: [-1, 0], nominalShift: 0, realizedShift: 0 },
    { shifts: [0, 1], nominalShift: 0, realizedShift: 0 },
    { shifts: [0, 1], nominalShift: 0, realizedShift: 1 },
    { shifts: [-1, 1], nominalShift: -1, realizedShift: -1 },
    { shifts: [-1, 1], nominalShift: -1, realizedShift: 1 },
    // 3-candidate uncertainty windows with repeats & skips (4 * 3 = 12)
    { shifts: [-1, 0, 1], nominalShift: 0, realizedShift: -1 },
    { shifts: [-1, 0, 1], nominalShift: 0, realizedShift: 0 },
    { shifts: [-1, 0, 1], nominalShift: 0, realizedShift: 1 },
    { shifts: [0, 0, 1], nominalShift: 0, realizedShift: 0 },
    { shifts: [0, 0, 1], nominalShift: 0, realizedShift: 0 },
    { shifts: [0, 0, 1], nominalShift: 0, realizedShift: 1 },
    { shifts: [-1, 0, 0], nominalShift: 0, realizedShift: -1 },
    { shifts: [-1, 0, 0], nominalShift: 0, realizedShift: 0 },
    { shifts: [-1, 0, 0], nominalShift: 0, realizedShift: 0 },
    { shifts: [0, 1, 1], nominalShift: 1, realizedShift: 0 },
    { shifts: [0, 1, 1], nominalShift: 1, realizedShift: 1 },
    { shifts: [0, 1, 1], nominalShift: 1, realizedShift: 1 }
  ];

  const sample1D = (split: number, x: number, shift: number): "A" | "B" | "HOLE" => {
    const src = x - shift;
    if (src < 0 || src >= width) return "HOLE";
    return src < split ? "A" : "B";
  };

  let totalCases = 0;
  let nominalAccepts = 0;
  let nominalWrongAccepts = 0;
  let consensusAccepts = 0;
  let consensusDefers = 0;
  let consensusWrongAccepts = 0;

  for (const split of splits) {
    for (let x = 0; x < width; x += 1) {
      for (const cfg of configs) {
        totalCases += 1;
        const realized = sample1D(split, x, cfg.realizedShift);
        const nominal = sample1D(split, x, cfg.nominalShift);
        if (nominal === "A" || nominal === "B") {
          nominalAccepts += 1;
          if (nominal !== realized) {
            nominalWrongAccepts += 1;
          }
        }

        const samples = cfg.shifts.map((s) => sample1D(split, x, s));
        const allValid = samples.every((v) => v === "A" || v === "B");
        const allSame = allValid && samples.every((v) => v === samples[0]);

        if (allSame) {
          consensusAccepts += 1;
          if (samples[0] !== realized) {
            consensusWrongAccepts += 1;
          }
        } else {
          consensusDefers += 1;
        }
      }
    }
  }

  return {
    totalCases,
    nominalAccepts,
    nominalWrongAccepts,
    consensusAccepts,
    consensusDefers,
    consensusWrongAccepts
  };
}

/**
 * Exports a deterministic replay TraceEvent bundle without leaking realized truth into engine events.
 */
export function buildReplayTraceEvents(
  frame: FrameRecord,
  step: IsolatedSimulationStep
): TraceEvent[] {
  return [
    {
      schemaVersion: SCHEMA_VERSION,
      eventId: `ev-frame-${step.stepIndex}`,
      monotonicMs: step.monotonicMs,
      type: "frame_submit",
      payload: frame
    },
    {
      schemaVersion: SCHEMA_VERSION,
      eventId: `ev-cand-${step.stepIndex}`,
      monotonicMs: step.monotonicMs,
      type: "candidate_set",
      payload: step.engineView.candidateSet
    }
  ];
}
