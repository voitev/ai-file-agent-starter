"use client";

import { useMemo } from "react";

import { loadEnvProfileCatalog } from "@/lib/model-profiles/catalog";
import type { ModelProfileCatalog } from "@/lib/model-profiles/types";

const EMPTY_CATALOG: ModelProfileCatalog = { schemaVersion: 1, profiles: [] };

/**
 * Thin MVP hook. The catalog is build-time env only, so there is no fetch,
 * AbortSignal, loading or error state. A future HTTP source can replace the
 * loader behind the same `ProfileCatalogSource` port without touching the UI.
 */
export function useModelProfileCatalog(): { catalog: ModelProfileCatalog } {
  const catalog = useMemo(() => {
    try {
      return loadEnvProfileCatalog();
    } catch {
      return EMPTY_CATALOG;
    }
  }, []);

  return { catalog };
}
