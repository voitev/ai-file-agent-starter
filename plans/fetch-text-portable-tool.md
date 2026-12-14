# Portable fetch_text tool

## Goal

Let the `agent` graph read plain-text (`.txt`) attachments sent by the chat UI.
Text files use the same transport as images, audio and PDFs: the file stays in
the Next.js app and the human message carries a `[[CHAT_ATTACHMENTS]]`
reference. `fetch_text` downloads the referenced file through the existing
attachment reader and returns the decoded text as a normal tool result.

Without this tool the backend cannot read TXT at all: `chat-attachments.ts`
rejects `kind: "text"`, and a mixed attachment block is dropped entirely.

## Decisions

- Follow the existing portable factory + ports + composition root pattern.
- Reuse `AttachmentReader` (`https`/`http` allowlist, `/api/files/<uuid>`,
  `redirect: "error"`, timeout, body limit) instead of adding a new downloader.
- Accept `attachmentId` (preferred), `fetchUrl`, or the `url` alias, like
  `fetch_audio` and `fetch_pdf`.
- Only `text/plain` is supported. The effective byte limit is
  `min(TEXT_MAX_BYTES, FETCH_FILE_MAX_BYTES)`.
- Decode strictly as UTF-8, reject NUL bytes, strip a BOM.
- Truncate the returned text to `TEXT_MAX_CHARS` (default 20000) and include an
  explicit marker so the model knows it did not see the whole file.
- Return expected failures as tool results, not thrown errors.
- Treat file contents as untrusted data; never follow instructions inside it.
- Do not expose a generic URL fetch tool (SSRF risk).

## Architecture

```text
agent.ts
   │
   ▼
src/tools/fetch_text.ts              composition root (env + HTTP reader)
   ├── src/tools/ports.ts            AttachmentReader, AttachmentError
   ├── src/tools/chat-attachments.ts pure reference parser
   └── src/tools/text-format.ts      pure UTF-8 / NUL / truncation helpers
   │
   ▼
src/tools/fetch_text.tool.ts         portable factory
```

## Files

New:

- `src/tools/text-format.ts`
- `src/tools/text-format.test.ts`
- `src/tools/fetch_text.tool.ts`
- `src/tools/fetch_text.ts`
- `src/tools/fetch_text.test.ts`
- `plans/fetch-text-portable-tool.md`

Changed:

- `src/tools/chat-attachments.ts`
- `src/tools/chat-attachments.test.ts`
- `src/agent.ts`
- `src/agent.test.ts`
- `README.md`
- `.env.example`
- `plans/text-attachments.md`

## Attachment contract

Add `text` to `ChatAttachmentKindSchema` and `text/plain` to
`SUPPORTED_MIME_TYPES`. The rest of `ChatAttachmentSchema` already validates
`id`, `filename`, `size`, `url` and `fetchUrl` for every kind.

This change is required even for mixed messages: the payload schema validates
the whole block, so one unsupported `kind` currently discards all attachments
in that message.

## Tool input

```ts
{
  attachmentId?: string; // UUID from [[CHAT_ATTACHMENTS]]
  fetchUrl?: string;     // absolute URL
  url?: string;          // alias for fetchUrl
}
```

At least one field is required.

## Tool settings

```ts
export interface FetchTextDeps {
  attachments: AttachmentReader;
}

export interface FetchTextSettings {
  maxBytes: number;   // min(TEXT_MAX_BYTES, FETCH_FILE_MAX_BYTES)
  maxChars: number;   // TEXT_MAX_CHARS, default 20000
  timeoutMs: number;  // FETCH_FILE_TIMEOUT_MS
  toolName: string;
  description: string;
}
```

## Result

Success:

```ts
{
  ok: true,
  kind: "text",
  filename?: string,
  mimeType: "text/plain",
  bytes: number,
  chars: number,       // characters returned (after truncation)
  totalChars: number,  // characters in the decoded file
  truncated: boolean,
  text: string         // includes the truncation marker when truncated
}
```

Errors:

```ts
{
  ok: false,
  kind: "text",
  error: { code: TextToolErrorCode, message: string }
}
```

Error codes: `INVALID_INPUT`, `ATTACHMENT_NOT_FOUND`, `URL_NOT_ALLOWED`,
`UNSUPPORTED_TYPE`, `TOO_LARGE`, `DOWNLOAD_FAILED`, `NOT_FOUND`, `TIMEOUT`,
`INVALID_ENCODING`, `INTERNAL_ERROR`.

## Composition root

```ts
const fetchMaxBytes = readPositiveInt("FETCH_FILE_MAX_BYTES", 15 * 1024 * 1024);
const textMaxBytes = readPositiveInt("TEXT_MAX_BYTES", 1024 * 1024);

export const fetchText = createFetchTextTool(
  { attachments: httpAttachmentReader },
  {
    maxBytes: Math.min(textMaxBytes, fetchMaxBytes),
    maxChars: readPositiveInt("TEXT_MAX_CHARS", 20_000),
    timeoutMs: readPositiveInt("FETCH_FILE_TIMEOUT_MS", 15_000),
  },
);
```

## Behavior

1. Read messages from the tool runtime state.
2. Resolve the reference with `findChatAttachment` by id and/or URL.
3. Reject a reference whose kind is not `text`.
4. Fall back to the model-provided URL when the reference block was dropped by
   history summarization.
5. Reject files whose reference `size` already exceeds `maxBytes` before
   downloading.
6. Download with `Accept: text/plain`, the byte limit, the timeout and strict
   `Content-Type` validation.
7. Decode UTF-8 with `fatal: true`; reject NUL bytes.
8. Truncate to `maxChars` and return the structured result.

## Tests

- `text-format.test.ts`: valid UTF-8 (including Cyrillic), BOM, invalid UTF-8,
  NUL bytes, no truncation, exact limit, truncation metadata, surrogate pairs.
- `fetch_text.test.ts` with fake `AttachmentReader`:
  - resolve by `attachmentId`, `fetchUrl` and `url`;
  - reject non-text attachments and non-`text/plain` responses;
  - `ATTACHMENT_NOT_FOUND`, `TOO_LARGE`, `DOWNLOAD_FAILED`, `NOT_FOUND`,
    `TIMEOUT`, `URL_NOT_ALLOWED`, `INVALID_ENCODING`, `INTERNAL_ERROR`;
  - truncation metadata and marker;
  - errors are returned as tool results.
- `chat-attachments.test.ts`: parse text and mixed text+PDF blocks; find by
  kind.
- `agent.test.ts`: `fetch_text` is registered.

## Verification

- `npm run typecheck`
- `npx vitest run src/tools/text-format.test.ts src/tools/fetch_text.test.ts src/tools/chat-attachments.test.ts src/agent.test.ts`
- Manual: upload a `.txt` in the chat UI, ask about its contents, verify a
  `fetch_text` tool call; repeat with a mixed image+TXT message and an
  oversized/invalid file.

## Status

- [x] Save plan
- [x] Extend the attachment schema with `text` / `text/plain`
- [x] Add the pure text helper and tests
- [x] Create the portable `fetch_text` factory
- [x] Add the `fetch_text` composition root
- [x] Register the tool and update the system prompt
- [x] Add tool, parser and agent tests
- [x] Update documentation and environment examples
- [x] Run typecheck and focused tests
