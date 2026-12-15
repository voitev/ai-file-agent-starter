import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toJsonSchema } from "@langchain/core/utils/json_schema";

import {
  createFetchPdfTool,
  type FetchPdfInput,
} from "./fetch_pdf.tool.js";
import {
  AttachmentError,
  PdfExtractionError,
  PdfInvalidPageRangeError,
  PdfPageSelectionRequiredError,
} from "./ports.js";
import type {
  AttachmentReader,
  DownloadOptions,
  PdfExtractionResult,
  PdfExtractor,
} from "./ports.js";

const PDF_ID = "0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10";
const IMAGE_ID = "11111111-1111-4111-8111-111111111111";
const ALLOWED_ORIGIN = "http://127.0.0.1:3000";
const LARGE_PDF_SIZE = 6 * 1024 * 1024;

const PDF_ATTACHMENT = {
  id: PDF_ID,
  kind: "pdf" as const,
  filename: "report.pdf",
  mimeType: "application/pdf" as const,
  size: 20,
  url: `/api/files/${PDF_ID}`,
  fetchUrl: `${ALLOWED_ORIGIN}/api/files/${PDF_ID}`,
  createdAt: "2026-12-03T10:00:00.000Z",
};

const LARGE_PDF_ATTACHMENT = {
  ...PDF_ATTACHMENT,
  size: LARGE_PDF_SIZE,
};

const OTHER_PDF_ATTACHMENT = {
  ...PDF_ATTACHMENT,
  id: "22222222-2222-4222-8222-222222222222",
  filename: "other.pdf",
  url: "/api/files/22222222-2222-4222-8222-222222222222",
  fetchUrl: `${ALLOWED_ORIGIN}/api/files/22222222-2222-4222-8222-222222222222`,
};

const IMAGE_ATTACHMENT = {
  ...PDF_ATTACHMENT,
  id: IMAGE_ID,
  kind: "image" as const,
  filename: "test.png",
  mimeType: "image/png" as const,
  url: `/api/files/${IMAGE_ID}`,
  fetchUrl: `${ALLOWED_ORIGIN}/api/files/${IMAGE_ID}`,
};

const PDF_BYTES = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n");

const EXTRACTION_RESULT: PdfExtractionResult = {
  pageCount: 2,
  pages: [
    {
      page: 1,
      method: "text",
      status: "text",
      text: "First page",
      chars: 10,
      truncated: false,
      imageCoverage: 0,
      invisibleTextLength: 0,
    },
    {
      page: 2,
      method: "none",
      status: "needs_vision",
      text: "",
      chars: 0,
      truncated: false,
      imageCoverage: 0.95,
      invisibleTextLength: 0,
    },
  ],
  text: "First page",
  summary: {
    totalPages: 2,
    selectedPages: 2,
    textPages: 1,
    emptyPages: 0,
    needsVisionPages: 1,
    truncatedPages: 0,
    extractedChars: 10,
    maxChars: 200_000,
    truncated: false,
    rangeClamped: false,
    inspectionSkipped: false,
  },
};

type FetchPdfTool = ReturnType<typeof createFetchPdfTool>;

function referenceMessage(attachment: Record<string, unknown>) {
  return {
    type: "human",
    content: [
      { type: "text", text: "Read the document" },
      {
        type: "text",
        text:
          `[[CHAT_ATTACHMENTS]]` +
          JSON.stringify({
            attachments: [attachment],
            hint: "The attachment is a PDF. Use fetch_pdf.",
          }) +
          `[[/CHAT_ATTACHMENTS]]`,
      },
    ],
  };
}

function selectionMessage(
  attachment: Record<string, unknown>,
  overrides: Record<string, unknown> = {},
) {
  return {
    type: "tool",
    name: "fetch_pdf",
    tool_call_id: "call_selection",
    content: JSON.stringify({
      ok: false,
      kind: "pdf",
      status: "page_selection_required",
      reason: "file_size",
      sizeBytes: LARGE_PDF_SIZE,
      maxFileBytes: 5 * 1024 * 1024,
      maxPages: 50,
      attachmentId: attachment.id,
      fetchUrl: attachment.fetchUrl,
      filename: attachment.filename,
      message: "Ask the user for a page range.",
      ...overrides,
    }),
  };
}

function humanMessage(content = "1-2") {
  return { type: "human", content };
}

function createFakeReader(options: {
  buffer?: Buffer;
  contentType?: string;
  resolveError?: Error;
  downloadError?: Error;
} = {}) {
  const buffer = options.buffer ?? PDF_BYTES;
  const contentType = options.contentType ?? "application/pdf";

  const resolve = vi.fn((input: string) => {
    if (options.resolveError) {
      throw options.resolveError;
    }
    return new URL(input, ALLOWED_ORIGIN);
  });

  const download = vi.fn(async (_url: URL, downloadOptions: DownloadOptions) => {
    if (options.downloadError) {
      throw options.downloadError;
    }
    downloadOptions.validateContentType?.(contentType);
    downloadOptions.validate(buffer, contentType);
    return { buffer, contentType };
  });

  return {
    reader: { resolve, download } as AttachmentReader,
    resolve,
    download,
  };
}

function createFakeExtractor(result: PdfExtractionResult = EXTRACTION_RESULT) {
  const extractPdf = vi.fn(async () => result);
  return {
    extractPdf: extractPdf as unknown as PdfExtractor,
    mock: extractPdf,
  };
}

function createTool(options: {
  reader?: AttachmentReader;
  extractPdf?: PdfExtractor;
} = {}): FetchPdfTool {
  const reader = options.reader ?? createFakeReader().reader;
  const extractPdf = options.extractPdf ?? createFakeExtractor().extractPdf;

  return createFetchPdfTool({
    attachments: reader,
    extractPdf,
  });
}

function invoke(
  tool: FetchPdfTool,
  input: FetchPdfInput,
  messages: unknown[] = [],
) {
  return tool.invoke(input, { state: { messages } } as never);
}

describe("createFetchPdfTool", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exposes a JSON schema that can be bound to a model", () => {
    const schema = toJsonSchema(createTool().schema);

    expect(schema).toMatchObject({ type: "object" });
  });

  it("extracts a PDF by attachmentId", async () => {
    const { reader, resolve } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { attachmentId: PDF_ID }, [
      referenceMessage(PDF_ATTACHMENT),
    ]);

    expect(result).toMatchObject({
      ok: true,
      kind: "pdf",
      filename: "report.pdf",
      pageCount: 2,
      text: "First page",
      bytes: PDF_BYTES.length,
      mimeType: "application/pdf",
    });
    expect(resolve).toHaveBeenCalledWith(PDF_ATTACHMENT.fetchUrl, {
      toolName: "fetch_pdf",
    });
    expect(mock).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ maxPages: 50, maxChars: 200_000 }),
    );
  });

  it("extracts a PDF by fetchUrl without a reference block", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({ ok: true, kind: "pdf" });
  });

  it("accepts url as an alias for fetchUrl", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { url: PDF_ATTACHMENT.url });

    expect(result).toMatchObject({ ok: true, kind: "pdf" });
  });

  it("preserves needs_vision pages in the result", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: true,
      pages: [
        { page: 1, status: "text" },
        { page: 2, status: "needs_vision" },
      ],
      summary: { needsVisionPages: 1 },
    });
  });

  it("does not download a large attachment without a pageRange", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { attachmentId: PDF_ID }, [
      referenceMessage(LARGE_PDF_ATTACHMENT),
    ]);

    expect(result).toMatchObject({
      ok: false,
      kind: "pdf",
      status: "page_selection_required",
      reason: "file_size",
      sizeBytes: LARGE_PDF_SIZE,
      maxFileBytes: 5 * 1024 * 1024,
      maxPages: 50,
      attachmentId: PDF_ID,
      filename: "report.pdf",
      fetchUrl: `${ALLOWED_ORIGIN}/api/files/${PDF_ID}`,
    });
    expect(download).not.toHaveBeenCalled();
    expect(mock).not.toHaveBeenCalled();
  });

  it("downloads a large attachment when a pageRange is provided", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(
      tool,
      { attachmentId: PDF_ID, pageRange: "1-2" },
      [referenceMessage(LARGE_PDF_ATTACHMENT)],
    );

    expect(result).toMatchObject({ ok: true, kind: "pdf" });
    expect(download).toHaveBeenCalledOnce();
    expect(mock).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ pages: [1, 2] }),
    );
  });

  it("blocks a pageRange without a human reply after selection", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(
      tool,
      { attachmentId: PDF_ID, pageRange: "1-2" },
      [
        referenceMessage(LARGE_PDF_ATTACHMENT),
        selectionMessage(LARGE_PDF_ATTACHMENT),
      ],
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: "USER_CONFIRMATION_REQUIRED" },
    });
    expect(download).not.toHaveBeenCalled();
    expect(mock).not.toHaveBeenCalled();
  });

  it("allows a pageRange after a human reply to the selection request", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(
      tool,
      { attachmentId: PDF_ID, pageRange: "1-2" },
      [
        referenceMessage(LARGE_PDF_ATTACHMENT),
        selectionMessage(LARGE_PDF_ATTACHMENT),
        humanMessage("1-2"),
      ],
    );

    expect(result).toMatchObject({ ok: true, kind: "pdf" });
    expect(download).toHaveBeenCalledOnce();
    expect(mock).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ pages: [1, 2] }),
    );
  });

  it("blocks a pageRange when only an AI message follows the selection", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(
      tool,
      { attachmentId: PDF_ID, pageRange: "1-2" },
      [
        referenceMessage(LARGE_PDF_ATTACHMENT),
        selectionMessage(LARGE_PDF_ATTACHMENT),
        { type: "ai", content: "Which pages would you like?" },
      ],
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: "USER_CONFIRMATION_REQUIRED" },
    });
  });

  it("does not block a selection request for another attachment", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(
      tool,
      { attachmentId: PDF_ID, pageRange: "1-2" },
      [
        referenceMessage(LARGE_PDF_ATTACHMENT),
        selectionMessage(OTHER_PDF_ATTACHMENT),
      ],
    );

    expect(result).toMatchObject({ ok: true, kind: "pdf" });
    expect(download).toHaveBeenCalledOnce();
  });

  it("detects a selection result in text content blocks", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });
    const selection = selectionMessage(LARGE_PDF_ATTACHMENT);

    const result = await invoke(
      tool,
      { attachmentId: PDF_ID, pageRange: "1-2" },
      [
        referenceMessage(LARGE_PDF_ATTACHMENT),
        {
          ...selection,
          content: [{ type: "text", text: selection.content }],
        },
      ],
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: "USER_CONFIRMATION_REQUIRED" },
    });
  });

  it("blocks a pageRange-only call without a human reply", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { pageRange: "1-2" }, [
      selectionMessage(LARGE_PDF_ATTACHMENT),
    ]);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "USER_CONFIRMATION_REQUIRED" },
    });
  });

  it("reuses the attachment from a selection result for a pageRange-only call", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { pageRange: "1-2" }, [
      selectionMessage(LARGE_PDF_ATTACHMENT),
      humanMessage("1-2"),
    ]);

    expect(result).toMatchObject({ ok: true, kind: "pdf" });
    expect(download).toHaveBeenCalledOnce();
    expect(mock).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ pages: [1, 2] }),
    );
  });

  it("requires a reference when pageRange has no selection result", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { pageRange: "1-2" });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "ATTACHMENT_NOT_FOUND" },
    });
    expect(download).not.toHaveBeenCalled();
  });

  it("parses and forwards pageRange", async () => {
    const { reader } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    await invoke(tool, {
      fetchUrl: PDF_ATTACHMENT.fetchUrl,
      pageRange: "1-3, 6",
    });

    expect(mock).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({ pages: [1, 2, 3, 6] }),
    );
  });

  it("rejects an invalid pageRange before downloading", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, {
      fetchUrl: PDF_ATTACHMENT.fetchUrl,
      pageRange: "5-3",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(download).not.toHaveBeenCalled();
  });

  it("marks parser-clamped ranges in the summary", async () => {
    const { reader } = createFakeReader();
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, {
      fetchUrl: PDF_ATTACHMENT.fetchUrl,
      pageRange: "1-100",
    });

    expect(result).toMatchObject({
      ok: true,
      summary: { rangeClamped: true },
    });
    expect(mock).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.objectContaining({
        pages: Array.from({ length: 50 }, (_, index) => index + 1),
      }),
    );
  });

  it("returns a page-count selection request for large documents", async () => {
    const { reader } = createFakeReader();
    const extractPdf = vi
      .fn()
      .mockRejectedValue(new PdfPageSelectionRequiredError(120, 50));
    const tool = createTool({
      reader,
      extractPdf: extractPdf as unknown as PdfExtractor,
    });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      kind: "pdf",
      status: "page_selection_required",
      reason: "page_count",
      pageCount: 120,
      maxPages: 50,
      sizeBytes: PDF_BYTES.length,
      fetchUrl: PDF_ATTACHMENT.fetchUrl,
    });
  });

  it("maps invalid page ranges from extraction", async () => {
    const { reader } = createFakeReader();
    const extractPdf = vi
      .fn()
      .mockRejectedValue(
        new PdfInvalidPageRangeError(3, "None of the requested pages exist."),
      );
    const tool = createTool({
      reader,
      extractPdf: extractPdf as unknown as PdfExtractor,
    });

    const result = await invoke(tool, {
      fetchUrl: PDF_ATTACHMENT.fetchUrl,
      pageRange: "99-100",
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_PAGE_RANGE" },
    });
  });

  it("passes inspectionSkipped through", async () => {
    const { reader } = createFakeReader();
    const { extractPdf } = createFakeExtractor({
      ...EXTRACTION_RESULT,
      summary: { ...EXTRACTION_RESULT.summary, inspectionSkipped: true },
    });
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, {
      fetchUrl: PDF_ATTACHMENT.fetchUrl,
      pageRange: "1-2",
    });

    expect(result).toMatchObject({
      ok: true,
      summary: { inspectionSkipped: true },
    });
  });

  it("returns ATTACHMENT_NOT_FOUND for a missing id", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { attachmentId: PDF_ID });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "ATTACHMENT_NOT_FOUND" },
    });
    expect(download).not.toHaveBeenCalled();
  });

  it("rejects a non-PDF attachment", async () => {
    const { reader, download } = createFakeReader();
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { attachmentId: IMAGE_ID }, [
      referenceMessage(IMAGE_ATTACHMENT),
    ]);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_TYPE" },
    });
    expect(download).not.toHaveBeenCalled();
  });

  it("rejects an unsupported Content-Type", async () => {
    const { reader } = createFakeReader({
      contentType: "application/octet-stream",
    });
    const { extractPdf, mock } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_TYPE" },
    });
    expect(mock).not.toHaveBeenCalled();
  });

  it("rejects bytes without the PDF signature", async () => {
    const { reader } = createFakeReader({
      buffer: Buffer.from("%NOTAPDF"),
    });
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_TYPE" },
    });
  });

  it("returns TOO_LARGE when the downloader rejects the size", async () => {
    const { reader } = createFakeReader({
      downloadError: new AttachmentError("TOO_LARGE", "Attachment is too large."),
    });
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "TOO_LARGE" },
    });
  });

  it("returns NOT_FOUND for a 404 response", async () => {
    const { reader } = createFakeReader({
      downloadError: new AttachmentError("NOT_FOUND", "Attachment not found."),
    });
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("returns DOWNLOAD_FAILED when the file cannot be fetched", async () => {
    const { reader } = createFakeReader({
      downloadError: new AttachmentError(
        "DOWNLOAD_FAILED",
        "Attachment could not be downloaded.",
      ),
    });
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "DOWNLOAD_FAILED" },
    });
  });

  it("returns URL_NOT_ALLOWED for a foreign origin", async () => {
    const { reader, download } = createFakeReader({
      resolveError: new AttachmentError(
        "URL_NOT_ALLOWED",
        "Attachment URL is not allowed.",
      ),
    });
    const { extractPdf } = createFakeExtractor();
    const tool = createTool({ reader, extractPdf });

    const result = await invoke(tool, {
      fetchUrl: `http://evil.example/api/files/${PDF_ID}`,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "URL_NOT_ALLOWED" },
    });
    expect(download).not.toHaveBeenCalled();
  });

  it.each([
    ["ENCRYPTED", "The PDF is password protected."],
    ["TIMEOUT", "Parsing timed out."],
    ["CORRUPTED", "Corrupt PDF."],
    ["EXTRACTION_FAILED", "Extraction failed."],
  ] as const)("maps %s extraction errors", async (code, message) => {
    const { reader } = createFakeReader();
    const extractPdf = vi
      .fn()
      .mockRejectedValue(new PdfExtractionError(code, message));
    const tool = createTool({
      reader,
      extractPdf: extractPdf as unknown as PdfExtractor,
    });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code, message },
    });
  });

  it("returns INTERNAL_ERROR for unexpected failures", async () => {
    const { reader } = createFakeReader();
    const extractPdf = vi.fn().mockRejectedValue(new Error("boom"));
    const tool = createTool({
      reader,
      extractPdf: extractPdf as unknown as PdfExtractor,
    });

    const result = await invoke(tool, { fetchUrl: PDF_ATTACHMENT.fetchUrl });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    });
  });
});
