import { describe, expect, it } from "vitest";
import { buildSampleReplayBundle, exportReplayJsonl, importReplayJsonl } from "./io";

describe("C34 Replay JSONL IO and validation", () => {
  it("round-trips validated manifest and JSONL events deterministically without raw images", () => {
    const sample = buildSampleReplayBundle();
    const exported = exportReplayJsonl(sample);
    const reimported = importReplayJsonl({
      manifestJson: exported.manifestJson,
      eventsJsonl: exported.eventsJsonl
    });

    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.rawImagesExcluded).toBe(true);
      expect(reimported.events).toHaveLength(sample.events.length);
      expect(reimported.events).toEqual(sample.events);
      expect(reimported.manifest?.sessionId).toBe(sample.manifest.sessionId);
      expect(reimported.manifest?.rawImageryIncluded).toBe(false);
    }
  });

  it("rejects malformed JSON, unknown event types, and oversized payloads cleanly", () => {
    const sample = buildSampleReplayBundle();
    const exported = exportReplayJsonl(sample);

    const malformed = importReplayJsonl({
      eventsJsonl: "{\"broken\": [1, 2"
    });
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.errorCode).toBe("MALFORMED_JSON");
      expect(malformed.lineNumber).toBe(1);
    }

    const unknownEvent = importReplayJsonl({
      eventsJsonl: JSON.stringify({
        schemaVersion: "1.0.0",
        eventId: "e-bad",
        seq: 0,
        monotonicMs: 0,
        type: "exec_script",
        payload: { code: "alert(1)" }
      })
    });
    expect(unknownEvent.ok).toBe(false);
    if (!unknownEvent.ok) {
      expect(unknownEvent.errorCode).toBe("SCHEMA_INVALID");
    }

    const oversized = importReplayJsonl({
      eventsJsonl: exported.eventsJsonl,
      manifestJson: exported.manifestJson,
      maxBytes: 64
    });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.errorCode).toBe("SIZE_LIMIT_EXCEEDED");
    }
  });
});
