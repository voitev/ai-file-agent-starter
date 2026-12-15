# Configuration

The frontend can be configured with `NEXT_PUBLIC_*` defaults and with the Settings
dialog. The bundled demo backend has its own `.env`.

## Precedence

1. Values saved by the Settings dialog in browser `localStorage` under
   `deep-agent-config`.
2. `NEXT_PUBLIC_*` environment defaults from `.env.local`.

`NEXT_PUBLIC_*` values are bundled into the browser. Do not put secrets in them.

## Frontend environment

Copy `.env.example` to `.env.local` if you want non-default values.

| Variable                             | Default                 | Exposed to browser | Purpose                                       |
| ------------------------------------ | ----------------------- | ------------------ | --------------------------------------------- |
| `NEXT_PUBLIC_LANGGRAPH_API_URL`      | `http://127.0.0.1:2024` | yes                | LangGraph deployment URL                      |
| `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID` | `agent`                 | yes                | Graph name or deployed assistant UUID         |
| `NEXT_PUBLIC_LANGSMITH_API_KEY`      | empty                   | yes                | Optional LangSmith API key                    |
| `NEXT_PUBLIC_APP_ORIGIN`             | `http://127.0.0.1:3000` | yes                | Absolute origin used in attachment `fetchUrl` |
| `STORAGE_DRIVER`                     | `local`                 | no                 | Attachment storage: `local` or `vercel-blob`  |
| `BLOB_READ_WRITE_TOKEN`              | empty                   | no                 | Required for `vercel-blob`; server-side only  |
| `UPLOAD_DIR`                         | `.data/uploads`         | no                 | Local attachment storage directory            |
| `MAX_IMAGE_UPLOAD_BYTES`             | `10485760` (10 MB)      | no                 | Image upload limit                            |
| `MAX_AUDIO_UPLOAD_BYTES`             | `10485760` (10 MB)      | no                 | Audio upload limit                            |
| `MAX_PDF_UPLOAD_BYTES`               | `26214400` (25 MB)      | no                 | PDF upload limit                              |
| `MAX_DOCUMENT_UPLOAD_BYTES`          | `26214400` (25 MB)      | no                 | Word (.docx) upload limit                     |
| `MAX_TEXT_UPLOAD_BYTES`              | `1048576` (1 MB)        | no                 | Text-like upload limit                        |

Notes:

- `NEXT_PUBLIC_LANGGRAPH_API_URL` and `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID` must both be
  set for the environment defaults to work. Otherwise the Settings dialog opens on
  first load.
- `NEXT_PUBLIC_APP_ORIGIN` is only needed when the agent process cannot reach the
  browser origin (for example, when the agent runs in Docker or WSL). The bundled demo
  does not read attachments, but the frontend still builds `fetchUrl` values.
- `STORAGE_DRIVER=vercel-blob` requires `BLOB_READ_WRITE_TOKEN` and fails loudly
  without it (no silent fallback to local storage). `UPLOAD_DIR` only applies to the
  `local` driver and must not be inside `public/`.
- The upload limits are enforced on the client and the server. The server also checks
  MIME types and magic bytes.

## Demo backend environment

`examples/demo-agent/.env`:

| Variable             | Default                             | Purpose                      |
| -------------------- | ----------------------------------- | ---------------------------- |
| `OPENROUTER_API_KEY` | required                            | OpenRouter API key           |
| `AGENT_MODEL`        | `deepseek/deepseek-v4.1-flash-1017` | Chat model used by the graph |

The demo does not use `VISION_MODEL`, `AUDIO_TRANSCRIPTION_MODEL`, or `FETCH_FILE_*`
variables. Those belong to optional attachment tools in a real backend.

## Settings dialog

The Settings dialog stores:

- deployment URL;
- assistant ID;
- optional LangSmith API key.

To reset the UI configuration, clear the `deep-agent-config` key in browser
`localStorage` (for example, in DevTools → Application → Local Storage), then reload.

## Switching the model

Set `AGENT_MODEL` in `examples/demo-agent/.env` and restart `pnpm demo:dev`. The demo
uses `@langchain/openrouter`; changing the provider requires editing
`examples/demo-agent/src/model.ts`.

## Related docs

- [Getting started](getting-started.md)
- [Architecture](architecture.md)
- [File handling](file-handling.md)
