import {
  SCHEMA_VERSION,
  validateCommitResult,
  validateInputRequest,
  type CandidateSet,
  type CommitOutcome,
  type CommitResult,
  type InputRequest,
  type ObjectIdentity,
  type ReasonCode
} from "@verispan/schema";

export interface AuthoritativeSceneObject {
  readonly id: string;
  readonly generation: number;
  readonly eligible: boolean;
  readonly permitted: boolean;
  readonly label?: string;
}

export interface CommitDecisionInput {
  readonly outcome: CommitOutcome;
  readonly reason: ReasonCode;
  readonly candidateIdentity?: ObjectIdentity;
  readonly decisionMs?: number | null;
}

export interface AppliedStateMutation {
  readonly mutationSeq: number;
  readonly requestId: string;
  readonly linkedRequestId?: string;
  readonly targetId: string;
  readonly generation: number;
  readonly action: InputRequest["action"];
  readonly appliedAtMs: number;
}

export interface CommitEvaluationContext {
  readonly candidateSet: CandidateSet;
  readonly decision: CommitDecisionInput;
  readonly currentEpochs: {
    readonly sceneEpoch: number;
    readonly taskEpoch: number;
    readonly viewportEpoch: number;
    readonly poseEpoch: number;
  };
  readonly nowMs: number;
  readonly signatureExpiresAtMs?: number;
}

/**
 * Synchronous single-owner state machine authorizing and applying local virtual-object
 * mutations (C27, S14). Maintains a bounded idempotence ledger per session.
 */
export class AtomicCommitOwner {
  private readonly objects = new Map<string, AuthoritativeSceneObject>();
  private readonly ledger = new Map<string, CommitResult>();
  private readonly ledgerOrder: string[] = [];
  private readonly mutations: AppliedStateMutation[] = [];
  private readonly maxLedgerSize: number;
  private mutationCounter = 0;

  public constructor(maxLedgerSize = 512) {
    if (!Number.isInteger(maxLedgerSize) || maxLedgerSize <= 0) {
      throw new RangeError(`maxLedgerSize must be a positive integer, got ${maxLedgerSize}`);
    }
    this.maxLedgerSize = maxLedgerSize;
  }

  public upsertObject(obj: AuthoritativeSceneObject): void {
    this.objects.set(obj.id, { ...obj });
  }

  public removeObject(id: string): void {
    this.objects.delete(id);
  }

  public setPermission(id: string, permitted: boolean): void {
    const existing = this.objects.get(id);
    if (existing) {
      this.objects.set(id, { ...existing, permitted });
    }
  }

  public getObject(id: string): AuthoritativeSceneObject | undefined {
    return this.objects.get(id);
  }

  public getMutations(): readonly AppliedStateMutation[] {
    return this.mutations;
  }

  public getRecordedResult(requestId: string): CommitResult | undefined {
    return this.ledger.get(requestId);
  }

  /**
   * Explicit safe session reset clearing objects and dedup ledger cleanly.
   */
  public resetSession(): void {
    this.objects.clear();
    this.ledger.clear();
    this.ledgerOrder.length = 0;
    this.mutations.length = 0;
    this.mutationCounter = 0;
  }

  private recordTerminal(result: CommitResult): CommitResult {
    const check = validateCommitResult(result);
    if (!check.ok) {
      throw new Error(`Invalid CommitResult produced: ${check.issues.map((i) => i.message).join("; ")}`);
    }
    this.ledger.set(result.requestId, result);
    this.ledgerOrder.push(result.requestId);
    while (this.ledgerOrder.length > this.maxLedgerSize) {
      const oldest = this.ledgerOrder.shift();
      if (oldest !== undefined) {
        this.ledger.delete(oldest);
      }
    }
    return result;
  }

  public submitRequest(
    request: InputRequest,
    context: CommitEvaluationContext
  ): CommitResult {
    const reqValid = validateInputRequest(request);
    if (!reqValid.ok) {
      return {
        schemaVersion: SCHEMA_VERSION,
        requestId: typeof request?.requestId === "string" && request.requestId ? request.requestId : "invalid-request",
        outcome: "REJECT",
        reason: "INVALID_COORDINATE",
        effectCount: 0,
        idempotentReplay: false,
        originalOutcome: "REJECT",
        candidateSignature: typeof request?.candidateSignature === "string" && request.candidateSignature ? request.candidateSignature : "missing",
        decisionMs: context.decision.decisionMs ?? null,
        recordedAtMs: Number.isFinite(context.nowMs) && context.nowMs >= 0 ? context.nowMs : 0
      };
    }

    // 1. Terminal idempotence check: duplicate requestId returns recorded outcome with 0 effects.
    const existing = this.ledger.get(request.requestId);
    if (existing) {
      return {
        ...existing,
        effectCount: 0,
        idempotentReplay: true,
        originalOutcome: existing.originalOutcome
      };
    }

    const buildNonAccept = (outcome: "DEFER" | "REJECT", reason: CommitResult["reason"]): CommitResult =>
      this.recordTerminal({
        schemaVersion: SCHEMA_VERSION,
        requestId: request.requestId,
        outcome,
        reason,
        effectCount: 0,
        idempotentReplay: false,
        originalOutcome: outcome,
        candidateSignature: request.candidateSignature,
        decisionMs: context.decision.decisionMs ?? null,
        recordedAtMs: context.nowMs
      });

    // 2. Signature binding & expiry checks
    if (!context.candidateSet.complete || request.candidateSignature !== context.candidateSet.signature) {
      return buildNonAccept("DEFER", "UNKNOWN_PRESENTATION");
    }
    if (
      context.signatureExpiresAtMs !== undefined &&
      context.nowMs > context.signatureExpiresAtMs
    ) {
      return buildNonAccept("DEFER", "EXPIRED");
    }

    // 3. Epoch consistency checks
    const ep = context.currentEpochs;
    if (
      request.sceneEpoch !== ep.sceneEpoch ||
      request.taskEpoch !== ep.taskEpoch ||
      request.viewportEpoch !== ep.viewportEpoch ||
      request.poseEpoch !== ep.poseEpoch
    ) {
      return buildNonAccept("DEFER", "STALE_EPOCH");
    }

    // 4. Fresh confirmation link check (when confirming a prior deferred attempt)
    if (request.linkedRequestId !== undefined) {
      const prior = this.ledger.get(request.linkedRequestId);
      if (!prior) {
        return buildNonAccept("REJECT", "UNKNOWN_PRESENTATION");
      }
      if (prior.outcome !== "DEFER") {
        return buildNonAccept("REJECT", "DUPLICATE");
      }
    }

    // 5. Candidate/witness decision propagation
    if (context.decision.outcome !== "ACCEPT") {
      return buildNonAccept(context.decision.outcome, context.decision.reason);
    }

    const candId = context.decision.candidateIdentity;
    if (!candId) {
      return buildNonAccept("DEFER", "UNKNOWN_PRESENTATION");
    }

    // 6. Authoritative object existence, generation, and permission checks
    if (
      request.requestedIdentity !== undefined &&
      (request.requestedIdentity.id !== candId.id ||
        request.requestedIdentity.generation !== candId.generation)
    ) {
      return buildNonAccept("REJECT", "GENERATION_MISMATCH");
    }

    const liveObj = this.objects.get(candId.id);
    if (!liveObj || liveObj.generation !== candId.generation) {
      return buildNonAccept("REJECT", "GENERATION_MISMATCH");
    }
    if (!liveObj.eligible || !liveObj.permitted) {
      return buildNonAccept("REJECT", "PERMISSION_DENIED");
    }

    // 7. Apply exactly one synchronous local virtual-state mutation
    this.mutationCounter += 1;
    this.mutations.push({
      mutationSeq: this.mutationCounter,
      requestId: request.requestId,
      ...(request.linkedRequestId !== undefined ? { linkedRequestId: request.linkedRequestId } : {}),
      targetId: liveObj.id,
      generation: liveObj.generation,
      action: request.action,
      appliedAtMs: context.nowMs
    });

    return this.recordTerminal({
      schemaVersion: SCHEMA_VERSION,
      requestId: request.requestId,
      outcome: "ACCEPT",
      reason: context.decision.reason,
      effectCount: 1,
      idempotentReplay: false,
      originalOutcome: "ACCEPT",
      appliedIdentity: { id: liveObj.id, generation: liveObj.generation },
      candidateSignature: request.candidateSignature,
      decisionMs: context.decision.decisionMs ?? null,
      recordedAtMs: context.nowMs
    });
  }
}
