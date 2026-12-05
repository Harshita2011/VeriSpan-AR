import { SCHEMA_VERSION } from "@verispan/schema";

/**
 * @verispan/core — pure computational engine entry point (C02/C03 workspace boundary).
 * Must remain free of React, Three.js, DOM, and camera dependencies.
 */
export function getCoreBootstrapInfo(): { schemaVersion: string } {
  return { schemaVersion: SCHEMA_VERSION };
}
