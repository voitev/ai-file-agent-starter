# PDF Attachments (Local Development)

PDF files use the same attachment pipeline as images and audio: the file is uploaded to the
Next.js app, stored locally, and referenced from the LangGraph message. A local agent tool
(for example `fetch_pdf`, implemented separately in `deep-agent-server`) downloads the
referenced URL and extracts the document text. The chat UI never parses PDF content itself.

## Architecture

```
Browser
  └─ PDF button / file picker
      ├─ POST /api/uploads ──────────────► .data/uploads/<uuid>.bin
      │                                   .data/uploads/<uuid>.json
      └─ human message ──────────────────► LangGraph
            text + [[CHAT_ATTACHMENTS]]{...}[[/CHAT_ATTACHMENTS]]

Local agent (deep-agent-server)
  └─ fetch_pdf({ url })
        └─ GET /api/files/<uuid> ────────► PDF bytes
              └─ text extraction ────────► model
```

No PDF bytes are sent to LangGraph. The human message contains only text and attachment
references. Images, audio, and PDFs share the same storage, the same upload endpoint, and the
same 4-attachment budget per message.

## Storage

- Directory: `.data/uploads` by default, outside `public/`.
- File: `<uuid>.bin`
- Metadata: `<uuid>.json`
- Original filenames are never used as filesystem paths.
- Supported format: PDF only, validated by the `%PDF-` signature in the first 1024 bytes.
- Maximum upload size: 25 MB by default.
- Maximum attachments per message: 4 (shared with images and audio).

Configuration:

```env
# Optional; defaults to 25 * 1024 * 1024
MAX_PDF_UPLOAD_BYTES=26214400
```

`UPLOAD_DIR`, `MAX_IMAGE_UPLOAD_BYTES`, `NEXT_PUBLIC_APP_ORIGIN` are described in
[image-attachments.md](image-attachments.md).

## API

### `POST /api/uploads`

`multipart/form-data`, field `file`. The same endpoint accepts images, audio, and PDF; `kind`
is detected from the file bytes, never from the client.

Success: `201 Created`

```json
{
  "attachment": {
    "id": "5c0d2f6a-7e1b-4b1a-9c3d-2a7e8f4c9b10",
    "kind": "pdf",
    "filename": "report.pdf",
    "mimeType": "application/pdf",
    "size": 482133,
    "url": "/api/files/5c0d2f6a-7e1b-4b1a-9c3d-2a7e8f4c9b10",
    "createdAt": "2026-12-03T10:00:00.000Z"
  }
}
```

Errors use the same shape and codes as images. The unsupported-type message covers all kinds:

```json
{
  "error": {
    "code": "UNSUPPORTED_FILE_TYPE",
    "message": "Only JPEG, PNG, and WebP images, WebM, OGG, or MP4 audio, and PDF documents are supported."
  }
}
```

### `GET /api/files/:id`

Returns the stored bytes with `Content-Type: application/pdf`, `Accept-Ranges: bytes`, and
`Content-Disposition: inline`, so the browser opens the PDF in its built-in viewer. The same
byte-range behavior as audio applies (`206` for a single range, `416` for an unsatisfiable one).

## Message reference format

The human message contains a separate text block:

```text
[[CHAT_ATTACHMENTS]]{"attachments":[{"id":"...","kind":"pdf","filename":"report.pdf","mimeType":"application/pdf","size":482133,"url":"/api/files/...","fetchUrl":"http://127.0.0.1:3000/api/files/...","createdAt":"..."}],"hint":"The attachment is a PDF. If a PDF-reading tool is available (for example fetch_pdf), use it with fetchUrl to read the document before answering. If no such tool exists, tell the user that the PDF cannot be read."}[[/CHAT_ATTACHMENTS]]
```

The UI hides this block from the bubble and parses it when rendering history.
`additional_kwargs.attachments` stores the same references as a convenience, but it is **not**
visible to the LLM.

The PDF hint is deliberately conditional: the frontend cannot detect which tools the agent
has, so the model is told to use a PDF-reading tool when one is available and to report the
limitation otherwise. A message that mixes kinds contains every hint sentence, joined by a
space.

## Backend `fetch_pdf` contract

The tool belongs to `deep-agent-server`, not this repository. A short shared summary for the
backend developer is in [agent-backend-contract.md](agent-backend-contract.md).

Input:

```ts
{
  url: string;
}
```

Requirements (same SSRF rules as `fetch_image` and `fetch_audio`):

- Accept only the configured chat-app origin (for example `http://127.0.0.1:3000`).
- Accept only `/api/files/<uuid>` paths.
- Reject redirects to other hosts (`redirect: "error"`).
- Use a timeout (for example 10 seconds).
- Limit the response body (for example 25 MB) and fail on `Content-Length` overflow.
- Validate `Content-Type: application/pdf` and the `%PDF-` magic bytes.
- Extract text (for example with `pdf-parse` or `pdfjs-dist`) with page and byte limits.
- Return a normal tool result with the extracted text and a short metadata summary. Tool
  errors must be returned as tool results, not thrown.

Do not turn this into a general-purpose URL fetcher: an unrestricted URL tool is an SSRF
risk.

## Security and limitations

- No authentication in this local-development MVP. Do not expose `/api/uploads` or
  `/api/files/:id` publicly.
- PDFs are served inline. PDF is an active format; only keep this behavior for trusted local
  development. For a public deployment, serve PDFs with `Content-Disposition: attachment` or
  add a sandboxing CSP header.
- PDF text extraction is intentionally not implemented in the frontend. If the agent has no
  PDF-reading tool, it cannot read the document.
- Files are not automatically deleted. Removing an attachment before sending leaves an orphan
  file.
- The reference URL must be reachable from the agent process. If the agent runs in Docker or
  WSL, use a host address it can reach instead of `localhost`.
- Long conversations may be summarized/truncated by the agent and can drop old attachment
  references.

## Manual verification

```powershell
# Upload
curl.exe -F "file=@C:\temp\report.pdf" http://127.0.0.1:3000/api/uploads

# Fetch as the agent would
curl.exe -D - -o NUL http://127.0.0.1:3000/api/files/<id>

# Compare bytes
curl.exe -o fetched.pdf http://127.0.0.1:3000/api/files/<id>
Get-FileHash report.pdf, fetched.pdf
```

Browser checklist:

1. The PDF button opens a file dialog filtered to PDFs.
2. An oversized PDF shows a 25 MB validation error.
3. The uploaded PDF appears as a tile with its filename and size.
4. After sending, the chat history shows a PDF card whose `Open` link loads the document.
