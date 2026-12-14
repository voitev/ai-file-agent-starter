export interface ParsedPageRange {
  /** 1-based page numbers, ascending and unique. */
  pages: number[];
  /** True when the input selected more pages than `maxPages`. */
  clamped: boolean;
}

export class PageRangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PageRangeError";
  }
}

const MAX_INPUT_CHARS = 200;
const MAX_INTERVALS = 50;
const INTERVAL_PATTERN = /^(\d+)(?:\s*-\s*(\d+))?$/;

/**
 * Parse a user/model page selection such as `"1-10"`, `"1-5,8,20-25"`.
 *
 * Expansion is bounded by `maxPages`, so a malicious `"1-1000000000"` cannot
 * allocate a huge array. The caller still validates the returned pages against
 * the actual PDF page count.
 */
export function parsePageRange(input: string, maxPages: number): ParsedPageRange {
  if (!Number.isSafeInteger(maxPages) || maxPages <= 0) {
    throw new PageRangeError("The page limit must be a positive integer.");
  }

  const trimmed = input.trim();
  if (!trimmed) {
    throw new PageRangeError("pageRange is empty.");
  }
  if (trimmed.length > MAX_INPUT_CHARS) {
    throw new PageRangeError(
      `pageRange must be at most ${MAX_INPUT_CHARS} characters.`,
    );
  }

  const parts = trimmed.split(",").map((part) => part.trim());
  if (parts.length > MAX_INTERVALS) {
    throw new PageRangeError(
      `pageRange must contain at most ${MAX_INTERVALS} intervals.`,
    );
  }

  const intervals: Array<[number, number]> = [];

  for (const part of parts) {
    if (!part) {
      throw new PageRangeError("pageRange contains an empty interval.");
    }

    const match = INTERVAL_PATTERN.exec(part);
    if (!match) {
      throw new PageRangeError(
        `Invalid page range "${part}". Use numbers like 3 or ranges like 1-10.`,
      );
    }

    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);

    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 1 ||
      end < 1
    ) {
      throw new PageRangeError("Page numbers must be positive integers.");
    }
    if (end < start) {
      throw new PageRangeError(
        `Invalid page range "${part}": the end page is before the start page.`,
      );
    }

    intervals.push([start, end]);
  }

  intervals.sort((left, right) => left[0] - right[0]);

  const merged: Array<[number, number]> = [];
  for (const [start, end] of intervals) {
    const previous = merged[merged.length - 1];
    if (previous && start <= previous[1] + 1) {
      previous[1] = Math.max(previous[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  const pages: number[] = [];
  let clamped = false;

  for (const [start, end] of merged) {
    for (let page = start; page <= end; page += 1) {
      if (pages.length >= maxPages) {
        clamped = true;
        break;
      }
      pages.push(page);
    }

    if (clamped) {
      break;
    }
  }

  if (pages.length === 0) {
    throw new PageRangeError("pageRange does not select any pages.");
  }

  return { pages, clamped };
}
