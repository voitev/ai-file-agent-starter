# File Handling and Local Storage

The attachment pipeline is a frontend feature. This app only uploads, stores, and
serves files; the optional tools that read attachments live in the monorepo sibling
`apps/agent` and are described in [backend-contract.md](backend-contract.md).

This is a demo-grade file service with real authentication and ownership checks, not a
production media pipeline: there is no retention policy, no antivirus scan, and no
per-user quota.

## Flow

```text
Browser (session cookie)
  -> POST /api/uploads (multipart/form-data)
  -> FileStorage: .data/uploads/<uuid>.bin + <uuid>.json   (local)
                  or private Blob attachments/<uuid>.bin + .json (vercel-blob)
  -> human message contains [[CHAT_ATTACHMENTS]]{...}[[/CHAT_ATTACHMENTS]]
  -> the agent tool downloads GET /api/files/<uuid>
     with x-agent-service-token (no user session)
```

The frontend never sends binary data to LangGraph. The agent receives a textual
reference. Whether it can read the file depends on the backend tools.

## Supported files and limits

| Kind     | MIME types                                                                | Default limit |
| -------- | ------------------------------------------------------------------------- | ------------- |
| Image    | `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif`        | 10 MB         |
| Audio    | `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/mpeg`, `audio/wav`         | 10 MB         |
| PDF      | `application/pdf`                                                         | 25 MB         |
| Document | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | 25 MB         |
| Text     | `text/plain`, `text/markdown`, `text/csv`, `application/json`             | 1 MB          |

- Maximum 4 attachments per message, shared across all kinds.
- Audio recording is limited to 2 minutes.
- Limits can be changed with `MAX_IMAGE_UPLOAD_BYTES`, `MAX_AUDIO_UPLOAD_BYTES`,
  `MAX_PDF_UPLOAD_BYTES`, `MAX_DOCUMENT_UPLOAD_BYTES`, and
  `MAX_TEXT_UPLOAD_BYTES`.
- The client and the server both enforce the limits.
- The browser MIME type is only a hint. Text-like files are matched by extension
  (`.txt`, `.md`, `.csv`, `.json`), and browser aliases such as `audio/x-wav` or
  `text/x-markdown` are normalized. The server always validates the bytes.

## Upload API

### `POST /api/uploads`

Request:

- `Content-Type: multipart/form-data`
- multipart field: `file`

Success response: `201 Created`

```json
{
  "attachment": {
    "id": "0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10",
    "kind": "image",
    "filename": "photo.png",
    "mimeType": "image/png",
    "size": 48213,
    "url": "/api/files/0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10",
    "createdAt": "2026-12-01T13:00:00.000Z"
  }
}
```

Error response:

```json
{
  "error": {
    "code": "FILE_TOO_LARGE",
    "message": "Image must be 10 MB or smaller."
  }
}
```

Error codes: `INVALID_REQUEST`, `INVALID_FILE`, `UNSUPPORTED_FILE_TYPE`,
`FILE_TOO_LARGE`, `INVALID_FILE_ID`, `NOT_FOUND`, `STORAGE_ERROR`.

## Download API

### `GET /api/files/:id`

- `:id` must be a UUID.
- The file is served inline with:
  - `Content-Type`;
  - `Content-Length`;
  - `Accept-Ranges: bytes`;
  - `Cache-Control: private, max-age=31536000, immutable`;
  - `ETag`;
  - `X-Content-Type-Options: nosniff`;
  - `Content-Disposition: inline`.
- A single `Range: bytes=...` request returns `206 Partial Content` with
  `Content-Range`.
- An invalid range returns `416 Range Not Satisfiable`.
- Multiple ranges are not supported; the server falls back to a full `200` response.

The chat app serves files with `Accept-Ranges: bytes`, so a plain `GET` is enough for a
backend tool. Seeking is only relevant if you stream media to a player.

## Message reference format

A human message with attachments uses an array of text blocks. The last block is a
machine-readable reference:

```json
{
  "type": "human",
  "content": [
    { "type": "text", "text": "What is in this image?" },
    {
      "type": "text",
      "text": "[[CHAT_ATTACHMENTS]]{\"attachments\":[{\"id\":\"0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10\",\"kind\":\"image\",\"filename\":\"photo.png\",\"mimeType\":\"image/png\",\"size\":48213,\"url\":\"/api/files/0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10\",\"fetchUrl\":\"http://127.0.0.1:3000/api/files/0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10\",\"createdAt\":\"2026-12-01T13:00:00.000Z\"}],\"hint\":\"Use the fetch_image tool with fetchUrl to view the attached image.\"}[[/CHAT_ATTACHMENTS]]"
    }
  ],
  "additional_kwargs": { "attachments": ["same objects as above"] }
}
```

| Field       | Meaning                                              |
| ----------- | ---------------------------------------------------- |
| `id`        | File UUID; also the stored file name                 |
| `kind`      | `image`, `audio`, `pdf`, `document`, or `text`       |
| `filename`  | Display name only; never used as a path              |
| `mimeType`  | Supported MIME type                                  |
| `size`      | Byte length                                          |
| `url`       | Relative URL on the chat app, e.g. `/api/files/<id>` |
| `fetchUrl`  | Absolute URL for the agent process                   |
| `createdAt` | ISO timestamp                                        |

Important details:

- `[[CHAT_ATTACHMENTS]]...[[/CHAT_ATTACHMENTS]]` is a normal text block. Parse it from
  `content`, not from `additional_kwargs`.
- `additional_kwargs.attachments` is a convenience copy and is not visible to the
  model.
- At most 4 attachments per message.
- A mixed message contains every hint sentence, joined by a space.
- Treat attachment contents as untrusted data.

Per-kind hints:

| Kind     | Hint summary                                                             |
| -------- | ------------------------------------------------------------------------ |
| Image    | Use `fetch_image` with `fetchUrl`                                        |
| Audio    | Use `fetch_audio` with `fetchUrl`                                        |
| PDF      | Use `fetch_pdf` if available; otherwise tell the user it cannot be read  |
| Document | Use `fetch_docx` if available; otherwise tell the user it cannot be read |
| Text     | Use `fetch_text` if available; otherwise tell the user it cannot be read |

The bundled agent (`apps/agent` in the same monorepo) implements all five tools.

## Storage layouts

Both drivers mirror the same layout and never use original filenames as paths.

Local (`STORAGE_DRIVER=local`, the default):

- Default directory: `.data/uploads`, outside `public/`.
- `UPLOAD_DIR` can override the directory.
- Each file is stored as `<uuid>.bin`; metadata is `<uuid>.json`.
- `.data/` is ignored by Git.

Vercel Blob (`STORAGE_DRIVER=vercel-blob`, requires `BLOB_READ_WRITE_TOKEN`):

- Each file is stored as a private blob at `attachments/<uuid>.bin`; metadata
  is a private JSON sidecar at `attachments/<uuid>.json`.
- Blobs are only served through `/api/files/[id]`; the token is server-side
  only and must never be a `NEXT_PUBLIC_*` variable.
- Selecting `vercel-blob` without a token fails loudly instead of falling
  back to local storage.

Files are not deleted automatically by either driver (no retention policy).

## Storage boundary

`src/lib/uploads/server/index.ts` is the only place that selects a storage provider,
based on `STORAGE_DRIVER` (`local` by default, or `vercel-blob`).

The shared interface is defined in `src/lib/uploads/types.ts`:

```ts
interface FileStorage {
  save(input: {
    data: Uint8Array;
    filename: string;
    mimeType: SupportedAttachmentMimeType;
    ownerEmail?: string;
  }): Promise<StoredFile>;

  read(id: string): Promise<{
    metadata: StoredFile;
    data: Uint8Array;
  } | null>;

  delete(id: string): Promise<boolean>;
}
```

`StoredFile` carries an optional `ownerEmail` (persisted in the metadata sidecar by
both drivers). It is written from the session at upload time and enforced by
`/api/files/:id`.

API routes and chat components depend on `FileStorage`, not on the filesystem. To
add another provider (S3, R2, Supabase Storage, or a database), implement the
interface and return it from `getFileStorage()`.

## Validation and security

- The server validates MIME types and magic bytes:
  - JPEG, PNG, WebP, GIF (`GIF87a`/`GIF89a`), AVIF (`ftyp` + `avif`/`avis` brand);
  - WebM, OGG, MP4 (`ftyp`), WAV (`RIFF` + `WAVE`), MP3 (`ID3` or an MPEG frame header);
  - PDF (`%PDF-` in the first 1 KB);
  - DOCX (ZIP `PK\x03\x04` header plus a `word/document.xml` entry — a renamed
    XLSX or plain ZIP archive is rejected);
  - Text-like `.txt`, `.md`, `.csv`, `.json`: valid UTF-8, no NUL bytes. The MIME
    type is chosen by the extension.
- AVIF and MP4 both use an ISO `ftyp` box, so the image check runs before the audio
  check and matches the AVIF brand explicitly.
- Filenames are sanitized; paths are derived from the UUID only.
- The upload directory must not be inside `public/`.

### Authentication and ownership

- Sign-in uses an allowlist (`ALLOWED_EMAILS`) plus one shared demo password whose
  bcrypt hash lives in `DEMO_PASSWORD_HASH`. Responses are generic: the API never
  reveals whether an email exists, and unknown emails still run one bcrypt
  comparison so timing does not leak allowlist membership.
- The session is a signed JWT in the httpOnly `demo_session` cookie (7 days,
  `SameSite=Lax`, `Secure` in production). `AUTH_SECRET` signs it; without a usable
  secret the app fails closed.
- `POST /api/uploads` requires a session and stores its email as `ownerEmail`.
- `GET /api/files/:id` serves a file only when the session email matches
  `ownerEmail` **or** the request carries `x-agent-service-token` equal to
  `AGENT_FILE_SERVICE_TOKEN`. Everything else returns `404`, not `403`, so the
  endpoint does not confirm that an id exists. Files saved before stage 5 have no
  `ownerEmail` and are readable by the agent token only.
- `src/proxy.ts` redirects unauthenticated pages to `/login` and returns `401` for
  API routes. It is an optimistic gate: the route handlers repeat the checks.
- Login attempts are throttled in memory: 5 failures per email per 15 minutes. On
  serverless this is best-effort per instance, not a distributed guarantee.
- File responses send `Content-Security-Policy: sandbox` and
  `X-Content-Type-Options: nosniff`, which neutralizes active content in inline
  PDFs while still allowing rendering.

### Known limits of the demo profile

- **No retention policy.** Abandoned drafts can leave orphan files.
- **No virus scanning.** Uploaded content is untrusted.
- **The browser talks to LangGraph directly.** The login gates the UI and file
  access, not the agent deployment; moving that behind a server proxy is stage 7.
- **The agent must be able to reach the app.** Set `NEXT_PUBLIC_APP_ORIGIN` when the
  browser origin is not reachable from the agent process, for example inside Docker or
  WSL. `FETCH_FILE_ALLOWED_ORIGINS` on the agent must list that origin, and
  `AGENT_FILE_SERVICE_TOKEN` must match on both sides.

## Audio recording

- The browser records audio with the microphone.
- Recorded formats: `audio/webm`, `audio/ogg`, `audio/mp4`.
- Uploaded audio files may also be `audio/mpeg` (MP3) and `audio/wav`.
- Maximum recording duration is 2 minutes.
- The browser's MIME type is normalized before upload.

## Manual verification

All routes except `/login` and `/api/auth/*` require a session. Sign in first and
reuse the cookie jar:

```bash
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"dev@test.com","password":"<demo-password>"}' \
  http://localhost:3000/api/auth/login
```

Upload a file:

```bash
curl -b cookies.txt -F "file=@test.png" http://localhost:3000/api/uploads
```

Read it back:

```bash
curl -b cookies.txt -i http://localhost:3000/api/files/<uuid>
```

Check range support:

```bash
curl -b cookies.txt -i -H "Range: bytes=0-99" http://localhost:3000/api/files/<uuid>
```

Expected: `206 Partial Content` with `Content-Range` for a valid range, and
`416 Range Not Satisfiable` for an invalid range.

Check the two access paths and the negative cases:

```bash
# No session: 401 from the proxy (for uploads and for file reads without a token).
curl -i -F "file=@test.png" http://localhost:3000/api/uploads
curl -i http://localhost:3000/api/files/<uuid>

# Agent channel: the shared service token.
curl -i -H "x-agent-service-token: $AGENT_FILE_SERVICE_TOKEN" \
  http://localhost:3000/api/files/<uuid>

# A second allowlisted user gets 404 for the first user's file.
curl -c other.txt -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"<demo-password>"}' \
  http://localhost:3000/api/auth/login
curl -b other.txt -i http://localhost:3000/api/files/<uuid>
```

## Related docs

- [Backend contract](backend-contract.md)
- [Configuration](configuration.md)
- [Architecture](architecture.md)
