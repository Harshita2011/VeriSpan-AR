import { SCHEMA_VERSION } from "@verispan/schema";

export * from "./baselines";
export * from "./cacheBudget";
export * from "./commit";
export * from "./geometry";
export * from "./presentation";
export * from "./witness";

/**
 * @verispan/core — pure computational engine entry point.
 * Must remain free of React, Three.js, DOM, and camera dependencies.
 */
export function getCoreBootstrapInfo(): { schemaVersion: string } {
  return { schemaVersion: SCHEMA_VERSION };
}
