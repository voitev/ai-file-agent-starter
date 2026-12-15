# File Handling and Local Storage

The attachment pipeline is a frontend feature. The bundled demo agent is text-only and
does not read attachments; a real backend can implement the optional tools described
in [backend-contract.md](backend-contract.md).

This is a local-development implementation, not a production file service.

## Flow

```text
Browser
  -> POST /api/uploads (multipart/form-data)
  -> .data/uploads/<uuid>.bin + <uuid>.json
  -> human message contains [[CHAT_ATTACHMENTS]]{...}[[/CHAT_ATTACHMENTS]]
  -> an optional backend tool may download GET /api/files/<uuid> with fetchUrl
```

The frontend never sends binary data to LangGraph. The agent receives a textual
reference. Whether it can read the file depends on the backend tools.

## Supported files and limits

| Kind  | MIME types                              | Default limit |
| ----- | --------------------------------------- | ------------- |
| Image | `image/jpeg`, `image/png`, `image/webp` | 10 MB         |
| Audio | `audio/webm`, `audio/ogg`, `audio/mp4`  | 10 MB         |
| PDF   | `application/pdf`                       | 25 MB         |
| TXT   | `text/plain`                            | 1 MB          |

- Maximum 4 attachments per message, shared across all kinds.
- Audio recording is limited to 2 minutes.
- Limits can be changed with `MAX_IMAGE_UPLOAD_BYTES`, `MAX_AUDIO_UPLOAD_BYTES`,
  `MAX_PDF_UPLOAD_BYTES`, and `MAX_TEXT_UPLOAD_BYTES`.
- The client and the server both enforce the limits.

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
| `kind`      | `image`, `audio`, `pdf`, or `text`                   |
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

| Kind  | Hint summary                                                             |
| ----- | ------------------------------------------------------------------------ |
| Image | Use `fetch_image` with `fetchUrl`                                        |
| Audio | Use `fetch_audio` with `fetchUrl`                                        |
| PDF   | Use `fetch_pdf` if available; otherwise tell the user it cannot be read  |
| TXT   | Use `fetch_text` if available; otherwise tell the user it cannot be read |

The bundled demo does not implement these tools.

## Local storage layout

- Default directory: `.data/uploads`, outside `public/`.
- `UPLOAD_DIR` can override the directory.
- Each file is stored as `<uuid>.bin`; metadata is `<uuid>.json`.
- Original filenames are display metadata only and are never used as paths.
- `.data/` is ignored by Git.
- Files are not deleted automatically.

## Storage boundary

`src/lib/uploads/server/index.ts` is the only place that selects a storage provider:

```ts
export function getFileStorage(): FileStorage {
  return new LocalFileStorage();
}
```

The shared interface is defined in `src/lib/uploads/types.ts`:

```ts
interface FileStorage {
  save(input: {
    data: Uint8Array;
    filename: string;
    mimeType: SupportedAttachmentMimeType;
  }): Promise<StoredFile>;

  read(id: string): Promise<{
    metadata: StoredFile;
    data: Uint8Array;
  } | null>;

  delete(id: string): Promise<boolean>;
}
```

API routes and chat components depend on `FileStorage`, not on the filesystem. To
replace local storage with S3, R2, Supabase Storage, or a database, implement the
interface and return it from `getFileStorage()`.

## Validation and security

- The server validates MIME types and magic bytes:
  - JPEG, PNG, WebP;
  - WebM, OGG, MP4 (`ftyp`);
  - PDF (`%PDF-` in the first 1 KB);
  - TXT: `.txt`, valid UTF-8, no NUL bytes.
- Filenames are sanitized; paths are derived from the UUID only.
- The upload directory must not be inside `public/`.
- **No authentication or rate limiting.** Do not expose `/api/uploads` or
  `/api/files/:id` as-is in a public deployment.
- **No retention policy.** Abandoned drafts can leave orphan files.
- **No virus scanning.** Uploaded content is untrusted.
- **PDFs and text are served inline.** PDF is an active format. For a public
  deployment, use `Content-Disposition: attachment` or an appropriate CSP.
- **The agent must be able to reach the app.** Set `NEXT_PUBLIC_APP_ORIGIN` when the
  browser origin is not reachable from the agent process, for example inside Docker or
  WSL.

## Audio recording

- The browser records audio with the microphone.
- Accepted formats: `audio/webm`, `audio/ogg`, `audio/mp4`.
- Maximum recording duration is 2 minutes.
- The browser's MIME type is normalized before upload.

## Manual verification

Upload a file:

```bash
curl -F "file=@test.png" http://localhost:3000/api/uploads
```

Read it back:

```bash
curl -i http://localhost:3000/api/files/<uuid>
```

Check range support:

```bash
curl -i -H "Range: bytes=0-99" http://localhost:3000/api/files/<uuid>
```

Expected: `206 Partial Content` with `Content-Range` for a valid range, and
`416 Range Not Satisfiable` for an invalid range.

## Related docs

- [Backend contract](backend-contract.md)
- [Configuration](configuration.md)
- [Architecture](architecture.md)
