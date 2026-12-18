import type { TurnUsageSummary } from "./types";

const MAX_VISIBLE_TOOLS = 4;

export function formatCompactCount(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "n/a";
  if (value < 1000) return String(Math.round(value));

  const thousands = value / 1000;
  return `${thousands >= 10 ? Math.round(thousands) : thousands.toFixed(1)}k`;
}

export function formatDuration(
  durationMs: number | undefined
): string | undefined {
  if (
    durationMs === undefined ||
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {
    return undefined;
  }
  return `${(durationMs / 1000).toFixed(1)}s`;
}

function formatTokens(summary: TurnUsageSummary): string {
  if (summary.inputTokens !== undefined || summary.outputTokens !== undefined) {
    return `${formatCompactCount(
      summary.inputTokens
    )} in / ${formatCompactCount(summary.outputTokens)} out`;
  }
  if (summary.totalTokens !== undefined) {
    return `${formatCompactCount(summary.totalTokens)} total`;
  }
  return "n/a";
}

function formatToolCounts(summary: TurnUsageSummary): string {
  const sorted = [...summary.toolCounts].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );
  const parts = sorted
    .slice(0, MAX_VISIBLE_TOOLS)
    .map(({ name, count }) => `${name} ${count}`);
  const hidden = sorted.length - parts.length;
  if (hidden > 0) parts.push(`+${hidden}`);
  return parts.join(" · ");
}

/** Renders one compact line, or "" when the request had no tool calls. */
export function formatTurnUsage(
  summary: TurnUsageSummary | null | undefined
): string {
  if (!summary || summary.toolCounts.length === 0) return "";

  const parts: string[] = [];
  if (summary.model) parts.push(summary.model);
  parts.push(formatTokens(summary));

  const duration = formatDuration(summary.durationMs);
  if (duration) parts.push(duration);

  parts.push(formatToolCounts(summary));
  return parts.join(" · ");
}
