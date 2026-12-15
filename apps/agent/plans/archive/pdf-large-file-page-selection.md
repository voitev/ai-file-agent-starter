# PDF Large-File Page Selection — Implementation Plan

> **Status:** Implemented, including the user-confirmation guard. Automated tests, LangGraph Dev
> startup and API-level E2E passed.
> **Scope:** handle large PDF attachments by asking for a page range before/while extracting text.
> **Builds on:** `plans/pdf-reader-phase-1.md` (text-only `fetch_pdf`).

## Locked decisions

1. Use both signals:
   - `attachment.size` from `[[CHAT_ATTACHMENTS]]` **before download** (`PDF_LARGE_FILE_BYTES`);
   - `pdf.numPages` **after opening** (`PDF_MAX_PAGES`).
2. `PDF_LARGE_FILE_BYTES` defaults to `5242880` (5 MB).
3. The model-facing page selector is a string: `pageRange: "1-10,20-25"`.
4. If the requested range selects more than `PDF_MAX_PAGES` pages, keep the first
   `PDF_MAX_PAGES` pages and return `summary.rangeClamped: true`.
5. Accept a second download for the rare "small file, many pages" case. No cache.
6. For large PDFs (more than `PDF_MAX_PAGES` pages), skip `inspectPages` for the selected
   pages; return `text` / `empty` and `summary.inspectionSkipped: true`.
7. No HITL interrupt. The tool returns `status: "page_selection_required"`; the agent asks
   the user in chat. This preserves the existing frontend contract.
8. No storage writes and no new dependencies.
9. A `pageRange` call is allowed only after the user has replied to a `page_selection_required`
   result. Same-run automatic chunking is rejected with `USER_CONFIRMATION_REQUIRED`.

## Flow

```text
fetch_pdf(input)
  |
  +-- resolve attachment metadata (no download)
  |     |
  |     +-- non-pdf kind -> UNSUPPORTED_TYPE
  |     +-- missing attachmentId and no URL -> ATTACHMENT_NOT_FOUND
  |     +-- pageRange provided -> parse it now (INVALID_INPUT on bad syntax)
  |     |
  |     +-- size > PDF_LARGE_FILE_BYTES and no pageRange
  |           -> page_selection_required (reason=file_size); no download
  |
  +-- download + validate (%PDF-, application/pdf, caps)
  |
  +-- extractPdfText(buffer, { pages?, maxPages, maxChars, timeoutMs })
        |
        +-- open PDF, read numPages
        +-- no pages and numPages > PDF_MAX_PAGES
        |     -> page_selection_required (reason=page_count)
        |
        +-- normalize selection: dedupe, sort, clamp to pageCount, clamp to N
        +-- extract only selected pages via page.getTextContent()
        +-- if numPages <= N: run inspectPages for text/needs_vision
        +-- if numPages > N: skip inspectPages, return text/empty
        +-- apply PDF_MAX_CHARS across selected pages
        +-- return selected pages + summary flags
```

## Output contract

### Selection required

```ts
{
  ok: false,
  kind: "pdf",
  status: "page_selection_required",
  reason: "file_size" | "page_count",
  sizeBytes: number,
  maxFileBytes: number,
  pageCount?: number,        // only when reason is page_count
  maxPages: number,
  attachmentId?: string,
  fetchUrl: string,
  filename?: string,
  message: string
}
```

### Success additions

```ts
summary: {
  // existing fields...
  selectedPages: number;
  rangeClamped: boolean;
  inspectionSkipped: boolean;
}
```

### New error code

- `INVALID_PAGE_RANGE` — requested pages are outside the document or otherwise unusable.
- `USER_CONFIRMATION_REQUIRED` — `pageRange` was supplied after a selection request but before a
  new human message; the file is not downloaded.

## File map

```text
src/
  lib/
    page-range.ts              # new: parse "1-10,20-25", clamp to N
    page-range.test.ts         # new
  services/
    pdf-extraction.ts          # per-page extraction, selection, inspection skip
    pdf-extraction.test.ts     # update fakes and tests
  tools/
    fetch_pdf.ts               # pre-download size check, pageRange, selection result
    fetch_pdf.test.ts          # update mocks and add selection tests
  agent.ts                     # prompt rules for page_selection_required
.env.example                   # PDF_LARGE_FILE_BYTES
README.md                      # behavior, limits, limitations
plans/pdf-large-file-page-selection.md
```

## Task checklist

### 1. Page range parser

- [x] **1.1** Add `src/lib/page-range.ts` with `parsePageRange(input, maxPages)`.
- [x] **1.2** Support `n`, `a-b`, comma-separated ranges, whitespace, duplicates, overlapping ranges.
- [x] **1.3** Limit input length, interval count, and expansion to `maxPages`; return `{ pages, clamped }`.
- [x] **1.4** Reject zero, reversed ranges, malformed parts, and huge/non-safe numbers.
- [x] **1.5** Add tests for valid, overlapping, clamped, invalid, and oversized inputs.

### 2. Extraction service

- [x] **2.1** Add `pages?: number[]` to `ExtractPdfTextOptions`.
- [x] **2.2** Add `PdfPageSelectionRequiredError(pageCount, maxPages)`.
- [x] **2.3** Add `PdfInvalidPageRangeError(pageCount, message)`.
- [x] **2.4** Open the proxy once; read `numPages`; throw selection-required when no pages and `numPages > maxPages`.
- [x] **2.5** Normalize the selection: dedupe, sort, filter to `1..numPages`, clamp to `maxPages`, report `rangeClamped`.
- [x] **2.6** Replace `extractText(pdf)` with per-page `pdf.getPage(n).getTextContent()` and unpdf-compatible text assembly.
- [x] **2.7** Run `inspectPages` only when `numPages <= maxPages`; otherwise set `inspectionSkipped: true`.
- [x] **2.8** Classify selected pages: `text` when text exists; `needs_vision`/`empty` when inspection ran; `empty` when inspection was skipped.
- [x] **2.9** Apply `PDF_MAX_CHARS` across selected pages only; keep `truncated` flags.
- [x] **2.10** Keep timeout handling per page and `loadingTask.destroy()` in `finally`.
- [x] **2.11** Return `selectedPages`, `rangeClamped`, `inspectionSkipped` in the result.
- [x] **2.12** Update unit tests and the real fixture test for per-page extraction.

### 3. `fetch_pdf` tool

- [x] **3.1** Add `pageRange?: string` to the input schema (max 200 chars).
- [x] **3.2** Resolve attachment metadata first; reject non-PDF and missing references.
- [x] **3.3** Parse `pageRange` before download; map parser failures to `INVALID_INPUT`.
- [x] **3.4** If `attachment.size > PDF_LARGE_FILE_BYTES` and no `pageRange`, return `page_selection_required` without downloading.
- [x] **3.5** Download with the existing shared downloader and limits.
- [x] **3.6** Call `extractPdfText` with parsed pages; map selection-required and invalid-range errors.
- [x] **3.7** Add the selection result schema and `INVALID_PAGE_RANGE` error code.
- [x] **3.8** Add `selectedPages`, `rangeClamped`, `inspectionSkipped` to the success schema.
- [x] **3.9** Include `attachmentId`, `fetchUrl`, `filename`, `sizeBytes`, `maxFileBytes`, and `maxPages` in the selection result.
- [x] **3.10** Update the tool description.
- [x] **3.11** Add tests for pre-download selection, page-count selection, pageRange pass-through, clamping, invalid ranges, and no download on the size path.

### 4. Agent and docs

- [x] **4.1** Update the `agent` prompt: on `page_selection_required`, ask for a page range or skip; do not retry automatically.
- [x] **4.2** Add `PDF_LARGE_FILE_BYTES` to `.env.example`.
- [x] **4.3** Update README: behavior, env table, limits, `pageRange`, `rangeClamped`, `inspectionSkipped`.
- [x] **4.4** Update known limitations: second download for small-but-many-pages; no `needs_vision` for selected pages of large PDFs.

### 5. Verification

- [x] **5.1** `npm run typecheck`.
- [x] **5.2** `npm test`.
- [x] **5.3** LangGraph Dev loads all graphs and `/ok` returns 200.
- [x] **5.4** API E2E: size-triggered selection (temporarily set `PDF_LARGE_FILE_BYTES=1`), then a second call with `pageRange` succeeds with one download.
- [x] **5.5** API E2E: page-count-triggered selection with `PDF_MAX_PAGES` lower than the fixture page count (if a multi-page fixture is available).
- [x] **5.6** Regression: text PDF without `pageRange` still works; image/audio/HITL unchanged.
- [x] **5.7** Check logs: no PDF text or secrets logged.

### 6. User-confirmation guard

- [x] **6.1** Add `USER_CONFIRMATION_REQUIRED` to the tool error codes.
- [x] **6.2** Find the latest matching `page_selection_required` tool result in `runtime.state.messages`.
- [x] **6.3** Block `pageRange` when no human message follows that selection result; do not download.
- [x] **6.4** Keep initial user-supplied `pageRange` working when there is no prior selection request.
- [x] **6.5** Update the agent prompt and tool description: never split the PDF into chunks.
- [x] **6.6** Add tests for blocked/allowed calls, AI-only messages, other attachments, and content blocks.
- [x] **6.7** Allow a `pageRange`-only follow-up by reusing the attachment from the latest
      `page_selection_required` result.
- [x] **6.8** Add tests for pageRange-only reuse and missing-reference errors.

#### Verification notes (actual runs)

- `npm test`: 10 test files, 151 tests passing.
- `npm run typecheck`: passing.
- LangGraph Dev loaded `agent`, `vocabulary-hitl`, and `image-generator`; `/ok` returned 200.
- Size-triggered E2E with `PDF_LARGE_FILE_BYTES=1`:
  - first call returned `status: "page_selection_required"`, `reason: "file_size"`, and made
    **no** request to `/api/files/<uuid>`;
  - second call with `pageRange: "1"` downloaded the file once and returned
    `{"ok":true,"pageCount":1,"pages":[{"page":1,"status":"text","text":"Dummy PDF file"}]}`.
- Page-count-triggered E2E with `PDF_MAX_PAGES=1` and a generated 2-page PDF:
  - first call returned `status: "page_selection_required"`, `reason: "page_count"`,
    `pageCount: 2`, `maxPages: 1`;
  - second call with `pageRange: "1"` returned only page 1 and
    `summary.inspectionSkipped: true`.
- Regression: text PDF without `pageRange` (small file, small page count) still extracts all pages;
  image/audio/HITL code was not changed.
- Guard unit tests cover: same-run `pageRange` blocked, human reply allowed, AI-only message
  blocked, selection for another attachment not blocked, and text-block tool content.
- A `pageRange`-only follow-up reuses the attachment from the latest selection result; tests cover
  both the allowed and missing-reference cases.
- Threaded E2E (`/threads/<id>/runs/wait`): run 1 returned `page_count` selection for a 2-page PDF
  with `PDF_MAX_PAGES=1`; run 2 with only "Read page 1." reused the selection result, passed the
  guard and returned page 1 with `inspectionSkipped: true`.
- `.env` values are read at module import; restart `npm run dev` after changing PDF limits.
- Server logs contained only page counts and byte sizes, not PDF text or secrets.

## Acceptance criteria

- A PDF whose attachment `size` exceeds `PDF_LARGE_FILE_BYTES` and has no `pageRange` is not downloaded; the tool returns `page_selection_required` with `reason: "file_size"`.
- A PDF with more than `PDF_MAX_PAGES` pages and no `pageRange` returns `page_selection_required` with `reason: "page_count"` and `pageCount`.
- A second call with `pageRange: "1-10"` downloads once and extracts only pages 1–10.
- A `pageRange` call made after `page_selection_required` but before a new human message returns
  `USER_CONFIRMATION_REQUIRED` and does not download the file.
- Selecting more than `PDF_MAX_PAGES` pages keeps the first N and sets `summary.rangeClamped: true`.
- Pages beyond the document are clamped (or rejected when no valid page remains).
- Large PDFs skip `inspectPages` and report `summary.inspectionSkipped: true`.
- Small PDFs keep the current `needs_vision` classification.
- `PDF_MAX_CHARS` still truncates the selected text with explicit flags.
- Existing image/audio/HITL behavior is unchanged.
- `npm test` and `npm run typecheck` pass.

## Out of scope

- HITL page picker.
- Caching downloaded bytes across calls.
- PDF page labels (physical page numbers only).
- OCR/vision for `needs_vision` pages.
- Changes to other graphs.
- Frontend changes.
