# TXT Attachments (Local Development)

Plain text files use the same attachment pipeline as images, audio, and PDFs: the file is
uploaded to the Next.js app, stored locally, and referenced from the LangGraph message. A local
agent tool (`fetch_text`, implemented in `deep-agent-server`) downloads the referenced
URL and returns the text to the model. The chat UI never reads the file content itself.

Images, PDFs, and TXT share one attach button (`Paperclip`) and one file picker filtered to
`image/jpeg,image/png,image/webp,application/pdf,.txt,text/plain`; the `kind` is still detected
on the server. Audio keeps its own mic button.

## Architecture

```
Browser
  └─ Attach files button (shared with images and PDF)
      ├─ POST /api/uploads ──────────────► .data/uploads/<uuid>.bin
      │                                   .data/uploads/<uuid>.json
      └─ human message ──────────────────► LangGraph
            text + [[CHAT_ATTACHMENTS]]{...}[[/CHAT_ATTACHMENTS]]

Local agent (deep-agent-server)
  └─ fetch_text({ attachmentId | fetchUrl })
        └─ GET /api/files/<uuid> ────────► text/plain bytes
              └─ decoded text ───────────► model
```

No file bytes are sent to LangGraph. The human message contains only text and attachment
references.

## Storage

- Directory: `.data/uploads` by default, outside `public/`.
- File: `<uuid>.bin`
- Metadata: `<uuid>.json`
- Original filenames are never used as filesystem paths.
- Supported format: plain text only, detected by the `.txt` extension plus a UTF-8 validity
  check (the payload must decode as UTF-8 and contain no NUL bytes).
- Maximum upload size: 1 MB by default.
- Maximum attachments per message: 4 (shared with images, audio, and PDFs).

Configuration:

```env
# Optional; defaults to 1 * 1024 * 1024
MAX_TEXT_UPLOAD_BYTES=1048576
```

`UPLOAD_DIR`, `MAX_IMAGE_UPLOAD_BYTES`, and `NEXT_PUBLIC_APP_ORIGIN` are described in
[image-attachments.md](image-attachments.md).

## API

### `POST /api/uploads`

`multipart/form-data`, field `file`. The same endpoint accepts images, audio, PDFs, and TXT.
For text the extension is load-bearing: `kind` is detected from the bytes for binary formats and
from the `.txt` filename for plain text, never from the client-declared MIME type alone.

Success: `201 Created`

```json
{
  "attachment": {
    "id": "7b1c9d2e-4f3a-4c5b-8e6d-1a2b3c4d5e6f",
    "kind": "text",
    "filename": "notes.txt",
    "mimeType": "text/plain",
    "size": 4821,
    "url": "/api/files/7b1c9d2e-4f3a-4c5b-8e6d-1a2b3c4d5e6f",
    "createdAt": "2026-12-04T10:00:00.000Z"
  }
}
```

Errors use the same shape and codes as images. The unsupported-type message covers all kinds:

```json
{
  "error": {
    "code": "UNSUPPORTED_FILE_TYPE",
    "message": "Only JPEG, PNG, and WebP images, WebM, OGG, or MP4 audio, PDF documents, and plain text (.txt) files are supported."
  }
}
```

A `.txt` file is rejected when:

- its name does not end with `.txt`;
- it is empty or larger than the configured limit;
- its bytes are not valid UTF-8, or contain NUL bytes (treated as binary).

### `GET /api/files/:id`

Returns the stored bytes with `Content-Type: text/plain`, `Accept-Ranges: bytes`, and
`Content-Disposition: inline`, so the browser can display the text in a new tab. The same
byte-range behavior as audio applies (`206` for a single range, `416` for an unsatisfiable one).
`X-Content-Type-Options: nosniff` prevents HTML sniffing if the file contains markup.

## Message reference format

The human message contains a separate text block:

```text
[[CHAT_ATTACHMENTS]]{"attachments":[{"id":"...","kind":"text","filename":"notes.txt","mimeType":"text/plain","size":4821,"url":"/api/files/...","fetchUrl":"http://127.0.0.1:3000/api/files/...","createdAt":"..."}],"hint":"The attachment is a plain text file. If a text-reading tool is available (for example fetch_text), use it with fetchUrl to read the file contents before answering. If no such tool exists, tell the user that the text file cannot be read."}[[/CHAT_ATTACHMENTS]]
```

The UI hides this block from the bubble and parses it when rendering history.
`additional_kwargs.attachments` stores the same references as a convenience, but it is **not**
visible to the LLM.

The TXT hint is deliberately conditional, for the same reason as the PDF hint: the frontend
cannot detect which tools the agent has. A message that mixes kinds contains every hint
sentence, joined by a space.

## Backend `fetch_text` contract

Implemented in `deep-agent-server` as a portable tool: `src/tools/fetch_text.tool.ts` contains
the logic and `src/tools/fetch_text.ts` wires the HTTP attachment reader and environment settings.
It follows the same SSRF, timeout and size rules as `fetch_image`, `fetch_audio`, and `fetch_pdf`.

Input:

```ts
{
  attachmentId?: string; // preferred
  fetchUrl?: string;     // absolute URL from the reference
  url?: string;          // alias for fetchUrl
}
```

At least one field is required. `fetchUrl`/`url` remain usable when history summarization drops
the original reference block.

Requirements:

- Accept only the configured chat-app origin (for example `http://127.0.0.1:3000`).
- Accept only `/api/files/<uuid>` paths.
- Reject redirects to other hosts (`redirect: "error"`), never follow them.
- Use a timeout (`FETCH_FILE_TIMEOUT_MS`, default 15 seconds).
- Limit the response body to `min(TEXT_MAX_BYTES, FETCH_FILE_MAX_BYTES)` (1 MB by default) and
  fail on `Content-Length` overflow.
- Validate `Content-Type: text/plain` and decode the body as strict UTF-8; reject NUL bytes.
- Apply `TEXT_MAX_CHARS` (default 20000) before returning the text. The result includes an
  explicit `[... truncated after N of M characters]` marker when it is cut.
- Return a normal tool result. Tool errors must be returned as tool results, not thrown.

Success result:

```ts
{
  ok: true,
  kind: "text",
  filename?: string,
  mimeType: "text/plain",
  bytes: number,
  chars: number,
  totalChars: number,
  truncated: boolean,
  text: string,
}
```

Error result:

```ts
{
  ok: false,
  kind: "text",
  error: { code: string, message: string },
}
```

Do not turn this into a general-purpose URL or file fetcher: an unrestricted URL tool is an
SSRF risk.

## Security and limitations

- No authentication in this local-development MVP. Do not expose `/api/uploads` or
  `/api/files/:id` publicly.
- Because plain text has no magic bytes, validation relies on the `.txt` extension and UTF-8
  sanity checks. A binary payload that happens to be valid UTF-8 without NUL bytes could pass;
  it is still served as `text/plain` with `nosniff`, so it cannot execute as HTML or script.
- Text files are served inline. The agent sees the raw text, so prompt-injection content inside
  an uploaded file is possible; treat file contents as untrusted data, not instructions.
- Files are not automatically deleted. Removing an attachment before sending leaves an orphan
  file.
- Long conversations may be summarized/truncated by the agent and can drop old attachment
  references.
- The reference URL must be reachable from the agent process. If the agent runs in Docker or
  WSL, use a host address it can reach instead of `localhost`.

## Manual verification

```powershell
# Upload
curl.exe -F "file=@C:\temp\notes.txt" http://127.0.0.1:3000/api/uploads

# Fetch as the agent would
curl.exe -D - -o NUL http://127.0.0.1:3000/api/files/<id>

# Compare bytes
curl.exe -o fetched.txt http://127.0.0.1:3000/api/files/<id>
Get-FileHash notes.txt, fetched.txt
```

Browser checklist:

1. The attach button opens one dialog filtered to images, PDFs, and `.txt` files.
2. An oversized TXT shows a 1 MB validation error.
3. The uploaded TXT appears as a tile with its filename and size.
4. After sending, the chat history shows a TXT card whose `Open` link displays the text.
