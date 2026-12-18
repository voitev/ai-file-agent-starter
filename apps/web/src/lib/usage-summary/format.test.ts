import { describe, expect, it } from "vitest";

import { formatCompactCount, formatDuration, formatTurnUsage } from "./format";
import type { TurnUsageSummary } from "./types";

const summary = (values: Partial<TurnUsageSummary>): TurnUsageSummary => ({
  toolCounts: [],
  ...values,
});

describe("formatCompactCount", () => {
  it("abbreviates thousands and keeps small numbers exact", () => {
    expect(formatCompactCount(26)).toBe("26");
    expect(formatCompactCount(5246)).toBe("5.2k");
    expect(formatCompactCount(12000)).toBe("12k");
  });

  it("returns n/a for absent or invalid values", () => {
    expect(formatCompactCount(undefined)).toBe("n/a");
    expect(formatCompactCount(Number.NaN)).toBe("n/a");
  });
});

describe("formatDuration", () => {
  it("renders seconds with one decimal", () => {
    expect(formatDuration(12400)).toBe("12.4s");
    expect(formatDuration(400)).toBe("0.4s");
  });

  it("omits absent or invalid durations", () => {
    expect(formatDuration(undefined)).toBeUndefined();
    expect(formatDuration(-1)).toBeUndefined();
  });
});

describe("formatTurnUsage", () => {
  it("renders the full compact line", () => {
    expect(
      formatTurnUsage(
        summary({
          model: "deepseek-chat",
          inputTokens: 1200,
          outputTokens: 300,
          durationMs: 12400,
          toolCounts: [
            { name: "write", count: 7 },
            { name: "read", count: 3 },
          ],
        })
      )
    ).toBe("deepseek-chat · 1.2k in / 300 out · 12.4s · write 7 · read 3");
  });

  it("uses n/a when the provider reported no usage", () => {
    expect(
      formatTurnUsage(summary({ toolCounts: [{ name: "read", count: 2 }] }))
    ).toBe("n/a · read 2");
  });

  it("falls back to a total-only token count", () => {
    expect(
      formatTurnUsage(
        summary({
          totalTokens: 5272,
          toolCounts: [{ name: "read", count: 1 }],
        })
      )
    ).toBe("5.3k total · read 1");
  });

  it("caps the tool list and folds the rest into +N", () => {
    const line = formatTurnUsage(
      summary({
        toolCounts: [
          { name: "a", count: 9 },
          { name: "b", count: 8 },
          { name: "c", count: 7 },
          { name: "d", count: 6 },
          { name: "e", count: 5 },
          { name: "f", count: 4 },
        ],
      })
    );

    expect(line).toBe("n/a · a 9 · b 8 · c 7 · d 6 · +2");
  });

  it("returns an empty line when there were no tool calls", () => {
    expect(formatTurnUsage(null)).toBe("");
    expect(formatTurnUsage(summary({ model: "test" }))).toBe("");
  });
});
