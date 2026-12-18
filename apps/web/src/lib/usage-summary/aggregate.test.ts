import { describe, expect, it } from "vitest";

import { aggregateUsageSummaries } from "./aggregate";
import type { SummaryEntry } from "./types";

const stamp = (second: number) =>
  new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();

const timestamps: Record<string, string> = {
  h1: stamp(0),
  a1: stamp(5),
  a2: stamp(12),
  h2: stamp(30),
  a3: stamp(34),
};

const getCreatedAt = (message: { id?: string }) =>
  message.id ? timestamps[message.id] : undefined;

const human = (id: string): SummaryEntry => ({
  message: { id, type: "human" },
  toolCalls: [],
});

const ai = (
  id: string,
  toolCalls: SummaryEntry["toolCalls"],
  usage?: SummaryEntry["message"]["usage_metadata"],
  responseMetadata?: Record<string, unknown>
): SummaryEntry => ({
  message: {
    id,
    type: "ai",
    ...(usage ? { usage_metadata: usage } : {}),
    ...(responseMetadata ? { response_metadata: responseMetadata } : {}),
  },
  toolCalls,
});

describe("aggregateUsageSummaries", () => {
  it("aggregates several AI messages of one request into the final AI slot", () => {
    const entries: SummaryEntry[] = [
      human("h1"),
      ai(
        "a1",
        [
          { name: "read", status: "completed" },
          { name: "write", status: "interrupted" },
        ],
        { input_tokens: 100, output_tokens: 20, total_tokens: 120 }
      ),
      { message: { id: "t1", type: "tool" }, toolCalls: [] },
      ai("a2", [{ name: "write", status: "completed" }], {
        input_tokens: 200,
        output_tokens: 30,
        total_tokens: 230,
      }),
    ];

    const result = aggregateUsageSummaries(entries, {
      resolvedModels: { agent: { model: "test/model" } },
      getCreatedAt,
    });

    expect(result[0]).toBeNull();
    expect(result[1]).toBeNull();
    expect(result[3]).toEqual({
      model: "test/model",
      inputTokens: 300,
      outputTokens: 50,
      totalTokens: 350,
      durationMs: 12000,
      toolCounts: [
        { name: "read", count: 1 },
        { name: "write", count: 1 },
      ],
    });
  });

  it("keeps an interrupted and resumed run in a single user request", () => {
    const entries: SummaryEntry[] = [
      human("h1"),
      ai("a1", [{ name: "fetch_text", status: "interrupted" }]),
      { message: { id: "t1", type: "tool" }, toolCalls: [] },
      ai("a2", [{ name: "fetch_text", status: "completed" }]),
    ];

    const result = aggregateUsageSummaries(entries, { getCreatedAt });

    expect(result.filter((item) => item !== null)).toHaveLength(1);
    expect(result[3]?.toolCounts).toEqual([{ name: "fetch_text", count: 1 }]);
  });

  it("separates turns on the next human message", () => {
    const entries: SummaryEntry[] = [
      human("h1"),
      ai("a1", [{ name: "read", status: "completed" }]),
      human("h2"),
      ai("a3", [{ name: "write", status: "completed" }]),
    ];

    const result = aggregateUsageSummaries(entries, { getCreatedAt });

    expect(result[1]?.toolCounts).toEqual([{ name: "read", count: 1 }]);
    expect(result[3]?.toolCounts).toEqual([{ name: "write", count: 1 }]);
  });

  it("falls back to response_metadata when resolved models are absent", () => {
    const entries: SummaryEntry[] = [
      human("h1"),
      ai("a1", [{ name: "read", status: "completed" }], undefined, {
        model_name: "provider/model-x",
      }),
    ];

    const result = aggregateUsageSummaries(entries);

    expect(result[1]?.model).toBe("provider/model-x");
  });

  it("keeps total-only usage and omits missing fields", () => {
    const entries: SummaryEntry[] = [
      human("h1"),
      ai("a1", [{ name: "read", status: "pending" }], {
        total_tokens: 5272,
      }),
    ];

    const result = aggregateUsageSummaries(entries, { getCreatedAt });
    const summary = result[1];

    expect(summary).not.toBeNull();
    expect(summary?.inputTokens).toBeUndefined();
    expect(summary?.outputTokens).toBeUndefined();
    expect(summary?.totalTokens).toBe(5272);
    expect(summary?.durationMs).toBe(5000);
  });

  it("returns null for requests without tool calls", () => {
    const entries: SummaryEntry[] = [
      human("h1"),
      ai("a1", [], { input_tokens: 10, output_tokens: 2 }),
    ];

    expect(aggregateUsageSummaries(entries, { getCreatedAt })).toEqual([
      null,
      null,
    ]);
  });

  it("does not throw on unknown metadata shapes or missing ids", () => {
    const entries: SummaryEntry[] = [
      { message: { type: "human" }, toolCalls: [] },
      {
        message: {
          type: "ai",
          response_metadata: { model: { unexpected: "object" } },
          usage_metadata: { input_tokens: Number.NaN },
        },
        toolCalls: [{ status: "completed" }, { name: "read" }],
      },
    ];

    const result = aggregateUsageSummaries(entries);

    expect(result[1]?.model).toBeUndefined();
    expect(result[1]?.inputTokens).toBeUndefined();
    expect(result[1]?.toolCounts).toEqual([{ name: "read", count: 1 }]);
  });
});
