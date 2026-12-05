import { describe, expect, it } from "vitest";
import { SCHEMA_VERSION } from "@verispan/schema";
import { getCoreBootstrapInfo } from "./index";

describe("C02/C03 @verispan/core workspace smoke", () => {
  it("resolves @verispan/schema without browser/UI dependencies", () => {
    expect(getCoreBootstrapInfo()).toEqual({ schemaVersion: SCHEMA_VERSION });
  });
});
