# Configuration

The frontend can be configured with `NEXT_PUBLIC_*` defaults and with the Settings
dialog. The bundled demo backend is the own Node server in `apps/agent` with SQLite
state and its own `.env`; it needs no LangSmith key.

## Precedence

1. Values saved by the Settings dialog in browser `localStorage` under
   `deep-agent-config`.
2. `NEXT_PUBLIC_*` environment defaults from `.env.local`.

`NEXT_PUBLIC_*` values are bundled into the browser. Do not put secrets in them.

## Frontend environment

Copy `.env.example` to `.env.local` if you want non-default values.

| Variable                             | Default                 | Exposed to browser | Purpose                                                                  |
| ------------------------------------ | ----------------------- | ------------------ | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_LANGGRAPH_API_URL`      | `http://127.0.0.1:2024` | yes                | LangGraph deployment URL                                                 |
| `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID` | `agent`                 | yes                | Graph name or deployed assistant UUID                                    |
| `NEXT_PUBLIC_LANGSMITH_API_KEY`      | empty                   | yes                | Optional; only for a remote LangSmith/Agent Server, not the local server |
| `NEXT_PUBLIC_APP_ORIGIN`             | `http://127.0.0.1:3000` | yes                | Absolute origin used in attachment `fetchUrl`                            |
| `NEXT_PUBLIC_AGENT_MODEL_PROFILES`   | empty                   | yes                | Profile ids for the new-thread picker                                    |
| `STORAGE_DRIVER`                     | `local`                 | no                 | Attachment storage: `local` or `vercel-blob`                             |
| `BLOB_READ_WRITE_TOKEN`              | empty                   | no                 | Required for `vercel-blob`; server-side only                             |
| `UPLOAD_DIR`                         | `.data/uploads`         | no                 | Local attachment storage directory                                       |
| `MAX_IMAGE_UPLOAD_BYTES`             | `10485760` (10 MB)      | no                 | Image upload limit                                                       |
| `MAX_AUDIO_UPLOAD_BYTES`             | `10485760` (10 MB)      | no                 | Audio upload limit                                                       |
| `MAX_PDF_UPLOAD_BYTES`               | `26214400` (25 MB)      | no                 | PDF upload limit                                                         |
| `MAX_DOCUMENT_UPLOAD_BYTES`          | `26214400` (25 MB)      | no                 | Word (.docx) upload limit                                                |
| `MAX_TEXT_UPLOAD_BYTES`              | `1048576` (1 MB)        | no                 | Text-like upload limit                                                   |
| `ALLOWED_EMAILS`                     | empty (required)        | no                 | Comma-separated allowlist for sign-in                                    |
| `DEMO_PASSWORD_HASH`                 | empty (required)        | no                 | bcrypt hash of the shared demo password                                  |
| `AUTH_SECRET`                        | empty (required)        | no                 | HS256 key for the session JWT (32+ characters)                           |
| `AGENT_FILE_SERVICE_TOKEN`           | empty                   | no                 | Shared secret the agent uses to read files                               |

Notes:

- `NEXT_PUBLIC_LANGGRAPH_API_URL` and `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID` must both be
  set for the environment defaults to work. Otherwise the Settings dialog opens on
  first load.
- `NEXT_PUBLIC_AGENT_MODEL_PROFILES` is a build-time comma-separated allowlist of
  agent profile ids. Empty or whitespace hides the picker and preserves the
  current composer. With profiles, new threads offer "Default (server)" plus the
  allowlisted ids; a named choice is sent as `context.requestedProfile` only on
  the first message and is read-only afterwards. Restart/rebuild `dev:web` after
  changing the value. The agent registry remains authoritative: unknown or
  disabled profiles are rejected by the agent and shown in the existing error
  banner. A future agent endpoint or provider catalog can replace the source
  behind the same `ProfileCatalogSource` port without changing the UI.
- `NEXT_PUBLIC_APP_ORIGIN` is only needed when the agent process cannot reach the
  browser origin (for example, when the agent runs in Docker or WSL). The bundled demo
  does not read attachments, but the frontend still builds `fetchUrl` values.
- `STORAGE_DRIVER=vercel-blob` requires `BLOB_READ_WRITE_TOKEN` and fails loudly
  without it (no silent fallback to local storage). `UPLOAD_DIR` only applies to the
  `local` driver and must not be inside `public/`.
- The upload limits are enforced on the client and the server. The server also checks
  MIME types and magic bytes.
- Auth is fail-closed: with `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH`, or `AUTH_SECRET`
  missing, nobody can sign in and `/api/auth/login` returns `CONFIG_ERROR`. There is
  no dev bypass flag.
- `AGENT_FILE_SERVICE_TOKEN` must match `apps/agent/.env`. If it is unset on either
  side, the agent cannot read attachments once auth is enforced.
- Generate the secrets without storing plaintext in the repo:

  ```bash
  node -e "require('bcryptjs').hash(process.argv[1], 10).then(h => console.log(h.replace(/\$/g, '\$')))" 'your-demo-password'
  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  ```

  `.env` files go through Next variable expansion: a raw `$2b$10$…` hash becomes
  an empty string there, so `DEMO_PASSWORD_HASH` must be written as
  `\$2b\$10\$…`. The app unescapes `\$` itself, so a Vercel project setting accepts
  either form. `AUTH_SECRET` and `AGENT_FILE_SERVICE_TOKEN` are base64 and have no
  `$`.

## Auth model

- `ALLOWED_EMAILS` is the only gate for who may sign in; the password is shared.
- The session is a signed JWT (`jose`, HS256) in the httpOnly `demo_session`
  cookie, valid for 7 days, `SameSite=Lax`, `Secure` in production only.
- `src/proxy.ts` (Next 16 renamed middleware to proxy) redirects unauthenticated
  pages to `/login` and answers `401` for API routes. Route handlers still check
  the session themselves, so the proxy is only an optimistic gate.
- Uploads store the session email as `ownerEmail`; `/api/files/<id>` returns the
  file only to that email or to a request carrying `AGENT_FILE_SERVICE_TOKEN`.
  A mismatch is reported as `404` so the response does not confirm the file exists.
- Login throttling is best-effort and in-memory (5 failures per email per 15
  minutes). On serverless each instance keeps its own counter, so it slows brute
  force without being a distributed guarantee.
- The browser still talks to the agent directly; the login page gates the UI and
  file access, not the agent endpoint. The own server is loopback-only by default
  and has no built-in authentication; put it behind a trusted proxy before remote
  exposure.

## Agent backend environment

The agent lives in `apps/agent` (monorepo sibling). Its `.env` holds
`OPENROUTER_API_KEY`, model ids, `FETCH_FILE_ALLOWED_ORIGINS`, attachment limits,
telemetry settings and `AGENT_FILE_SERVICE_TOKEN`. The own Node server also uses
`AGENT_HOST`, `AGENT_PORT`, `AGENT_STORAGE`, `AGENT_DATA_DIR`,
`AGENT_SQLITE_PATH`, `AGENT_CORS_ORIGINS` and `AGENT_GRAPH_ID`; the default state
is `apps/agent/.agent_data/agent.sqlite`. See `apps/agent/.env.example`,
`apps/agent/README.md` and `docs/agent-hosting.md` for the full list and
operations.

### Run telemetry

The agent emits one structured JSON telemetry line per run segment. It is
configured only through `apps/agent/.env`; the web UI has no full telemetry
viewer, but it derives a compact usage line from messages the chat already has:

| Variable                      | Default   | Purpose                                                                                                                     |
| ----------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `RUN_TELEMETRY_SINK`          | `console` | `console`, `jsonl`, `both`, or `off`                                                                                        |
| `RUN_TELEMETRY_JSONL_PATH`    | unset     | Opt-in append-only JSONL file; setting only this enables `both`                                                             |
| `RUN_TELEMETRY_CONTENT_MODE`  | `preview` | `metadata`, `preview` (truncated/redacted), or `full` (explicit opt-in, redacted; may still contain sensitive user content) |
| `RUN_TELEMETRY_PREVIEW_LIMIT` | `400`     | Max characters per preview content string                                                                                   |

Secret-like values (API keys, Authorization/Bearer, cookies, service tokens,
query secrets, data URIs/base64) are redacted before writing in every mode. The
`full` mode is explicit opt-in only and may still contain sensitive user content
even after redaction; use it only for temporary debugging.

Setting only `RUN_TELEMETRY_JSONL_PATH` enables both console and JSONL;
`jsonl` and `both` require the path, invalid values fail at startup, and env
values are read when the agent starts (restart the agent after changing them).
JSONL paths are resolved from `apps/agent`, the parent directory is created
lazily, and the file is never rotated or truncated. JSONL logs are local files on
the agent host and are ephemeral on serverless or temporary container
filesystems. The web app does not read the sinks; the usage summary needs no
configuration and writes no state.

Example:

```dotenv
# apps/agent/.env
RUN_TELEMETRY_JSONL_PATH=./.data/run-logs.jsonl
RUN_TELEMETRY_CONTENT_MODE=preview
```

```bash
# Inspect recent segments
tail -f apps/agent/.data/run-logs.jsonl | jq .
```

See [Run telemetry: how to use it](https://github.com/voitev/ai-file-agent-starter/blob/main/docs/run-telemetry.md) for record
fields, event types, `jq` recipes, HITL segments and redaction details.

## Settings dialog

The Settings dialog stores:

- deployment URL;
- assistant ID;
- optional LangSmith API key (not needed for the local own server).

To reset the UI configuration, clear the `deep-agent-config` key in browser
`localStorage` (for example, in DevTools → Application → Local Storage), then reload.

## Switching the model

The agent uses a model registry with named profiles. The `default` profile
reads per-role model env vars:

- `AGENT_MODEL` (fallback `deepseek/deepseek-v4.1-flash-1017`);
- `STRUCTURED_MODEL` (fallback `openai/gpt-oss-20b`);
- `VISION_MODEL` / `AUDIO_TRANSCRIPTION_MODEL` (no code default; optional and
  fail lazily when their tool is called without a configured model).

The built-in `example` profile uses fixed model ids:
`agent`/`vision` = `deepseek/deepseek-v4.1-flash-1017`,
`structured` = `openai/gpt-oss-20b` (role available in the registry; the
current graph uses the `agent` role for chat), `transcription` =
`qwen/qwen3-asr-1.7b`. Model env vars affect only `default`.

- **Quick change:** set `AGENT_MODEL` / `STRUCTURED_MODEL` / `VISION_MODEL` /
  `AUDIO_TRANSCRIPTION_MODEL` in `apps/agent/.env` and restart the agent.
- **Named profile:** set `AGENT_MODEL_PROFILE=example` in `apps/agent/.env` and
  restart the agent. The named profile is stored on the thread at its first
  run, together with the resolved models for all roles (including
  vision/transcription used by attachment tools). Existing threads keep the
  profile they were created with; create a new thread to switch.
- The agent uses `@langchain/openrouter`; changing the provider requires editing
  `apps/agent/src/providers/openrouter.ts`.

API clients (LangGraph SDK `runs.stream` / `stream.submit`) can select a
profile for a new thread by passing `context: { requestedProfile: "example" }`
(preferred) or `config: { configurable: { requestedProfile: "example" } }`:

```ts
await client.runs.stream(threadId, "agent", {
  input: { messages: [{ role: "user", content: "Hello" }] },
  context: { requestedProfile: "example" },
});

// useStream / stream.submit:
await stream.submit(input, {
  context: { requestedProfile: "example" },
});
```

Explicit selection wins over `AGENT_MODEL_PROFILE`, which wins over `default`.
Once a thread exists, its persisted profile is used for follow-up questions and
for `resume`; requesting a different profile in the same thread is rejected
and requires a new thread (unknown profiles fail with `ModelProfileError`). The
web UI does not expose a profile picker in v1; selection works through env/API
only.

## Related docs

- [Getting started](getting-started.md)
- [Architecture](architecture.md)
- [File handling](file-handling.md)
