import type { PageInspection } from "unpdf";

import {
  PdfExtractionError,
  PdfInvalidPageRangeError,
  PdfPageSelectionRequiredError,
} from "../tools/ports.js";
import type {
  PdfExtractOptions,
  PdfExtractionResult,
  PdfExtractionSummary,
  PdfPageResult,
  PdfPageStatus,
} from "../tools/ports.js";

/**
 * PDF text extraction service.
 *
 * The service is deliberately independent of the chat attachment transport: it
 * receives PDF bytes, extracts text in memory, and returns a page-tagged
 * result. Pages without a text layer are classified as `needs_vision` when the
 * document is small enough to inspect. Large documents are read only for the
 * explicitly selected pages, so `inspectPages` is skipped to avoid parsing the
 * whole file.
 */

type UnpdfModule = typeof import("unpdf");
type PdfProxy = Awaited<ReturnType<UnpdfModule["getDocumentProxy"]>>;

export {
  PdfExtractionError,
  PdfInvalidPageRangeError,
  PdfPageSelectionRequiredError,
};
export type {
  PdfExtractionResult,
  PdfExtractionSummary,
  PdfPageResult,
  PdfPageStatus,
};
export type { PdfExtractionErrorCode } from "../tools/ports.js";

export type UnpdfLoader = () => Promise<
  Pick<UnpdfModule, "getDocumentProxy" | "inspectPages">
>;

export type ExtractPdfTextResult = PdfExtractionResult;

export interface ExtractPdfTextOptions extends PdfExtractOptions {
  /** Injectable loader so tests do not need a real PDF.js build. */
  loadUnpdf?: UnpdfLoader;
}

/** Bound a single declared image to roughly 16 MP before PDF.js decodes it. */
const MAX_IMAGE_SIZE_BYTES = 16_777_216;

/** Pages with at least this much image coverage and no text need vision. */
const SCAN_IMAGE_COVERAGE = 0.8;

let unpdfPromise: Promise<UnpdfModule> | undefined;

/**
 * Cached dynamic import. `unpdf@2` is ESM-only while this package is CommonJS,
 * so a static import is not possible.
 */
export function loadUnpdf(): Promise<UnpdfModule> {
  unpdfPromise ??= import("unpdf");
  return unpdfPromise;
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  stage: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (timeoutMs <= 0) {
      reject(
        new PdfExtractionError(
          "TIMEOUT",
          `PDF ${stage} timed out before it started.`,
        ),
      );
      return;
    }

    const timer = setTimeout(() => {
      reject(
        new PdfExtractionError(
          "TIMEOUT",
          `PDF ${stage} timed out after ${timeoutMs} ms.`,
        ),
      );
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function destroyPdf(pdf: PdfProxy): Promise<void> {
  // `PDFDocumentProxy` exposes the loading task, which owns `destroy()`.
  const loadingTask = (
    pdf as unknown as {
      loadingTask?: { destroy?: () => Promise<void> };
    }
  ).loadingTask;

  try {
    await loadingTask?.destroy?.();
  } catch {
    // Releasing the worker is best-effort; extraction already finished.
  }
}

function isPasswordError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "PasswordException" || /password/i.test(error.message))
  );
}

function isCorruptError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "InvalidPDFException" ||
      error.name === "FormatError" ||
      error.name === "XRefParseException" ||
      /invalid pdf|invalid pdf structure|missing pdf|xref/i.test(error.message))
  );
}

function mapExtractionError(error: unknown): PdfExtractionError {
  if (error instanceof PdfExtractionError) {
    return error;
  }
  if (isPasswordError(error)) {
    return new PdfExtractionError(
      "ENCRYPTED",
      "The PDF is password protected and cannot be read.",
    );
  }
  if (isCorruptError(error)) {
    return new PdfExtractionError(
      "CORRUPTED",
      "The PDF is corrupt or uses an unsupported structure.",
    );
  }

  // Parser errors can contain internal paths or PDF.js details. Keep them
  // server-side and return a stable message to the model.
  console.error("[pdf-extraction] Unexpected extraction error", error);
  return new PdfExtractionError(
    "EXTRACTION_FAILED",
    "The PDF text could not be extracted.",
  );
}

function inspectPage(
  inspections: PageInspection[],
  pageNumber: number,
): PageInspection {
  return (
    inspections[pageNumber - 1] ?? {
      textLength: 0,
      invisibleTextLength: 0,
      imageCount: 0,
      imageCoverage: 0,
    }
  );
}

function clampCoverage(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function classifyPage(
  text: string,
  inspection: PageInspection,
): PdfPageStatus {
  if (text.trim().length > 0) {
    // Hidden OCR text is still readable text and does not need vision.
    return "text";
  }
  if (clampCoverage(inspection.imageCoverage) >= SCAN_IMAGE_COVERAGE) {
    return "needs_vision";
  }
  return "empty";
}

/**
 * Per-page text extraction. `unpdf.extractText` has no page-range option and
 * always walks every page, so selected pages are read directly through the
 * PDF.js proxy. The assembly matches unpdf's own `getPageText` helper.
 */
async function getPageText(
  pdf: PdfProxy,
  pageNumber: number,
): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();

  return content.items
    .filter((item) => "str" in item && typeof item.str === "string")
    .map((item) => {
      const textItem = item as { str: string; hasEOL?: boolean };
      return textItem.str + (textItem.hasEOL ? "\n" : "");
    })
    .join("");
}

function normalizePageSelection(
  requested: number[],
  pageCount: number,
  maxPages: number,
): { pages: number[]; rangeClamped: boolean } {
  const unique = [...new Set(requested)].sort((left, right) => left - right);
  const valid = unique.filter((page) => page >= 1 && page <= pageCount);

  if (valid.length === 0) {
    throw new PdfInvalidPageRangeError(
      pageCount,
      `None of the requested pages exist in this ${pageCount}-page document.`,
    );
  }

  const rangeClamped = valid.length !== unique.length || valid.length > maxPages;
  return { pages: valid.slice(0, maxPages), rangeClamped };
}

export async function extractPdfText(
  buffer: Buffer,
  options: ExtractPdfTextOptions,
): Promise<ExtractPdfTextResult> {
  const loader = options.loadUnpdf ?? loadUnpdf;
  const deadline = Date.now() + options.timeoutMs;
  const remaining = () => deadline - Date.now();

  let pdf: PdfProxy | undefined;

  try {
    const unpdf = await withTimeout(loader(), remaining(), "module");
    pdf = await withTimeout(
      unpdf.getDocumentProxy(new Uint8Array(buffer), {
        maxImageSize: MAX_IMAGE_SIZE_BYTES,
      }),
      remaining(),
      "open",
    );

    const pageCount = pdf.numPages;
    if (pageCount === 0) {
      throw new PdfExtractionError("CORRUPTED", "The PDF has no pages.");
    }

    if (options.pages === undefined && pageCount > options.maxPages) {
      throw new PdfPageSelectionRequiredError(pageCount, options.maxPages);
    }

    const selection =
      options.pages === undefined
        ? { pages: Array.from({ length: pageCount }, (_, i) => i + 1), rangeClamped: false }
        : normalizePageSelection(options.pages, pageCount, options.maxPages);

    const pageTexts = new Map<number, string>();
    for (const pageNumber of selection.pages) {
      pageTexts.set(
        pageNumber,
        await withTimeout(
          getPageText(pdf, pageNumber),
          remaining(),
          `page ${pageNumber} extraction`,
        ),
      );
    }

    // Inspecting all pages is only safe for small documents. For a large
    // document we read selected pages only and classify by text.
    let inspections: PageInspection[] = [];
    let inspectionSkipped = pageCount > options.maxPages;

    if (!inspectionSkipped) {
      try {
        const inspected = await withTimeout(
          unpdf.inspectPages(pdf),
          remaining(),
          "page inspection",
        );
        inspections = inspected.pages;
      } catch (error) {
        inspectionSkipped = true;
        // Inspection only improves classification. Text must still be returned.
        console.warn(
          `[pdf-extraction] Page inspection failed; classifying by text only: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    const emptyInspection: PageInspection = {
      textLength: 0,
      invisibleTextLength: 0,
      imageCount: 0,
      imageCoverage: 0,
    };

    let usedChars = 0;
    let truncatedPages = 0;

    const pages: PdfPageResult[] = selection.pages.map((pageNumber) => {
      const rawText = pageTexts.get(pageNumber) ?? "";
      const inspection = inspectionSkipped
        ? emptyInspection
        : inspectPage(inspections, pageNumber);
      const status = classifyPage(rawText, inspection);

      if (status !== "text") {
        return {
          page: pageNumber,
          method: "none",
          status,
          text: "",
          chars: 0,
          truncated: false,
          imageCoverage: clampCoverage(inspection.imageCoverage),
          invisibleTextLength: inspection.invisibleTextLength,
        };
      }

      const available = Math.max(0, options.maxChars - usedChars);
      const included = rawText.slice(0, available);
      const truncated = included.length < rawText.length;
      usedChars += included.length;

      if (truncated) {
        truncatedPages += 1;
      }

      return {
        page: pageNumber,
        method: included.length > 0 ? "text" : "none",
        status,
        text: included,
        chars: included.length,
        truncated,
        imageCoverage: clampCoverage(inspection.imageCoverage),
        invisibleTextLength: inspection.invisibleTextLength,
      };
    });

    const text = pages
      .filter((page) => page.text.length > 0)
      .map((page) => page.text)
      .join("\n\n");

    const summary: PdfExtractionSummary = {
      totalPages: pageCount,
      selectedPages: pages.length,
      textPages: pages.filter((page) => page.status === "text").length,
      emptyPages: pages.filter((page) => page.status === "empty").length,
      needsVisionPages: pages.filter((page) => page.status === "needs_vision")
        .length,
      truncatedPages,
      extractedChars: usedChars,
      maxChars: options.maxChars,
      truncated: truncatedPages > 0,
      rangeClamped: selection.rangeClamped,
      inspectionSkipped,
    };

    console.log(
      `[pdf-extraction] Extracted ${pages.length}/${pageCount} pages from ` +
        `${buffer.length} bytes: ${summary.textPages} text, ` +
        `${summary.needsVisionPages} needs_vision, ${summary.emptyPages} empty, ` +
        `${summary.truncatedPages} truncated, ` +
        `inspectionSkipped=${inspectionSkipped}`,
    );

    return {
      pageCount,
      pages,
      text,
      summary,
    };
  } catch (error) {
    if (
      error instanceof PdfPageSelectionRequiredError ||
      error instanceof PdfInvalidPageRangeError
    ) {
      throw error;
    }
    throw mapExtractionError(error);
  } finally {
    if (pdf) {
      await destroyPdf(pdf);
    }
  }
}
