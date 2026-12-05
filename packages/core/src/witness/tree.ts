import type {
  CandidateSet,
  CommitOutcome,
  HalfOpenRect,
  ObjectIdentity,
  ReasonCode,
  ViewportSpec,
  WitnessRecord
} from "@verispan/schema";
import { rectContainsPixelCenter } from "../geometry/coordinates";
import type { MonotonicMs } from "../geometry/time";
import { evaluateExactConsensusAtPixel } from "../presentation/exact";
import type { ImmutableFrameStore } from "../presentation/frameStore";
import { evaluateTileWitness } from "./tile";

export interface WitnessTreeNode {
  readonly witness: WitnessRecord;
  readonly depth: number;
  readonly children: readonly WitnessTreeNode[];
}

export interface AdaptiveWitnessTree {
  readonly viewport: ViewportSpec;
  readonly candidateSignature: string;
  readonly root: WitnessTreeNode;
  readonly nodeCount: number;
  readonly leafCount: number;
  readonly certifiedLeafCount: number;
  readonly maxDepthReached: number;
  readonly buildMs: number;
}

export interface AdaptiveTreeBuildOptions {
  readonly maxDepth?: number;
  readonly minTileSize?: number;
  readonly maxNodes?: number;
  readonly nowMs?: MonotonicMs;
}

export interface AdaptiveTreeQueryOptions {
  readonly fallbackEnabled?: boolean;
  readonly budgetMs?: number;
  readonly nowMs?: MonotonicMs;
}

export interface AdaptiveTreeQueryResult {
  readonly outcome: Exclude<CommitOutcome, "REJECT"> | "REJECT";
  readonly reason: ReasonCode;
  readonly identity?: ObjectIdentity;
  readonly source: "WITNESS_LEAF" | "EXACT_FALLBACK" | "DEFERRED";
  readonly leafDepth: number;
}

export function splitTileQuadrants(tile: HalfOpenRect): HalfOpenRect[] {
  const w = tile.x1 - tile.x0;
  const h = tile.y1 - tile.y0;
  const mx = w > 1 ? tile.x0 + Math.floor(w / 2) : tile.x1;
  const my = h > 1 ? tile.y0 + Math.floor(h / 2) : tile.y1;

  const xs: Array<readonly [number, number]> =
    mx > tile.x0 && mx < tile.x1 ? [[tile.x0, mx], [mx, tile.x1]] : [[tile.x0, tile.x1]];
  const ys: Array<readonly [number, number]> =
    my > tile.y0 && my < tile.y1 ? [[tile.y0, my], [my, tile.y1]] : [[tile.y0, tile.y1]];

  const quads: HalfOpenRect[] = [];
  for (const [y0, y1] of ys) {
    for (const [x0, x1] of xs) {
      if (x1 > x0 && y1 > y0) {
        quads.push({ x0, y0, x1, y1 });
      }
    }
  }
  return quads;
}

export interface SubtreeStats {
  readonly node: WitnessTreeNode;
  readonly nodeCount: number;
  readonly leafCount: number;
  readonly certifiedLeafCount: number;
  readonly maxDepthReached: number;
}

export function buildAdaptiveSubtreeNode(
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  tile: HalfOpenRect,
  depth: number,
  options?: AdaptiveTreeBuildOptions,
  budgetRemaining = 2048
): SubtreeStats {
  const maxDepth = options?.maxDepth ?? 6;
  const minTileSize = options?.minTileSize ?? 2;

  let nodeCount = 0;
  let leafCount = 0;
  let certifiedLeafCount = 0;
  let maxDepthReached = depth;

  const buildNode = (t: HalfOpenRect, d: number): WitnessTreeNode => {
    nodeCount += 1;
    if (d > maxDepthReached) maxDepthReached = d;

    const witness = evaluateTileWitness(store, candidateSet, t, {
      ...(options?.nowMs !== undefined ? { nowMs: options.nowMs } : {})
    });

    const w = t.x1 - t.x0;
    const h = t.y1 - t.y0;
    const canSplit =
      witness.status === "AMBIGUOUS" &&
      d < maxDepth &&
      (w > minTileSize || h > minTileSize) &&
      w * h > 1 &&
      nodeCount + 4 <= budgetRemaining;

    if (!canSplit) {
      leafCount += 1;
      if (witness.status === "CERTIFIED") certifiedLeafCount += 1;
      return { witness, depth: d, children: [] };
    }

    const quads = splitTileQuadrants(t);
    const children = quads.map((q) => buildNode(q, d + 1));
    return { witness, depth: d, children };
  };

  const node = buildNode(tile, depth);
  return { node, nodeCount, leafCount, certifiedLeafCount, maxDepthReached };
}

/**
 * Builds an adaptive quadtree witness hierarchy over [0, width) x [0, height) (C25, S11).
 * Parent ambiguity never forces children to be marked ambiguous; unresolved nodes
 * subdivide until minTileSize, maxDepth, or maxNodes budget is reached.
 */
export function buildAdaptiveWitnessTree(
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  viewport: ViewportSpec,
  options?: AdaptiveTreeBuildOptions
): AdaptiveWitnessTree {
  const t0 = performance.now();
  const maxNodes = options?.maxNodes ?? 2048;
  const rootTile: HalfOpenRect = { x0: 0, y0: 0, x1: viewport.width, y1: viewport.height };
  const built = buildAdaptiveSubtreeNode(store, candidateSet, rootTile, 0, options, maxNodes);

  return {
    viewport,
    candidateSignature: candidateSet.signature,
    root: built.node,
    nodeCount: built.nodeCount,
    leafCount: built.leafCount,
    certifiedLeafCount: built.certifiedLeafCount,
    maxDepthReached: built.maxDepthReached,
    buildMs: Math.max(0, performance.now() - t0)
  };
}

function findLeafForPixel(node: WitnessTreeNode, col: number, row: number): WitnessTreeNode | null {
  if (!rectContainsPixelCenter(node.witness.tile, col, row)) {
    return null;
  }
  if (node.children.length === 0) {
    return node;
  }
  for (const child of node.children) {
    if (rectContainsPixelCenter(child.witness.tile, col, row)) {
      return findLeafForPixel(child, col, row);
    }
  }
  return node;
}

/**
 * Queries the adaptive witness tree at integer pixel (x, y).
 * Rejects stale candidate signatures, uses CERTIFIED leaves directly, and invokes
 * exact point fallback for AMBIGUOUS leaves when enabled and within budget.
 */
export function queryAdaptiveWitnessTree(
  tree: AdaptiveWitnessTree,
  store: ImmutableFrameStore,
  candidateSet: CandidateSet,
  x: number,
  y: number,
  options?: AdaptiveTreeQueryOptions
): AdaptiveTreeQueryResult {
  if (candidateSet.signature !== tree.candidateSignature) {
    return {
      outcome: "DEFER",
      reason: "STALE_EPOCH",
      source: "DEFERRED",
      leafDepth: 0
    };
  }
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    x >= tree.viewport.width ||
    y < 0 ||
    y >= tree.viewport.height
  ) {
    return {
      outcome: "REJECT",
      reason: "INVALID_COORDINATE",
      source: "DEFERRED",
      leafDepth: 0
    };
  }

  const leaf = findLeafForPixel(tree.root, x, y);
  if (!leaf) {
    return {
      outcome: "DEFER",
      reason: "UNKNOWN_PRESENTATION",
      source: "DEFERRED",
      leafDepth: 0
    };
  }

  const w = leaf.witness;
  if (options?.nowMs !== undefined && options.nowMs > w.validityWindowMs.endMs) {
    return {
      outcome: "DEFER",
      reason: "EXPIRED",
      source: "DEFERRED",
      leafDepth: leaf.depth
    };
  }

  if (w.status === "CERTIFIED" && w.identity) {
    return {
      outcome: "ACCEPT",
      reason: "WITNESS_CERTIFIED",
      identity: { id: w.identity.id, generation: w.identity.generation },
      source: "WITNESS_LEAF",
      leafDepth: leaf.depth
    };
  }

  if (w.status === "UNKNOWN" || w.status === "INVALIDATED") {
    return {
      outcome: "DEFER",
      reason: w.reason ?? "UNKNOWN_PRESENTATION",
      source: "DEFERRED",
      leafDepth: leaf.depth
    };
  }

  // AMBIGUOUS leaf: fallback to exact consensus if permitted and within time budget.
  const fallbackEnabled = options?.fallbackEnabled ?? true;
  if (!fallbackEnabled) {
    return {
      outcome: "DEFER",
      reason: w.reason ?? "CANDIDATE_CONFLICT",
      source: "DEFERRED",
      leafDepth: leaf.depth
    };
  }

  if (options?.budgetMs !== undefined && options.budgetMs <= 0) {
    return {
      outcome: "DEFER",
      reason: "DEADLINE",
      source: "DEFERRED",
      leafDepth: leaf.depth
    };
  }

  const exact = evaluateExactConsensusAtPixel(store, candidateSet, x, y, {
    ...(options?.nowMs !== undefined ? { nowMs: options.nowMs } : {})
  });
  return {
    outcome: exact.outcome,
    reason: exact.reason,
    ...(exact.identity ? { identity: exact.identity } : {}),
    source: "EXACT_FALLBACK",
    leafDepth: leaf.depth
  };
}
