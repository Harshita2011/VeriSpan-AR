import heldoutManifestRaw from "../../../../evidence/heldout/heldout_v1/manifest.json";
import n07SummaryRaw from "../../../../evidence/notebooks/n07_summary.json";
import repairManifestRaw from "../../../../evidence/repair/manifest.json";

export interface HeldoutArtifactBundle {
  readonly kind: "heldout";
  readonly manifest: {
    readonly mode: string;
    readonly studyPartition: string;
    readonly configSha256: string;
    readonly summary: {
      readonly totalAttempts: number;
      readonly logicalMetrics: {
        readonly latestAcceptCount: number;
        readonly latestWrongAcceptCount: number;
        readonly latestWrongRate: number;
        readonly exactAcceptCount: number;
        readonly exactWrongAcceptCount: number;
        readonly exactWrongRate: number;
        readonly batchScalarMismatches: number;
      };
      readonly pythonTimingMetricsMs: {
        readonly medianExactEvalMs: number;
        readonly p95ExactEvalMs: number;
        readonly medianBatchNumpyMs: number;
      };
    };
  };
  readonly stats: {
    readonly meanDeltaWrongReduction: number;
    readonly bootstrap95CI: readonly [number, number];
    readonly wilcoxonOneSidedP: number;
    readonly overallAcceptRetention: number;
    readonly strata: Readonly<
      Record<
        string,
        {
          readonly attempts: number;
          readonly latestWrong: number;
          readonly exactWrong: number;
          readonly exactAccepts: number;
          readonly fisherP: number;
          readonly significantAtBonferroni0_01: boolean;
        }
      >
    >;
  };
}

export interface RepairSweepArtifactBundle {
  readonly kind: "repair";
  readonly manifest: {
    readonly gate: string;
    readonly status: string;
    readonly mismatches: number;
    readonly measuredSweep128x96: readonly {
      readonly stratum: string;
      readonly mode: string;
      readonly dirtyFraction: number;
      readonly reusedLeaves: number;
      readonly recomputedNodes: number;
      readonly fullRebuildNodes: number;
      readonly repairMs: number;
      readonly rebuildMs: number;
      readonly exact40Ms: number;
      readonly vec40Ms: number;
      readonly lazy40Ms: number;
      readonly mismatches: number;
    }[];
  };
}

export type LoadedBenchmarkArtifact = HeldoutArtifactBundle | RepairSweepArtifactBundle;

export function getBuiltinHeldoutBundle(): HeldoutArtifactBundle {
  return {
    kind: "heldout",
    manifest: heldoutManifestRaw as unknown as HeldoutArtifactBundle["manifest"],
    stats: n07SummaryRaw as unknown as HeldoutArtifactBundle["stats"]
  };
}

export function getBuiltinRepairBundle(): RepairSweepArtifactBundle {
  return {
    kind: "repair",
    manifest: repairManifestRaw as unknown as RepairSweepArtifactBundle["manifest"]
  };
}

export function parseBenchmarkArtifactJson(
  text: string
): { readonly ok: true; readonly artifact: LoadedBenchmarkArtifact } | { readonly ok: false; readonly message: string } {
  if (!text || text.trim().length === 0) {
    return { ok: false, message: "Empty artifact JSON file." };
  }
  if (new TextEncoder().encode(text).length > 2 * 1024 * 1024) {
    return { ok: false, message: "Artifact exceeds 2 MiB safety limit." };
  }
  let raw: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { ok: false, message: "Expected a JSON object manifest." };
    }
    raw = parsed as Record<string, unknown>;
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Malformed JSON." };
  }

  if (Array.isArray(raw["measuredSweep128x96"])) {
    return {
      ok: true,
      artifact: {
        kind: "repair",
        manifest: raw as unknown as RepairSweepArtifactBundle["manifest"]
      }
    };
  }
  if (typeof raw["summary"] === "object" && raw["summary"] !== null && typeof raw["configSha256"] === "string") {
    return {
      ok: true,
      artifact: {
        kind: "heldout",
        manifest: raw as unknown as HeldoutArtifactBundle["manifest"],
        stats: n07SummaryRaw as unknown as HeldoutArtifactBundle["stats"]
      }
    };
  }
  return {
    ok: false,
    message: "Unrecognized artifact structure. Expected a C54 heldout manifest.json or C45 repair manifest.json."
  };
}
