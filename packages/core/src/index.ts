import { SCHEMA_VERSION } from "@verispan/schema";

export * from "./geometry";

/**
 * @verispan/core — pure computational engine entry point.
 * Must remain free of React, Three.js, DOM, and camera dependencies.
 */
export function getCoreBootstrapInfo(): { schemaVersion: string } {
  return { schemaVersion: SCHEMA_VERSION };
}
