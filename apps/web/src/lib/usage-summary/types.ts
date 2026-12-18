/**
 * Tolerant, UI-owned shapes for the per-request usage summary.
 *
 * The agent does not expose a dedicated summary contract: everything here is
 * read from data the chat UI already receives (messages, tool calls and the
 * optional resolved models in graph state). All fields are optional so unknown
 * provider payloads are ignored instead of throwing.
 */

export interface UsageToolCall {
  name?: string;
  status?: string;
}

export interface UsageMetadataLike {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
}

export interface SummaryMessage {
  id?: string;
  type?: string;
  usage_metadata?: UsageMetadataLike;
  response_metadata?: Record<string, unknown>;
}

export interface SummaryEntry {
  message: SummaryMessage;
  toolCalls: readonly UsageToolCall[];
}

export interface ResolvedModelsLike {
  agent?: {
    model?: string;
    provider?: string;
    id?: string;
  };
}

export interface TurnUsageSummary {
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  durationMs?: number;
  toolCounts: Array<{ name: string; count: number }>;
}

export interface AggregateOptions {
  /** Primary model source: the model pinned in graph state for this thread. */
  resolvedModels?: ResolvedModelsLike;
  /** Returns the checkpoint timestamp when a message was first seen. */
  getCreatedAt?: (message: SummaryMessage, index: number) => string | undefined;
}
