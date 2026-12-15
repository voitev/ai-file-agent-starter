import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PageInspection } from "unpdf";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  extractPdfText,
  PdfExtractionError,
  PdfInvalidPageRangeError,
  PdfPageSelectionRequiredError,
  type UnpdfLoader,
} from "./pdf-extraction.js";

const FIXTURE_PATH = path.join(
  process.cwd(),
  "src",
  "services",
  "__fixtures__",
  "sample-text.pdf",
);

function makeInspection(
  overrides: Partial<PageInspection> = {},
): PageInspection {
  return {
    textLength: 0,
    invisibleTextLength: 0,
    imageCount: 0,
    imageCoverage: 0,
    ...overrides,
  };
}

function fakeLoader(options: {
  numPages: number;
  texts: string[];
  inspections?: PageInspection[];
  getDocumentProxy?: () => Promise<unknown>;
  inspectPages?: () => Promise<unknown>;
}) {
  const destroy = vi.fn().mockResolvedValue(undefined);
  const getPage = vi.fn(async (pageNumber: number) => ({
    getTextContent: async () => ({
      items: [{ str: options.texts[pageNumber - 1] ?? "", hasEOL: false }],
    }),
  }));
  const proxy = {
    numPages: options.numPages,
    getPage,
    loadingTask: { destroy },
  };

  const getDocumentProxy =
    options.getDocumentProxy ?? vi.fn().mockResolvedValue(proxy);
  const inspectPages =
    options.inspectPages ??
    vi.fn().mockResolvedValue({
      totalPages: options.numPages,
      pages:
        options.inspections ??
        options.texts.map((text) =>
          makeInspection({ textLength: text.trim().length }),
        ),
    });

  const loader = (() =>
    Promise.resolve({
      getDocumentProxy,
      inspectPages,
    })) as unknown as UnpdfLoader;

  return {
    loader,
    proxy,
    destroy,
    getDocumentProxy,
    getPage,
    inspectPages,
  };
}

describe("extractPdfText", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it(
    "extracts text from a real PDF fixture",
    async () => {
      vi.spyOn(console, "log").mockImplementation(() => undefined);
      const buffer = await readFile(FIXTURE_PATH);

      const result = await extractPdfText(buffer, {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 15_000,
      });

      expect(result.pageCount).toBe(1);
      expect(result.pages[0]).toMatchObject({
        page: 1,
        method: "text",
        status: "text",
        truncated: false,
      });
      expect(result.pages[0]?.text).toContain("Dummy PDF file");
      expect(result.text).toContain("Dummy PDF file");
      expect(result.summary).toMatchObject({
        totalPages: 1,
        selectedPages: 1,
        textPages: 1,
        needsVisionPages: 0,
        emptyPages: 0,
        truncated: false,
        rangeClamped: false,
        inspectionSkipped: false,
      });
    },
    20_000,
  );

  it("classifies text, scanned and empty pages in a small document", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader, getPage, inspectPages } = fakeLoader({
      numPages: 3,
      texts: ["Hello world", "", ""],
      inspections: [
        makeInspection({ textLength: 11 }),
        makeInspection({ imageCount: 1, imageCoverage: 0.95 }),
        makeInspection({ imageCoverage: 0 }),
      ],
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 10,
      maxChars: 10_000,
      timeoutMs: 1_000,
      loadUnpdf: loader,
    });

    expect(result.pages.map((page) => page.status)).toEqual([
      "text",
      "needs_vision",
      "empty",
    ]);
    expect(result.pages[0]).toMatchObject({
      method: "text",
      text: "Hello world",
    });
    expect(result.pages[1]).toMatchObject({ method: "none", text: "" });
    expect(result.summary).toMatchObject({
      textPages: 1,
      needsVisionPages: 1,
      emptyPages: 1,
      inspectionSkipped: false,
    });
    expect(getPage).toHaveBeenCalledTimes(3);
    expect(inspectPages).toHaveBeenCalledOnce();
  });

  it("treats hidden OCR text as readable text", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader } = fakeLoader({
      numPages: 1,
      texts: ["OCR text from a scan"],
      inspections: [
        makeInspection({
          textLength: 25,
          invisibleTextLength: 25,
          imageCount: 1,
          imageCoverage: 0.99,
        }),
      ],
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 10,
      maxChars: 10_000,
      timeoutMs: 1_000,
      loadUnpdf: loader,
    });

    expect(result.pages[0]).toMatchObject({
      status: "text",
      method: "text",
      invisibleTextLength: 25,
    });
  });

  it("requests page selection when a large document has no selection", async () => {
    const { loader, getPage, inspectPages, destroy } = fakeLoader({
      numPages: 3,
      texts: ["a", "b", "c"],
    });

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 2,
        maxChars: 10_000,
        timeoutMs: 1_000,
        loadUnpdf: loader,
      }),
    ).rejects.toMatchObject({
      name: "PdfPageSelectionRequiredError",
      pageCount: 3,
      maxPages: 2,
    });

    expect(getPage).not.toHaveBeenCalled();
    expect(inspectPages).not.toHaveBeenCalled();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("extracts only the selected pages and skips inspection for large documents", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader, getPage, inspectPages } = fakeLoader({
      numPages: 120,
      texts: Array.from({ length: 120 }, (_, index) => `Page ${index + 1}`),
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 50,
      maxChars: 10_000,
      timeoutMs: 1_000,
      pages: [2, 4],
      loadUnpdf: loader,
    });

    expect(getPage.mock.calls.map(([page]) => page)).toEqual([2, 4]);
    expect(inspectPages).not.toHaveBeenCalled();
    expect(result.pageCount).toBe(120);
    expect(result.pages.map((page) => page.page)).toEqual([2, 4]);
    expect(result.pages.map((page) => page.text)).toEqual([
      "Page 2",
      "Page 4",
    ]);
    expect(result.summary).toMatchObject({
      totalPages: 120,
      selectedPages: 2,
      inspectionSkipped: true,
      rangeClamped: false,
    });
  });

  it("clamps a selection to maxPages and reports rangeClamped", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader } = fakeLoader({
      numPages: 10,
      texts: Array.from({ length: 10 }, (_, index) => `Page ${index + 1}`),
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 2,
      maxChars: 10_000,
      timeoutMs: 1_000,
      pages: [1, 2, 3],
      loadUnpdf: loader,
    });

    expect(result.pages.map((page) => page.page)).toEqual([1, 2]);
    expect(result.summary.rangeClamped).toBe(true);
  });

  it("clamps pages beyond the document and keeps valid pages", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader } = fakeLoader({
      numPages: 3,
      texts: ["a", "b", "c"],
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 10,
      maxChars: 10_000,
      timeoutMs: 1_000,
      pages: [1, 5, 6],
      loadUnpdf: loader,
    });

    expect(result.pages.map((page) => page.page)).toEqual([1]);
    expect(result.summary.rangeClamped).toBe(true);
    expect(result.summary.inspectionSkipped).toBe(false);
  });

  it("rejects a selection with no pages inside the document", async () => {
    const { loader, getPage, destroy } = fakeLoader({
      numPages: 3,
      texts: ["a", "b", "c"],
    });

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 1_000,
        pages: [5, 6],
        loadUnpdf: loader,
      }),
    ).rejects.toBeInstanceOf(PdfInvalidPageRangeError);

    expect(getPage).not.toHaveBeenCalled();
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("truncates text at the character budget", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader } = fakeLoader({
      numPages: 2,
      texts: ["abcdef", "ghijkl"],
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 10,
      maxChars: 8,
      timeoutMs: 1_000,
      loadUnpdf: loader,
    });

    expect(result.pages[0]).toMatchObject({
      text: "abcdef",
      chars: 6,
      truncated: false,
    });
    expect(result.pages[1]).toMatchObject({
      text: "gh",
      chars: 2,
      method: "text",
      status: "text",
      truncated: true,
    });
    expect(result.text).toBe("abcdef\n\ngh");
    expect(result.summary).toMatchObject({
      truncated: true,
      truncatedPages: 1,
      extractedChars: 8,
    });
  });

  it("keeps classification when the budget is already exhausted", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader } = fakeLoader({
      numPages: 2,
      texts: ["abcdefgh", "ijkl"],
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 10,
      maxChars: 8,
      timeoutMs: 1_000,
      loadUnpdf: loader,
    });

    expect(result.pages[1]).toMatchObject({
      status: "text",
      method: "none",
      text: "",
      truncated: true,
    });
    expect(result.summary.truncatedPages).toBe(1);
    expect(result.text).toBe("abcdefgh");
  });

  it("continues when page inspection fails", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { loader } = fakeLoader({
      numPages: 1,
      texts: ["Text still available"],
      inspectPages: vi.fn().mockRejectedValue(new Error("inspection failed")),
    });

    const result = await extractPdfText(Buffer.from("%PDF-1.4"), {
      maxPages: 10,
      maxChars: 10_000,
      timeoutMs: 1_000,
      loadUnpdf: loader,
    });

    expect(result.pages[0]).toMatchObject({ status: "text" });
    expect(result.summary.inspectionSkipped).toBe(true);
    expect(warn).toHaveBeenCalled();
  });

  it("times out a stalled parser", async () => {
    const { loader } = fakeLoader({
      numPages: 1,
      texts: [""],
      getDocumentProxy: () => new Promise(() => undefined),
    });

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 20,
        loadUnpdf: loader,
      }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
  });

  it("maps password-protected PDFs to ENCRYPTED", async () => {
    const error = Object.assign(new Error("No password given"), {
      name: "PasswordException",
    });
    const { loader } = fakeLoader({
      numPages: 0,
      texts: [],
      getDocumentProxy: () => Promise.reject(error),
    });

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 1_000,
        loadUnpdf: loader,
      }),
    ).rejects.toMatchObject({ code: "ENCRYPTED" });
  });

  it("maps invalid PDF structures to CORRUPTED", async () => {
    const error = Object.assign(new Error("Invalid PDF structure"), {
      name: "InvalidPDFException",
    });
    const { loader } = fakeLoader({
      numPages: 0,
      texts: [],
      getDocumentProxy: () => Promise.reject(error),
    });

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 1_000,
        loadUnpdf: loader,
      }),
    ).rejects.toMatchObject({ code: "CORRUPTED" });
  });

  it("maps a zero-page document to CORRUPTED", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { loader } = fakeLoader({ numPages: 0, texts: [] });

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 1_000,
        loadUnpdf: loader,
      }),
    ).rejects.toMatchObject({ code: "CORRUPTED" });
  });

  it("maps module load failures to EXTRACTION_FAILED", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const loader = (() =>
      Promise.reject(
        new Error("Cannot find module 'unpdf'"),
      )) as unknown as UnpdfLoader;

    await expect(
      extractPdfText(Buffer.from("%PDF-1.4"), {
        maxPages: 10,
        maxChars: 10_000,
        timeoutMs: 1_000,
        loadUnpdf: loader,
      }),
    ).rejects.toMatchObject({ code: "EXTRACTION_FAILED" });
  });
});
