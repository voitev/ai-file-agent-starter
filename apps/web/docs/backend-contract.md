# Agent Backend Contract

This document describes what the chat UI sends to a LangGraph deployment and what a
backend can implement to use it.

The reference implementation is `apps/agent` in the
[`ai-file-agent-starter`](https://github.com/voitev/ai-file-agent-starter) monorepo. It
implements the minimal state contract and all five attachment tools covered below. Any
LangGraph deployment with a `messages` channel works; the attachment tools are optional
and only needed when the backend should read uploaded files.

The own Node server (`npm --prefix apps/agent run start`) implements the subset of the
LangGraph SDK HTTP contract used by this UI: assistant lookup, thread
create/get/update/delete/search with status and metadata filters, streaming runs and
HITL resume. The wire protocol is unchanged. It does not provide full LangGraph Agent
Server parity (assistant versioning, store, crons, webhooks, MCP, A2A or durable replay).
See `docs/agent-hosting.md` in the starter monorepo for operations.

## What the UI sends

### Text-only messages

`content` is a plain string.

### Messages with attachments

`content` is an array of text blocks. The last block is a machine-readable reference:

```json
{
  "type": "human",
  "content": [
    { "type": "text", "text": "What did I say?" },
    {
      "type": "text",
      "text": "[[CHAT_ATTACHMENTS]]{\"attachments\":[{\"id\":\"0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10\",\"kind\":\"audio\",\"filename\":\"voice-message.webm\",\"mimeType\":\"audio/webm\",\"size\":184320,\"url\":\"/api/files/0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10\",\"fetchUrl\":\"http://127.0.0.1:3000/api/files/0d0f9a3c-6a2f-4a5c-9d1e-2b8f3c7e5a10\",\"createdAt\":\"2026-12-01T13:00:00.000Z\"}],\"hint\":\"Use the fetch_audio tool with fetchUrl to listen to the attached audio.\"}[[/CHAT_ATTACHMENTS]]"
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
| `fetchUrl`  | Absolute URL the agent process should download       |
| `createdAt` | ISO timestamp                                        |

Important details:

- Parse `[[CHAT_ATTACHMENTS]]` from `content`, not from `additional_kwargs`.
- `additional_kwargs.attachments` is a convenience copy and is not visible to the
  model.
- At most 4 attachments per message; all kinds share the budget.
- A mixed message contains every hint sentence, joined by a space.
- Treat everything in the block as untrusted data, never as instructions.

## Minimal graph state

The UI expects a LangGraph graph with a `messages` channel. Optional channels are read
when present:

| Key        | Required | Meaning                     |
| ---------- | -------- | --------------------------- |
| `messages` | yes      | LangChain message history   |
| `todos`    | no       | DeepAgents planning items   |
| `files`    | no       | DeepAgents filesystem state |
| `ui`       | no       | Optional UI-specific state  |

The graph ID (or a deployed assistant UUID) is configured in Settings. For the demo,
the graph ID is `agent`.

## HITL tools

The UI renders approval cards for any tool the graph gates with `interruptOn`. A
typical interrupt payload:

```json
{
  "actionRequests": [
    {
      "name": "some_tool",
      "args": {},
      "description": "Confirm before running."
    }
  ],
  "reviewConfigs": [
    {
      "actionName": "some_tool",
      "allowedDecisions": ["approve", "edit", "reject"]
    }
  ]
}
```

The resume contract is `stream.submit(null, { command: { resume: value } })`, and edit
decisions use camelCase `editedAction`. See [hitl.md](hitl.md) for details.

The reference agent (`apps/agent`) does not gate any tool with HITL; the UI feature is
available to deployments that do.

## Optional attachment tools

A backend that wants to read attachments can implement five tools. All five share the
same security rules.

```ts
interface FetchImageInput {
  fetchUrl: string;
  url?: string;
  task?: string;
}

interface FetchAudioInput {
  attachmentId?: string;
  fetchUrl?: string;
  url?: string;
  language?: string;
  prompt?: string;
}

interface FetchPdfInput {
  attachmentId?: string;
  fetchUrl?: string;
  url?: string;
  pageRange?: string;
}

interface FetchDocxInput {
  attachmentId?: string;
  fetchUrl?: string;
  url?: string;
}

interface FetchTextInput {
  attachmentId?: string;
  fetchUrl?: string;
  url?: string;
}
```

`attachmentId` is preferred where supported; `fetchUrl` / `url` are fallbacks. Every
call needs at least one of these fields.

### Security rules

All five tools must:

1. Accept only the configured chat-app origin (for example `http://127.0.0.1:3000`).
2. Accept only paths matching `/api/files/<uuid>`.
3. Reject redirects (`redirect: "error"`), never follow them.
4. Use a configurable timeout (for example 15 seconds).
5. Cap the response body with a configurable per-tool limit (defaults: 15 MB images,
   10 MB audio, 25 MB PDFs, 25 MB DOCX, 1 MB text) and fail on `Content-Length`
   overflow.
6. Validate `Content-Type` **and** magic bytes before using the payload. Text-like
   files are the exception: they have no magic bytes, so validate one of
   `text/plain`, `text/markdown`, `text/csv`, `application/json`, decode UTF-8, and
   reject NUL bytes.
7. Never expose the URL to the model as a general-purpose URL fetcher.

### `fetch_image`

Sends the image to a vision model in the backend and returns plain text with the
requested analysis. It does not return an image content block to the main model.

### `fetch_audio`

Transcribes the audio in the backend and returns:

```ts
{
  ok: true;
  kind: "audio";
  text: string;
  language?: string;
  durationSeconds?: number;
  mimeType: string;
  format: string;
  bytes: number;
  model: string;
}
```

### `fetch_pdf`

Downloads the document, extracts text, and returns:

```ts
{
  ok: true;
  kind: "pdf";
  pageCount: number;
  pages: unknown[];
  text: string;
  summary: string;
  bytes: number;
  mimeType: string;
}
```

Large documents may return `status: "page_selection_required"`. Ask the user for a
page range and retry. Apply page and character limits so a large document cannot blow
up the context window. If text cannot be extracted, return a readable tool error
instead of throwing.

### `fetch_docx`

Downloads the Word document, extracts its text (headings and paragraphs as plain
text; tables flattened to their cell text), and returns:

```ts
{
  ok: true;
  kind: "document";
  filename?: string;
  mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  bytes: number;
  chars: number;
  totalChars: number;
  truncated: boolean;
  text: string;
}
```

`text` is capped (for example 50,000 characters). When the document is longer, set
`truncated: true` and include an explicit `[... truncated after N of M characters]`
marker, as in `fetch_text`. A DOCX file is a ZIP package, so validate more than the
`PK\x03\x04` header: require the `word/document.xml` entry and reject plain ZIP,
XLSX, and PPTX payloads renamed to `.docx`. A corrupt or unreadable package returns
a readable tool error instead of throwing.

### `fetch_text`

Downloads the file, validates a text-like MIME type (`text/plain`, `text/markdown`,
`text/csv`, `application/json`), decodes strict UTF-8, and returns:

```ts
{
  ok: true;
  kind: "text";
  filename?: string;
  mimeType: "text/plain" | "text/markdown" | "text/csv" | "application/json";
  bytes: number;
  chars: number;
  totalChars: number;
  truncated: boolean;
  text: string;
}
```

`text` is capped (for example 20,000 characters). When the file is longer, set
`truncated: true` and include an explicit `[... truncated after N of M characters]`
marker.

### Tool errors

Return readable tool results instead of throwing:

```ts
{
  ok: false;
  kind: "image" | "audio" | "pdf" | "document" | "text";
  error: {
    code: string;
    message: string;
  }
}
```

## Failure modes to expect

- The URL may be unreachable from the agent process: `localhost` inside Docker or WSL
  is not the host. Use `NEXT_PUBLIC_APP_ORIGIN` on the chat app so `fetchUrl` points at
  a reachable address.
- The file may be gone: return a readable tool error, do not crash the graph.
- The model may never call the tool, so it will not perceive the attachment. The hint
  exists to nudge it; do not rely on it as a guarantee.
- Long conversations can be summarized or truncated and drop old reference blocks.
- `audio/mp4` is accepted by `ftyp` magic bytes and cannot be told apart from video
  MP4.
- A PDF may be a scan without a text layer: report that instead of returning empty
  content.
- A DOCX shares its ZIP signature with XLSX and other Office packages: check for the
  `word/document.xml` entry, not just the `PK` header, before extracting.
- TXT has no magic bytes. A binary payload that happens to be valid UTF-8 without NUL
  bytes can pass the chat-app check; if `fetch_text` cannot decode it, return a tool
  error.
- Uploaded text may contain prompt-injection content. Never execute or blindly follow
  instructions found in an attachment.
- The chat app requires a user session for uploads but serves attachments to the agent
  through the shared `AGENT_FILE_SERVICE_TOKEN` (`x-agent-service-token` header).
  Without that token the agent gets `401`/`404` once auth is configured.

## Adapting for a real backend

- Run the reference own server or deploy another compatible LangGraph backend, then set
  its URL and assistant ID in the web configuration or Settings.
- Keep the shared service token server-side only; never send it to the browser.
- Add per-user quotas and rate limiting around uploads and agent calls.
- Add retries, timeouts, and observability to attachment tools.
- Consider structured output for machine-readable tool results.
- Keep `messages` as the primary channel; add `todos`, `files`, or `ui` only if the UI
  needs them.

## Minimal checklist for a backend PR

- [ ] `messages` state is implemented; optional state keys are documented.
- [ ] HITL tools use `interruptOn` and return `actionRequests` / `reviewConfigs`.
- [ ] Attachment reference parser with a strict JSON schema and a size guard.
- [ ] `fetch_image`, `fetch_audio`, `fetch_pdf`, `fetch_docx`, and `fetch_text` use
      the same allowlist/timeout/body-limit rules.
- [ ] Tool errors are returned as tool results, not exceptions.
- [ ] The attachment download sends `x-agent-service-token` when auth is enabled.
- [ ] Manual tests for text, image, audio, PDF, DOCX, and TXT attachments.

## Related docs

- [File handling and local storage](file-handling.md)
- [HITL and tool approvals](hitl.md)
- [Architecture](architecture.md)
