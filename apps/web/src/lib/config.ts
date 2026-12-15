export interface StandaloneConfig {
  deploymentUrl: string;
  assistantId: string;
  langsmithApiKey?: string;
}

const CONFIG_KEY = "deep-agent-config";
const FALLBACK_APP_ORIGIN = "http://127.0.0.1:3000";

export function getDefaultConfig(): StandaloneConfig | null {
  const deploymentUrl = process.env.NEXT_PUBLIC_LANGGRAPH_API_URL?.trim();
  const assistantId = process.env.NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID?.trim();

  if (!deploymentUrl || !assistantId) {
    return null;
  }

  const langsmithApiKey =
    process.env.NEXT_PUBLIC_LANGSMITH_API_KEY?.trim() || undefined;

  return {
    deploymentUrl,
    assistantId,
    ...(langsmithApiKey ? { langsmithApiKey } : {}),
  };
}

function readStoredConfig(): StandaloneConfig | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(CONFIG_KEY);
    if (!stored) {
      return null;
    }

    const parsed = JSON.parse(stored) as Partial<StandaloneConfig> | null;
    if (
      !parsed ||
      typeof parsed.deploymentUrl !== "string" ||
      !parsed.deploymentUrl.trim() ||
      typeof parsed.assistantId !== "string" ||
      !parsed.assistantId.trim()
    ) {
      return null;
    }

    const langsmithApiKey =
      typeof parsed.langsmithApiKey === "string" &&
      parsed.langsmithApiKey.trim()
        ? parsed.langsmithApiKey.trim()
        : undefined;

    return {
      deploymentUrl: parsed.deploymentUrl.trim(),
      assistantId: parsed.assistantId.trim(),
      ...(langsmithApiKey ? { langsmithApiKey } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Returns the saved UI config first, then environment defaults.
 * The Settings dialog always wins over `NEXT_PUBLIC_*` values.
 */
export function getConfig(): StandaloneConfig | null {
  const defaults = getDefaultConfig();
  const stored = readStoredConfig();

  if (!stored) {
    return defaults;
  }

  const langsmithApiKey = stored.langsmithApiKey || defaults?.langsmithApiKey;

  return {
    deploymentUrl: stored.deploymentUrl,
    assistantId: stored.assistantId,
    ...(langsmithApiKey ? { langsmithApiKey } : {}),
  };
}

export function saveConfig(config: StandaloneConfig): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // localStorage can be unavailable in private mode; keep the in-memory config.
  }
}

export function clearConfig(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(CONFIG_KEY);
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Absolute origin used for the agent-facing `fetchUrl` in attachments.
 * Prefer an explicit `NEXT_PUBLIC_APP_ORIGIN` when the agent cannot reach
 * the browser's origin (for example, from Docker or WSL).
 */
export function getAppOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_APP_ORIGIN?.trim() ||
    (typeof window !== "undefined"
      ? window.location.origin
      : FALLBACK_APP_ORIGIN)
  );
}
