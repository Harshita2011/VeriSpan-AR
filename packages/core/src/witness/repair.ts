import type {
  CandidateSet,
  HalfOpenRect,
  ViewportSpec,
  WitnessRecord,
  WitnessStatus
} from "@verispan/schema";
import type { ImmutableFrameStore } from "../presentation/frameStore";
import { computeDirtyDisplayBounds, type SourcePatchRegion } from "./dirty";
import {
  buildAdaptiveSubtreeNode,
  buildAdaptiveWitnessTree,
  type AdaptiveTreeBuildOptions,
  type AdaptiveWitnessTree,
  type WitnessTreeNode
} from "./tree";

export interface IncrementalRepairOptions extends AdaptiveTreeBuildOptions {
  /** Disables incremental cache reuse and performs a clean rebuild (C41 cache-free mode). */
  readonly cacheFreeMode?: boolean;
}

export interface IncrementalRepairResult {
  readonly tree: AdaptiveWitnessTree;
  readonly mode: "INCREMENTAL" | "FULL_REBUILD" | "CACHE_FREE";
  readonly reason: string;
  readonly dirtyFraction: number;
  readonly reusedLeaves: number;
  readonly recomputedNodes: number;
  readonly repairMs: number;
}

function rectsOverlap(a: HalfOpenRect, b: HalfOpenRect): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

function cloneSubtreeWithUpdatedSignature(
  node: WitnessTreeNode,
  nextCandidateSet: CandidateSet
): WitnessTreeNode {
  const w: WitnessRecord = {
    ...node.witness,
    candidateSignature: nextCandidateSet.signature,
    evidenceSignature: node.witness.evidenceSignature.replace(
      node.witness.candidateSignature,
      nextCandidateSet.signature
    )
  };
  if (node.children.length === 0) {
    return { witness: w, depth: node.depth, children: [] };
  }
  return {
    witness: w,
    depth: node.depth,
    children: node.children.map((c) => cloneSubtreeWithUpdatedSignature(c, nextCandidateSet))
  };
}

function aggregateParentWitness(
  prevWitness: WitnessRecord,
  children: readonly WitnessTreeNode[],
  nextCandidateSet: CandidateSet
): WitnessRecord {
  if (children.length === 0) return prevWitness;

  let allCertifiedSame = true;
  let hasUnknown = false;
  const firstId = children[0]!.witness.identity;

  for (const child of children) {
    const cw = child.witness;
    if (cw.status === "UNKNOWN" || cw.status === "INVALIDATED") {
      hasUnknown = true;
      allCertifiedSame = false;
    } else if (
      cw.status !== "CERTIFIED" ||
      !firstId ||
      !cw.identity ||
      cw.identity.id !== firstId.id ||
      cw.identity.generation !== firstId.generation
    ) {
      allCertifiedSame = false;
    }
  }

  const status: WitnessStatus = hasUnknown
    ? "UNKNOWN"
    : allCertifiedSame && firstId
      ? "CERTIFIED"
      : "AMBIGUOUS";

  return {
    schemaVersion: prevWitness.schemaVersion,
    witnessId: prevWitness.witnessId,
    tile: prevWitness.tile,
    status,
    ...(status === "CERTIFIED" && firstId ? { identity: firstId } : {}),
    candidateSignature: nextCandidateSet.signature,
    evidenceSignature: prevWitness.evidenceSignature,
    validityWindowMs: prevWitness.validityWindowMs,
    dependencyKeys: prevWitness.dependencyKeys,
    numericalPolicy: prevWitness.numericalPolicy,
    ...(status === "CERTIFIED"
      ? {}
      : { reason: status === "UNKNOWN" ? "UNKNOWN_PRESENTATION" : "CANDIDATE_CONFLICT" })
  };
}

function collectTreeStats(node: WitnessTreeNode): {
  nodeCount: number;
  leafCount: number;
  certifiedLeafCount: number;
  maxDepthReached: number;
} {
  if (node.children.length === 0) {
    return {
      nodeCount: 1,
      leafCount: 1,
      certifiedLeafCount: node.witness.status === "CERTIFIED" ? 1 : 0,
      maxDepthReached: node.depth
    };
  }
  let nodeCount = 1;
  let leafCount = 0;
  let certifiedLeafCount = 0;
  let maxDepthReached = node.depth;
  for (const c of node.children) {
    const st = collectTreeStats(c);
    nodeCount += st.nodeCount;
    leafCount += st.leafCount;
    certifiedLeafCount += st.certifiedLeafCount;
    if (st.maxDepthReached > maxDepthReached) maxDepthReached = st.maxDepthReached;
  }
  return { nodeCount, leafCount, certifiedLeafCount, maxDepthReached };
}

/**
 * Incrementally repairs an immutable AdaptiveWitnessTree across bounded source patches (C41).
 * Constructs a completely new coherent tree before publication (never mutating prevTree),
 * falling back to full rebuild on global invalidations, cacheFreeMode, or invalid state.
 */
export function repairAdaptiveWitnessTree(params: {
  readonly prevTree: AdaptiveWitnessTree | null;
  readonly store: ImmutableFrameStore;
  readonly viewport: ViewportSpec;
  readonly prevCandidateSet?: CandidateSet;
  readonly nextCandidateSet: CandidateSet;
  readonly patches: readonly SourcePatchRegion[];
  readonly options?: IncrementalRepairOptions;
}): IncrementalRepairResult {
  const t0 = performance.now();
  const { prevTree, store, viewport, prevCandidateSet, nextCandidateSet, patches, options } = params;

  if (options?.cacheFreeMode) {
    const rebuilt = buildAdaptiveWitnessTree(store, nextCandidateSet, viewport, options);
    return {
      tree: rebuilt,
      mode: "CACHE_FREE",
      reason: "cacheFreeMode enabled",
      dirtyFraction: 1,
      reusedLeaves: 0,
      recomputedNodes: rebuilt.nodeCount,
      repairMs: Math.max(0, performance.now() - t0)
    };
  }

  if (
    !prevTree ||
    prevTree.viewport.width !== viewport.width ||
    prevTree.viewport.height !== viewport.height
  ) {
    const rebuilt = buildAdaptiveWitnessTree(store, nextCandidateSet, viewport, options);
    return {
      tree: rebuilt,
      mode: "FULL_REBUILD",
      reason: prevTree ? "viewport changed" : "no prior witness tree",
      dirtyFraction: 1,
      reusedLeaves: 0,
      recomputedNodes: rebuilt.nodeCount,
      repairMs: Math.max(0, performance.now() - t0)
    };
  }

  const dirty = computeDirtyDisplayBounds({
    viewport,
    patches,
    ...(prevCandidateSet ? { prevCandidateSet } : {}),
    nextCandidateSet
  });

  if (dirty.globalRebuildRequired || dirty.dirtyFraction >= 0.85) {
    const rebuilt = buildAdaptiveWitnessTree(store, nextCandidateSet, viewport, options);
    return {
      tree: rebuilt,
      mode: "FULL_REBUILD",
      reason: dirty.globalRebuildRequired ? dirty.reason : "dirty fraction exceeded full rebuild cutoff",
      dirtyFraction: dirty.dirtyFraction,
      reusedLeaves: 0,
      recomputedNodes: rebuilt.nodeCount,
      repairMs: Math.max(0, performance.now() - t0)
    };
  }

  let reusedLeaves = 0;
  let recomputedNodes = 0;
  const maxNodes = options?.maxNodes ?? 2048;

  const overlapsDirty = (tile: HalfOpenRect): boolean =>
    dirty.dirtyDisplayRects.some((dr) => rectsOverlap(tile, dr));

  const repairNode = (node: WitnessTreeNode): WitnessTreeNode => {
    if (!overlapsDirty(node.witness.tile)) {
      const cloned = cloneSubtreeWithUpdatedSignature(node, nextCandidateSet);
      reusedLeaves += collectTreeStats(cloned).leafCount;
      return cloned;
    }

    if (node.children.length === 0) {
      const rebuiltSub = buildAdaptiveSubtreeNode(
        store,
        nextCandidateSet,
        node.witness.tile,
        node.depth,
        options,
        maxNodes
      );
      recomputedNodes += rebuiltSub.nodeCount;
      return rebuiltSub.node;
    }

    const updatedChildren = node.children.map((c) => repairNode(c));
    recomputedNodes += 1;
    return {
      witness: aggregateParentWitness(node.witness, updatedChildren, nextCandidateSet),
      depth: node.depth,
      children: updatedChildren
    };
  };

  const nextRoot = repairNode(prevTree.root);
  const stats = collectTreeStats(nextRoot);
  const repairMs = Math.max(0, performance.now() - t0);

  return {
    tree: {
      viewport,
      candidateSignature: nextCandidateSet.signature,
      root: nextRoot,
      nodeCount: stats.nodeCount,
      leafCount: stats.leafCount,
      certifiedLeafCount: stats.certifiedLeafCount,
      maxDepthReached: stats.maxDepthReached,
      buildMs: repairMs
    },
    mode: "INCREMENTAL",
    reason: dirty.reason,
    dirtyFraction: dirty.dirtyFraction,
    reusedLeaves,
    recomputedNodes,
    repairMs
  };
}
