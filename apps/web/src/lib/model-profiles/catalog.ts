import type { ModelProfileCatalog, ProfileCatalogSource } from "./types";

export interface ProfileCatalogEnv {
  NEXT_PUBLIC_AGENT_MODEL_PROFILES?: string;
}

/** Splits a comma-separated allowlist, trims outer whitespace and dedupes. */
export function parseProfileIds(raw: string | undefined): string[] {
  if (!raw) return [];

  const ids: string[] = [];
  const seen = new Set<string>();

  for (const part of raw.split(",")) {
    const id = part.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }

  return ids;
}

/**
 * Synchronous env read used by the thin React hook. The literal
 * `process.env.NEXT_PUBLIC_...` reference is required so Next inlines the value
 * into the browser bundle.
 */
export function loadEnvProfileCatalog(
  env: ProfileCatalogEnv = {
    NEXT_PUBLIC_AGENT_MODEL_PROFILES:
      process.env.NEXT_PUBLIC_AGENT_MODEL_PROFILES,
  }
): ModelProfileCatalog {
  const ids = parseProfileIds(env.NEXT_PUBLIC_AGENT_MODEL_PROFILES);
  return {
    schemaVersion: 1,
    profiles: ids.map((id) => ({ id })),
  };
}

/**
 * Build-time env source implementing the async port kept for a future HTTP
 * source; the env source resolves immediately and ignores the abort signal.
 */
export function envProfileCatalogSource(
  env: ProfileCatalogEnv = {
    NEXT_PUBLIC_AGENT_MODEL_PROFILES:
      process.env.NEXT_PUBLIC_AGENT_MODEL_PROFILES,
  }
): ProfileCatalogSource {
  return {
    async load(_signal?: AbortSignal): Promise<ModelProfileCatalog> {
      return loadEnvProfileCatalog(env);
    },
  };
}
