import { describe, expect, it } from "vitest";

import { PageRangeError, parsePageRange } from "./page-range.js";

describe("parsePageRange", () => {
  it("parses a single page", () => {
    expect(parsePageRange("5", 50)).toEqual({ pages: [5], clamped: false });
  });

  it("parses a range", () => {
    expect(parsePageRange("1-5", 50)).toEqual({
      pages: [1, 2, 3, 4, 5],
      clamped: false,
    });
  });

  it("parses several ranges and merges overlaps", () => {
    expect(parsePageRange("1-3, 3-5, 8, 10-11", 50)).toEqual({
      pages: [1, 2, 3, 4, 5, 8, 10, 11],
      clamped: false,
    });
  });

  it("trims whitespace around ranges", () => {
    expect(parsePageRange(" 2 - 4 , 7 ", 50)).toEqual({
      pages: [2, 3, 4, 7],
      clamped: false,
    });
  });

  it("clamps expansion to maxPages", () => {
    expect(parsePageRange("1-100", 5)).toEqual({
      pages: [1, 2, 3, 4, 5],
      clamped: true,
    });
  });

  it("clamps non-contiguous selections to maxPages", () => {
    expect(parsePageRange("10-20,30-40", 4)).toEqual({
      pages: [10, 11, 12, 13],
      clamped: true,
    });
  });

  it("does not mark an exact maxPages selection as clamped", () => {
    expect(parsePageRange("1-5", 5)).toEqual({
      pages: [1, 2, 3, 4, 5],
      clamped: false,
    });
  });

  it.each([
    "",
    " ",
    "0",
    "5-3",
    "1,,3",
    "abc",
    "1-2-3",
    "1.5",
    "-2",
    "1-0",
  ])("rejects invalid input %j", (input) => {
    expect(() => parsePageRange(input, 50)).toThrow(PageRangeError);
  });

  it("rejects oversized input", () => {
    expect(() => parsePageRange("1".repeat(201), 50)).toThrow(PageRangeError);
  });

  it("rejects too many intervals", () => {
    const input = Array.from({ length: 51 }, (_, index) => String(index + 1)).join(
      ",",
    );
    expect(() => parsePageRange(input, 100)).toThrow(PageRangeError);
  });

  it("rejects non-positive maxPages", () => {
    expect(() => parsePageRange("1", 0)).toThrow(PageRangeError);
  });
});
