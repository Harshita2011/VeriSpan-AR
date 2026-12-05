/**
 * Authoritative VeriSpan-AR schema version contract (C03).
 * Frozen before parallel downstream ticket work.
 */
export const SCHEMA_VERSION = "1.0.0" as const;

export const SUPPORTED_SCHEMA_VERSIONS = [SCHEMA_VERSION] as const;

export type SupportedSchemaVersion = (typeof SUPPORTED_SCHEMA_VERSIONS)[number];

export const NUMERICAL_POLICY_VERSION = "v1_outward_exact" as const;

export type NumericalPolicyVersion = typeof NUMERICAL_POLICY_VERSION;

export function isSupportedSchemaVersion(value: unknown): value is SupportedSchemaVersion {
  return typeof value === "string" && (SUPPORTED_SCHEMA_VERSIONS as readonly string[]).includes(value);
}
