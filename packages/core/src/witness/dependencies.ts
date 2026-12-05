import type {
  CandidateSet,
  HalfOpenRect,
  TimeWindowMs,
  WitnessRecord
} from "@verispan/schema";
import { computeInverseSourceFootprint } from "../geometry/footprint";
import type { AdaptiveWitnessTree, WitnessTreeNode } from "./tree";

export interface WitnessSignatureSnapshot {
  readonly sceneEpoch: number;
  readonly taskEpoch: number;
  readonly viewportEpoch: number;
  readonly poseEpoch: number;
  readonly candidateSignature: string;
  readonly validityWindowMs: TimeWindowMs;
  readonly frameChecksums: Readonly<Record<string, string>>;
  readonly filterSpecs: readonly string[];
  readonly transformSpecs: readonly string[];
}

export interface LeafDependencyEntry {
  readonly witness: WitnessRecord;
  readonly tile: HalfOpenRect;
  readonly dependencyKeys: readonly string[];
  readonly sourceRectsByFrame: Readonly<Record<string, readonly HalfOpenRect[]>>;
}

function rectsOverlap(a: HalfOpenRect, b: HalfOpenRect): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

export function extractSignatureSnapshot(
  candidateSet: CandidateSet,
  validityWindowMs: TimeWindowMs,
  frameChecksums: Readonly<Record<string, string>> = {}
): WitnessSignatureSnapshot {
  const filterSpecs = Array.from(
    new Set(
      candidateSet.candidates.map(
        (c) => `filter:${c.filterSupport.kind}:${c.filterSupport.radiusPx}`
      )
    )
  ).sort();
  const transformSpecs = Array.from(
    new Set(
      candidateSet.candidates.map(
        (c) => `transform:${c.transformModel.kind}:${c.transformModel.dx}:${c.transformModel.dy}`
      )
    )
  ).sort();

  return {
    sceneEpoch: candidateSet.sceneEpoch,
    taskEpoch: candidateSet.taskEpoch,
    viewportEpoch: candidateSet.viewportEpoch,
    poseEpoch: candidateSet.poseEpoch,
    candidateSignature: candidateSet.signature,
    validityWindowMs,
    frameChecksums: { ...frameChecksums },
    filterSpecs,
    transformSpecs
  };
}

export function diffWitnessSignatures(
  prev: WitnessSignatureSnapshot,
  next: WitnessSignatureSnapshot
): {
  readonly globalInvalidated: boolean;
  readonly changedKeys: readonly string[];
} {
  const changedKeys: string[] = [];
  let globalInvalidated = false;

  if (
    prev.sceneEpoch !== next.sceneEpoch ||
    prev.taskEpoch !== next.taskEpoch ||
    prev.viewportEpoch !== next.viewportEpoch ||
    prev.poseEpoch !== next.poseEpoch
  ) {
    changedKeys.push(
      `epochs:${prev.sceneEpoch}:${prev.taskEpoch}:${prev.viewportEpoch}:${prev.poseEpoch}`
    );
    if (
      prev.viewportEpoch !== next.viewportEpoch ||
      prev.poseEpoch !== next.poseEpoch ||
      prev.taskEpoch !== next.taskEpoch
    ) {
      globalInvalidated = true;
    }
  }

  if (prev.candidateSignature !== next.candidateSignature) {
    changedKeys.push(`cset:${prev.candidateSignature}`);
  }

  if (
    prev.validityWindowMs.startMs !== next.validityWindowMs.startMs ||
    prev.validityWindowMs.endMs !== next.validityWindowMs.endMs
  ) {
    changedKeys.push(`time:${prev.validityWindowMs.startMs}:${prev.validityWindowMs.endMs}`);
  }

  const allFrames = new Set([
    ...Object.keys(prev.frameChecksums),
    ...Object.keys(next.frameChecksums)
  ]);
  for (const frameId of allFrames) {
    if (prev.frameChecksums[frameId] !== next.frameChecksums[frameId]) {
      changedKeys.push(`frame:${frameId}@${prev.frameChecksums[frameId] ?? "missing"}`);
    }
  }

  if (prev.filterSpecs.join("|") !== next.filterSpecs.join("|")) {
    for (const f of prev.filterSpecs) changedKeys.push(f);
    globalInvalidated = true;
  }

  if (prev.transformSpecs.join("|") !== next.transformSpecs.join("|")) {
    for (const t of prev.transformSpecs) changedKeys.push(t);
    globalInvalidated = true;
  }

  return { globalInvalidated, changedKeys };
}

/**
 * Dependency graph mapping fine-grained keys (epochs, candidate signatures,
 * frame versions, source tiles/regions including empty regions, filters,
 * transforms, and identity generations) to leaf witness IDs (C39).
 */
export class WitnessDependencyGraph {
  private readonly keyToLeaves = new Map<string, Set<string>>();
  private readonly leavesById = new Map<string, LeafDependencyEntry>();

  public get leafCount(): number {
    return this.leavesById.size;
  }

  public getLeaf(witnessId: string): LeafDependencyEntry | undefined {
    return this.leavesById.get(witnessId);
  }

  public getAllLeaves(): readonly LeafDependencyEntry[] {
    return Array.from(this.leavesById.values());
  }

  public clear(): void {
    this.keyToLeaves.clear();
    this.leavesById.clear();
  }

  private addEdge(key: string, witnessId: string): void {
    let set = this.keyToLeaves.get(key);
    if (!set) {
      set = new Set<string>();
      this.keyToLeaves.set(key, set);
    }
    set.add(witnessId);
  }

  public indexTree(
    tree: AdaptiveWitnessTree,
    candidateSet: CandidateSet,
    frameChecksums: Readonly<Record<string, string>> = {}
  ): void {
    this.clear();

    const visit = (node: WitnessTreeNode) => {
      if (node.children.length > 0) {
        for (const child of node.children) visit(child);
        return;
      }

      const w = node.witness;
      const keys = new Set<string>(w.dependencyKeys);
      keys.add(
        `epochs:${candidateSet.sceneEpoch}:${candidateSet.taskEpoch}:${candidateSet.viewportEpoch}:${candidateSet.poseEpoch}`
      );
      keys.add(`cset:${w.candidateSignature}`);
      keys.add(`time:${w.validityWindowMs.startMs}:${w.validityWindowMs.endMs}`);
      keys.add(
        w.identity
          ? `obj:${w.identity.id}#${w.identity.generation}`
          : "obj:EMPTY"
      );

      const sourceRectsByFrame: Record<string, HalfOpenRect[]> = {};
      for (const cand of candidateSet.candidates) {
        keys.add(`transform:${cand.transformModel.kind}:${cand.transformModel.dx}:${cand.transformModel.dy}`);
        keys.add(`filter:${cand.filterSupport.kind}:${cand.filterSupport.radiusPx}`);

        const fp = computeInverseSourceFootprint(w.tile, cand);
        for (const frameId of cand.sourceFrameIds) {
          keys.add(`frame:${frameId}@${frameChecksums[frameId] ?? "unversioned"}`);
          if (fp.ok) {
            keys.add(
              `src:${frameId}:${fp.sourceRect.x0}:${fp.sourceRect.y0}:${fp.sourceRect.x1}:${fp.sourceRect.y1}`
            );
            const list = (sourceRectsByFrame[frameId] ??= []);
            list.push(fp.sourceRect);
          }
        }
      }

      const keyList = Array.from(keys);
      this.leavesById.set(w.witnessId, {
        witness: w,
        tile: w.tile,
        dependencyKeys: keyList,
        sourceRectsByFrame
      });

      for (const k of keyList) {
        this.addEdge(k, w.witnessId);
      }
    };

    visit(tree.root);
  }

  public queryAffectedByKeys(keys: Iterable<string>): ReadonlySet<string> {
    const out = new Set<string>();
    for (const k of keys) {
      const hit = this.keyToLeaves.get(k);
      if (hit) {
        for (const id of hit) out.add(id);
      }
    }
    return out;
  }

  public queryAffectedBySourceRect(frameId: string, changedRect: HalfOpenRect): ReadonlySet<string> {
    const out = new Set<string>();
    for (const entry of this.leavesById.values()) {
      const rects = entry.sourceRectsByFrame[frameId];
      if (!rects) continue;
      for (const sr of rects) {
        if (rectsOverlap(sr, changedRect)) {
          out.add(entry.witness.witnessId);
          break;
        }
      }
    }
    return out;
  }

  public queryAffectedByDisplayRect(dirtyDisplayRect: HalfOpenRect): ReadonlySet<string> {
    const out = new Set<string>();
    for (const entry of this.leavesById.values()) {
      if (rectsOverlap(entry.tile, dirtyDisplayRect)) {
        out.add(entry.witness.witnessId);
      }
    }
    return out;
  }
}
