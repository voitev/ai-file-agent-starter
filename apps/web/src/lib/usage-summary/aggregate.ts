import type {
  AggregateOptions,
  ResolvedModelsLike,
  SummaryEntry,
  TurnUsageSummary,
} from "./types";

const MODEL_KEYS = ["model_name", "model", "modelName", "modelId"] as const;

type Turn = {
  humanIndex: number;
  lastAiIndex?: number;
  indices: number[];
};

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function timestamp(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined;
}

function resolveModel(
  entries: readonly SummaryEntry[],
  resolvedModels: ResolvedModelsLike | undefined
): string | undefined {
  const pinned = nonEmptyString(resolvedModels?.agent?.model);
  if (pinned) return pinned;

  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const metadata = entries[index].message.response_metadata;
    if (!metadata) continue;
    for (const key of MODEL_KEYS) {
      const value = nonEmptyString(metadata[key]);
      if (value) return value;
    }
  }

  return undefined;
}

function buildSummary(
  turn: Turn,
  entries: readonly SummaryEntry[],
  options: AggregateOptions
): TurnUsageSummary | null {
  const counts = new Map<string, number>();
  let inputTokens: number | undefined;
  let outputTokens: number | undefined;
  let totalTokens: number | undefined;

  for (const index of turn.indices) {
    const entry = entries[index];

    for (const call of entry.toolCalls) {
      const name = nonEmptyString(call.name);
      if (!name || call.status === "interrupted") continue;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }

    if (entry.message.type !== "ai") continue;
    const usage = entry.message.usage_metadata;
    if (!usage) continue;

    const input = finiteNumber(usage.input_tokens);
    const output = finiteNumber(usage.output_tokens);
    const total = finiteNumber(usage.total_tokens);
    if (input !== undefined) inputTokens = (inputTokens ?? 0) + input;
    if (output !== undefined) outputTokens = (outputTokens ?? 0) + output;
    if (total !== undefined) totalTokens = (totalTokens ?? 0) + total;
  }

  const toolCounts = Array.from(counts, ([name, count]) => ({
    name,
    count,
  })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const startAt = options.getCreatedAt?.(
    entries[turn.humanIndex].message,
    turn.humanIndex
  );
  const endAt =
    turn.lastAiIndex === undefined
      ? undefined
      : options.getCreatedAt?.(
          entries[turn.lastAiIndex].message,
          turn.lastAiIndex
        );
  const startMs = timestamp(startAt);
  const endMs = timestamp(endAt);
  const durationMs =
    startMs !== undefined && endMs !== undefined
      ? Math.max(0, endMs - startMs)
      : undefined;

  const model = resolveModel(
    turn.indices
      .filter((index) => entries[index].message.type === "ai")
      .map((index) => entries[index]),
    options.resolvedModels
  );

  return {
    ...(model ? { model } : {}),
    ...(inputTokens !== undefined ? { inputTokens } : {}),
    ...(outputTokens !== undefined ? { outputTokens } : {}),
    ...(totalTokens !== undefined ? { totalTokens } : {}),
    ...(durationMs !== undefined ? { durationMs } : {}),
    toolCounts,
  };
}

/**
 * Groups entries into user requests and returns one slot per input entry.
 *
 * Only the final assistant entry of a request receives a summary. Using an
 * index-aligned array (instead of message ids) keeps the summary consistent
 * with the tool boxes the UI actually rendered, even when ids are missing.
 */
export function aggregateUsageSummaries(
  entries: readonly SummaryEntry[],
  options: AggregateOptions = {}
): Array<TurnUsageSummary | null> {
  const result: Array<TurnUsageSummary | null> = entries.map(() => null);
  const turns: Turn[] = [];
  let current: Turn | undefined;

  entries.forEach((entry, index) => {
    if (entry.message.type === "human") {
      if (current) turns.push(current);
      current = { humanIndex: index, indices: [index] };
      return;
    }
    if (!current) return;
    current.indices.push(index);
    if (entry.message.type === "ai") current.lastAiIndex = index;
  });
  if (current) turns.push(current);

  for (const turn of turns) {
    if (turn.lastAiIndex === undefined) continue;
    const summary = buildSummary(turn, entries, options);
    if (summary && summary.toolCounts.length > 0) {
      result[turn.lastAiIndex] = summary;
    }
  }

  return result;
}
