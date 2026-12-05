import type {
  CandidateSet,
  CommitResult,
  HalfOpenRect,
  InputRequest,
  PolicyKind
} from "@verispan/schema";
import { asMonotonicMs } from "../geometry/time";
import { evaluateExactConsensusAtPixel } from "../presentation/exact";
import type { ImmutableFrameStore } from "../presentation/frameStore";
import { pickFromFrameStore } from "../presentation/picking";
import {
  evaluateContinuousTileCertificate,
  type ContinuousBoxSegment
} from "../witness/interval";
import { queryAdaptiveWitnessTree, type AdaptiveWitnessTree } from "../witness/tree";
import type { AtomicCommitOwner, CommitDecisionInput } from "./store";

export interface PolicyDispatchContext {
  readonly store: ImmutableFrameStore;
  readonly candidateSet: CandidateSet;
  readonly commitOwner: AtomicCommitOwner;
  readonly currentEpochs: {
    readonly sceneEpoch: number;
    readonly taskEpoch: number;
    readonly viewportEpoch: number;
    readonly poseEpoch: number;
  };
  readonly nowMs: number;
  readonly witnessTree?: AdaptiveWitnessTree;
  readonly intervalSegments?: readonly ContinuousBoxSegment[];
  readonly intervalTile?: HalfOpenRect;
  readonly intervalWindowMs?: { readonly startMs: number; readonly endMs: number };
  readonly fallbackEnabled?: boolean;
  readonly budgetMs?: number;
}

export interface PolicyRouteOutcome {
  readonly policyUsed: PolicyKind;
  readonly commitResult: CommitResult;
  readonly requiresFreshConfirmation: boolean;
}

/**
 * Routes an InputRequest through the requested selection policy without ever silently
 * downgrading to a less conservative policy when a model fails or is unavailable (C31, S12).
 */
export function dispatchPolicySelection(
  request: InputRequest,
  ctx: PolicyDispatchContext
): PolicyRouteOutcome {
  const nowCheck = asMonotonicMs(ctx.nowMs);
  const nowMono = nowCheck.ok ? nowCheck.value : undefined;

  let decision: CommitDecisionInput;

  const qx = Math.floor(request.coordinate.x);
  const qy = Math.floor(request.coordinate.y);

  switch (request.policy) {
    case "latest":
    case "historical": {
      const pick = pickFromFrameStore(ctx.store, {
        policy: request.policy,
        ...(request.frameId !== undefined ? { frameId: request.frameId } : {}),
        coordinate: { kind: "pixel", x: qx + 0.5, y: qy + 0.5 },
        expectedViewportEpoch: ctx.currentEpochs.viewportEpoch,
        ...(nowMono !== undefined ? { nowMs: nowMono } : {})
      });
      decision = {
        outcome: pick.outcome,
        reason: pick.reason,
        ...(pick.identity ? { candidateIdentity: pick.identity } : {})
      };
      break;
    }

    case "exact": {
      const exact = evaluateExactConsensusAtPixel(ctx.store, ctx.candidateSet, qx, qy, {
        ...(nowMono !== undefined ? { nowMs: nowMono } : {}),
        ...(request.requestedIdentity ? { expectedIdentity: request.requestedIdentity } : {})
      });
      decision = {
        outcome: exact.outcome,
        reason: exact.reason,
        ...(exact.identity ? { candidateIdentity: exact.identity } : {})
      };
      break;
    }

    case "witness": {
      if (!ctx.witnessTree) {
        // Never downgrade to exact/latest silently if witness tree is unavailable.
        decision = { outcome: "DEFER", reason: "UNKNOWN_PRESENTATION" };
      } else {
        const wit = queryAdaptiveWitnessTree(
          ctx.witnessTree,
          ctx.store,
          ctx.candidateSet,
          qx,
          qy,
          {
            ...(ctx.fallbackEnabled !== undefined ? { fallbackEnabled: ctx.fallbackEnabled } : {}),
            ...(ctx.budgetMs !== undefined ? { budgetMs: ctx.budgetMs } : {}),
            ...(nowMono !== undefined ? { nowMs: nowMono } : {})
          }
        );
        decision = {
          outcome: wit.outcome,
          reason: wit.reason,
          ...(wit.identity ? { candidateIdentity: wit.identity } : {})
        };
      }
      break;
    }

    case "interval": {
      if (
        !ctx.intervalSegments ||
        !ctx.intervalTile ||
        !ctx.intervalWindowMs ||
        !request.requestedIdentity
      ) {
        decision = { outcome: "DEFER", reason: "UNKNOWN_PRESENTATION" };
      } else {
        const cert = evaluateContinuousTileCertificate(
          ctx.intervalSegments,
          ctx.intervalTile,
          request.requestedIdentity.id,
          request.requestedIdentity.generation,
          ctx.intervalWindowMs.startMs,
          ctx.intervalWindowMs.endMs
        );
        decision = cert.certified && cert.targetId && cert.generation !== undefined
          ? {
              outcome: "ACCEPT",
              reason: "INTERVAL_CERTIFIED",
              candidateIdentity: { id: cert.targetId, generation: cert.generation }
            }
          : { outcome: "DEFER", reason: cert.reason };
      }
      break;
    }
  }

  const commitResult = ctx.commitOwner.submitRequest(request, {
    candidateSet: ctx.candidateSet,
    decision,
    currentEpochs: ctx.currentEpochs,
    nowMs: ctx.nowMs
  });

  return {
    policyUsed: request.policy,
    commitResult,
    requiresFreshConfirmation: commitResult.outcome === "DEFER"
  };
}

/**
 * Creates a fresh confirmation InputRequest explicitly linked to a deferred requestId (C31, S14).
 */
export function buildLinkedConfirmationRequest(
  deferredRequest: InputRequest,
  newRequestId: string,
  freshCandidateSignature: string,
  freshEpochs: {
    readonly sceneEpoch: number;
    readonly taskEpoch: number;
    readonly viewportEpoch: number;
    readonly poseEpoch: number;
  },
  nowMs: number
): InputRequest {
  return {
    ...deferredRequest,
    requestId: newRequestId,
    linkedRequestId: deferredRequest.requestId,
    candidateSignature: freshCandidateSignature,
    action: "confirm",
    sceneEpoch: freshEpochs.sceneEpoch,
    taskEpoch: freshEpochs.taskEpoch,
    viewportEpoch: freshEpochs.viewportEpoch,
    poseEpoch: freshEpochs.poseEpoch,
    monotonicEventMs: nowMs
  };
}
