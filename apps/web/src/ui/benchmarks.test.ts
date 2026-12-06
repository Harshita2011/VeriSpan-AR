import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseBenchmarkArtifactJson } from "./benchmarkHelpers";

describe("Benchmarks artifact validation", () => {
  it("loads verified heldout and repair manifests and rejects malformed or invalid JSON", () => {
    const heldoutPath = path.resolve(
      import.meta.dirname,
      "../../../../evidence/heldout/heldout_v1/manifest.json"
    );
    const heldoutRes = parseBenchmarkArtifactJson(readFileSync(heldoutPath, "utf8"));
    expect(heldoutRes.ok).toBe(true);
    if (heldoutRes.ok && heldoutRes.artifact.kind === "heldout") {
      expect(heldoutRes.artifact.manifest.summary.totalAttempts).toBe(5760);
      expect(heldoutRes.artifact.manifest.summary.logicalMetrics.exactWrongAcceptCount).toBe(0);
    }

    const repairPath = path.resolve(
      import.meta.dirname,
      "../../../../evidence/repair/manifest.json"
    );
    const repairRes = parseBenchmarkArtifactJson(readFileSync(repairPath, "utf8"));
    expect(repairRes.ok).toBe(true);
    if (repairRes.ok && repairRes.artifact.kind === "repair") {
      expect(repairRes.artifact.manifest.mismatches).toBe(0);
    }

    expect(parseBenchmarkArtifactJson("{broken").ok).toBe(false);
    expect(parseBenchmarkArtifactJson('{"foo": 1}').ok).toBe(false);
  });
});
