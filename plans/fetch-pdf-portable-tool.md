# Portable fetch_pdf tool

## Goal

Bring `fetch_pdf` to the same portable factory + ports + composition root
pattern as `fetch_image` and `fetch_audio`, without changing its agent-facing
behavior.

## Decisions

- `fetch_pdf` keeps its input schema, result shapes, error codes and
  `USER_CONFIRMATION_REQUIRED` behavior.
- The tool receives an `AttachmentReader` and a `PdfExtractor` through ports.
- Environment variables are read only in the composition root.
- `extractPdfText` stays the unpdf adapter behind the `PdfExtractor` port.
- Pure helpers move to `src/tools/` so the portable tool does not import from
  `src/lib/` or `src/services/`.
- Existing agent imports (`./tools/fetch_pdf.js`) remain unchanged.

## Architecture

```text
agent.ts
   │
   ▼
src/tools/fetch_pdf.ts            composition root
   ├── src/tools/ports.ts              AttachmentReader, PdfExtractor, errors
   ├── src/tools/page-range.ts         pure pageRange parser
   ├── src/tools/pdf-format.ts         pure PDF signature check
   ├── src/tools/chat-attachments.ts   pure attachment reference parser
   └── src/services/pdf-extraction.ts  unpdf adapter
   │
   ▼
src/tools/fetch_pdf.tool.ts       portable factory
```

## Files

New:

- `src/tools/fetch_pdf.tool.ts`

Moved:

- `src/lib/page-range.ts` → `src/tools/page-range.ts`
- `src/lib/page-range.test.ts` → `src/tools/page-range.test.ts`
- `src/lib/pdf-format.ts` → `src/tools/pdf-format.ts`
- `src/lib/pdf-format.test.ts` → `src/tools/pdf-format.test.ts`

Changed:

- `src/tools/ports.ts`
- `src/tools/fetch_pdf.ts`
- `src/tools/fetch_pdf.test.ts`
- `src/services/pdf-extraction.ts`
- `README.md`
- `.opencode/skills/agent-tools-design/SKILL.md`
- `plans/fetch-image-portable-tool.md`

## Ports

Add to `src/tools/ports.ts`:

- `PdfPageStatus`;
- `PdfPageResult`;
- `PdfExtractionSummary`;
- `PdfExtractionResult`;
- `PdfExtractOptions`;
- `PdfExtractor`;
- `PdfExtractionErrorCode`;
- `PdfExtractionError`;
- `PdfPageSelectionRequiredError`;
- `PdfInvalidPageRangeError`.

`services/pdf-extraction.ts` imports and re-exports these contracts so existing
imports keep working. `UnpdfLoader` and `loadUnpdf` remain service-only.

## Tool settings

```ts
export interface FetchPdfDeps {
  attachments: AttachmentReader;
  extractPdf: PdfExtractor;
}

export interface FetchPdfSettings {
  maxBytes: number; // min(PDF_MAX_BYTES, FETCH_FILE_MAX_BYTES)
  timeoutMs: number;
  largeFileBytes: number;
  maxPages: number;
  maxChars: number;
  extractionTimeoutMs: number;
  toolName: string;
  description: string;
}
```

## Composition root

```ts
const fetchMaxBytes = readPositiveInt("FETCH_FILE_MAX_BYTES", 15 * 1024 * 1024);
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
```

## Behavior preservation

- Tool name and description unchanged.
- Input schema unchanged.
- Success, error and page-selection result shapes unchanged.
- Error codes and messages unchanged.
- Limits unchanged:
  - effective download limit `min(25 MB, 15 MB)`;
  - large-file page-selection threshold 5 MB;
  - 50 pages per request;
  - 200000 extracted characters;
  - 30 s extraction timeout;
  - 15 s download timeout.
- `USER_CONFIRMATION_REQUIRED` guard unchanged.
- Lazy `unpdf` import unchanged.
- Agent imports unchanged.

## Tests

- Rewrite `fetch_pdf.test.ts` with fake `AttachmentReader` and `PdfExtractor`.
- Keep coverage for:
  - extraction by `attachmentId`, `fetchUrl` and `url`;
  - `needs_vision` and `inspectionSkipped`;
  - large-file page selection with and without `pageRange`;
  - confirmation guard for page ranges;
  - page-range-only attachment reuse;
  - page-range parsing and clamping;
  - missing attachment, non-PDF attachment, unsupported content type,
    missing PDF signature;
  - `TOO_LARGE`, `NOT_FOUND`, `DOWNLOAD_FAILED`, `URL_NOT_ALLOWED`;
  - extraction selection and error mappings;
  - `INTERNAL_ERROR`;
  - tool JSON schema.
- Keep `pdf-extraction.test.ts` as adapter tests.
- Move helper tests with their modules.

## Verification

- `npm run typecheck`
- `npm test`

## Status

- [x] Save plan
- [x] Add PDF ports and error contracts
- [x] Move pure helper modules
- [x] Create portable `fetch_pdf` factory
- [x] Add `fetch_pdf` composition root
- [x] Rewrite `fetch_pdf` tests
- [x] Update documentation
- [x] Run typecheck and tests
