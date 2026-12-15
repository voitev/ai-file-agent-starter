import { readPositiveInt } from "../lib/attachment-download.js";
import { extractPdfText } from "../services/pdf-extraction.js";
import { httpAttachmentReader } from "./attachment-reader.js";
import { createFetchPdfTool } from "./fetch_pdf.tool.js";

/**
 * Application wiring for fetch_pdf. This is the only place that combines the
 * portable tool with environment settings, the extraction adapter and the HTTP
 * attachment reader.
 */
const fetchMaxBytes = readPositiveInt(
  "FETCH_FILE_MAX_BYTES",
  15 * 1024 * 1024,
);
const pdfMaxBytes = readPositiveInt("PDF_MAX_BYTES", 25 * 1024 * 1024);

export const fetchPdf = createFetchPdfTool(
  {
    attachments: httpAttachmentReader,
    extractPdf: extractPdfText,
  },
  {
    maxBytes: Math.min(pdfMaxBytes, fetchMaxBytes),
    timeoutMs: readPositiveInt("FETCH_FILE_TIMEOUT_MS", 15_000),
    largeFileBytes: readPositiveInt("PDF_LARGE_FILE_BYTES", 5 * 1024 * 1024),
    maxPages: readPositiveInt("PDF_MAX_PAGES", 50),
    maxChars: readPositiveInt("PDF_MAX_CHARS", 200_000),
    extractionTimeoutMs: readPositiveInt("PDF_TIMEOUT_MS", 30_000),
  },
);
