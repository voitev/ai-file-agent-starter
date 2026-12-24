# AI File Agent Starter

Reusable starter for a chat assistant that reads attached files: a
DeepAgents/LangGraph agent (`apps/agent`) plus a Next.js chat UI
(`apps/web`) with authenticated uploads and pluggable attachment storage.

This repository is the canonical development monorepo. The public
`voitev/deep-agents-ui` and `voitev/deep-agent-server` repositories are
release exports of the two apps; development happens here only.

## What is inside

```text
apps/web    Next.js 16 / React 19 chat UI (pnpm)
            login, uploads, attachment storage (local or Vercel Blob), chat client
            per-request usage line in chat (model, tokens, time, tool calls)
apps/agent  LangGraph / DeepAgents agent (pnpm)
            fetch_image, fetch_audio, fetch_pdf, fetch_docx, fetch_text
docs/       demo scenarios, roadmap, repository topology and upstream sync
.agents/    project OpenCode skills for web work
```

## Architecture

```text
Browser
  -> /login                     allowlist email + shared demo password
  -> POST /api/uploads          session required; stores ownerEmail
  -> storage                    local (.data/uploads) or Vercel Blob (private)
  -> LangGraph deployment       human message + [[CHAT_ATTACHMENTS]] reference
       -> fetch_* tool          downloads GET /api/files/<uuid>
                                with x-agent-service-token (no user session)
  -> answer in the chat
```

Key properties:

- The browser never sends file bytes to LangGraph. The agent receives a
  textual reference with an absolute `fetchUrl` and downloads the file
  itself through the chat app.
- `/api/files/<uuid>` serves a file only to its owner or to a request
  carrying the shared `AGENT_FILE_SERVICE_TOKEN`. Everything else gets
  `404`, so the endpoint does not confirm that a file exists.
- The agent only downloads from origins listed in
  `FETCH_FILE_ALLOWED_ORIGINS` and only from `/api/files/<uuid>` paths.
- Attachment contents are treated as untrusted data by the agent prompt
  and by every tool.

## Requirements

- Node.js 24+ (`.nvmrc` in `apps/web`)
- pnpm 12.23.0 for both apps — separate lockfiles are committed on purpose
- An OpenRouter API key
- Optional: a Vercel Blob store for durable storage

## Quickstart (local)

### 1. Install dependencies

```bash
pnpm --dir apps/agent install --frozen-lockfile
pnpm --dir apps/agent build
pnpm --dir apps/web install --frozen-lockfile
```

### 2. Agent configuration

```bash
cp apps/agent/.env.example apps/agent/.env
```

Fill in `apps/agent/.env`:

| Variable                      | Required        | Purpose                                                                                                                              |
| ----------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `OPENROUTER_API_KEY`          | yes             | Chat, vision and transcription models                                                                                                |
| `FETCH_FILE_ALLOWED_ORIGINS`  | for attachments | Chat app origins, e.g. `http://127.0.0.1:3000`                                                                                       |
| `AGENT_FILE_SERVICE_TOKEN`    | for attachments | Must equal the value in `apps/web/.env.local`                                                                                        |
| `VISION_MODEL`                | for images      | Any vision-capable model id from OpenRouter (no code default), e.g. `deepseek/deepseek-v4.1-flash-1017`                              |
| `AUDIO_TRANSCRIPTION_MODEL`   | for audio       | Transcription model id (no code default), e.g. `qwen/qwen3-asr-1.7b`                                                                 |
| `AGENT_MODEL`                 | no              | Chat model; defaults to `deepseek/deepseek-v4.1-flash-1017`                                                                          |
| `STRUCTURED_MODEL`            | no              | Structured-output model; defaults to `openai/gpt-oss-20b`                                                                            |
| `AGENT_MODEL_PROFILE`         | no              | Named model profile from registry (e.g. `example`); falls back to `default` profile built from per-role env vars                     |
| `RUN_TELEMETRY_SINK`          | no              | `console` (default), `jsonl`, `both`, or `off`                                                                                       |
| `RUN_TELEMETRY_JSONL_PATH`    | no              | Opt-in JSONL file path (e.g. `./.data/run-logs.jsonl`); append-only, no rotation                                                     |
| `RUN_TELEMETRY_CONTENT_MODE`  | no              | `metadata`, `preview` (default, truncated/redacted), or `full` (explicit opt-in, redacted; may still contain sensitive user content) |
| `RUN_TELEMETRY_PREVIEW_LIMIT` | no              | Max characters per preview content string (default `400`)                                                                            |

#### Model profiles

The agent resolves models through a registry with named profiles:

- `default` — built from env: `AGENT_MODEL` (fallback
  `deepseek/deepseek-v4.1-flash-1017`), `STRUCTURED_MODEL` (fallback
  `openai/gpt-oss-20b`), and optional `VISION_MODEL` /
  `AUDIO_TRANSCRIPTION_MODEL`. Vision/transcription have no code default and
  fail lazily when their tool is called without a configured model.
- `example` — fixed model ids covering every role:
  - `agent` + `vision`: `deepseek/deepseek-v4.1-flash-1017`;
  - `structured`: `openai/gpt-oss-20b` (role available in the registry;
    the current graph uses the `agent` role for chat);
  - `transcription`: `qwen/qwen3-asr-1.7b`.

Model env variables (`AGENT_MODEL`, etc.) affect only the `default` profile;
named profiles use their fixed ids. Selection precedence for a new thread:
explicit `requestedProfile` in the run request → `AGENT_MODEL_PROFILE` env →
`default`. The selected profile is stored in the thread checkpoint and is used
for the chat model and for the `fetch_image` / `fetch_audio` tools. A different
profile in an existing thread is rejected; start a new thread instead.
Environment values are read when the agent starts, so restart the agent
(`pnpm --dir apps/agent start`, or `dev:agent` in the alternative
LangGraph Dev setup) after changing them; existing threads keep the profile they
were created with.

With `NEXT_PUBLIC_AGENT_MODEL_PROFILES` set, the web UI offers a compact picker
on new threads: "Default (server)" leaves the agent default in place, while a
named profile is sent as `context.requestedProfile` on the first message and is
then locked to the thread. With the env unset, no picker is rendered. API
clients using the LangGraph SDK pass the profile on the first run, preferably
via `context` (the `config.configurable` fallback is also accepted):

```ts
await client.runs.stream(threadId, "agent", {
  input: { messages: [{ role: "user", content: "Hello" }] },
  context: { requestedProfile: "example" },
});
```

For `useStream`/`stream.submit`, pass it in the submit options:
`await stream.submit(input, { context: { requestedProfile: "example" } })`.
On a subsequent run or resume, omit it or pass the same id; the persisted
thread profile wins. An unknown profile fails with `ModelProfileError`.

#### Run telemetry

Each logical run is emitted as one structured JSON line per segment (a new
question starts a new `runId`; a HITL resume appends the next segment with the
same `runId`). The default sink is structured JSON on stdout. Setting
`RUN_TELEMETRY_JSONL_PATH` opts into an append-only JSONL file (and, when
`RUN_TELEMETRY_SINK` is unset, keeps the console sink too); the starter does not
rotate or clean the file. `.data/` is gitignored; local files are ephemeral on
serverless or temporary container filesystems, where console logs or an external
sink should be used instead. `preview` is the default content mode. Secret-like values (API
keys, Authorization/Bearer, cookies, service tokens, query secrets, data
URIs/base64) are redacted before writing in every mode. `full` requires explicit
opt-in and may still contain sensitive user content, so use it only for
temporary debugging. The web app has no full telemetry viewer, but it does
provide the build-time model profile picker described above and shows a compact
per-request usage line (model, tokens, wall-clock time, tool-call counts)
derived from messages already loaded by the chat client; it does not read the
sinks and needs no configuration. Inspect logs or set
`RUN_TELEMETRY_SINK=off` to disable telemetry. See
[Run telemetry: how to use it](docs/run-telemetry.md) for JSONL viewing
examples, `jq` recipes, record fields and content-mode details.

### 3. Web configuration

```bash
cp apps/web/.env.example apps/web/.env.local
```

Generate the server-side secrets from `apps/web` (where `bcryptjs` is
installed; never commit them). `AGENT_FILE_SERVICE_TOKEN` must be the same
value in `apps/web/.env.local` and `apps/agent/.env`:

```bash
cd apps/web

# Shared demo password, as a bcrypt hash -> DEMO_PASSWORD_HASH.
# In .env files escape $ as \$; in a Vercel project setting either form works.
node -e "require('bcryptjs').hash(process.argv[1], 10).then(h => console.log(h.replace(/\$/g, '\\$')))" 'your-demo-password'

# Session signing key (HS256, 32+ characters) -> AUTH_SECRET.
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# Shared agent service token -> AGENT_FILE_SERVICE_TOKEN in both env files.
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

cd ../..
```

The copied `apps/web/.env.example` already points the UI at the local
agent: `NEXT_PUBLIC_LANGGRAPH_API_URL=http://127.0.0.1:2024` and
`NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID=agent`.

Then set in `apps/web/.env.local`:

| Variable                           | Purpose                                                                 |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `ALLOWED_EMAILS`                   | Comma-separated allowlist of testers                                    |
| `DEMO_PASSWORD_HASH`               | bcrypt hash of the shared password                                      |
| `AUTH_SECRET`                      | HS256 key for the session cookie                                        |
| `AGENT_FILE_SERVICE_TOKEN`         | Same value as in `apps/agent/.env`                                      |
| `STORAGE_DRIVER`                   | `local` (default) or `vercel-blob`                                      |
| `BLOB_READ_WRITE_TOKEN`            | Required for `vercel-blob`, server-side only                            |
| `NEXT_PUBLIC_APP_ORIGIN`           | Absolute origin used in `fetchUrl`                                      |
| `NEXT_PUBLIC_AGENT_MODEL_PROFILES` | Optional comma-separated profile ids for the web picker; empty hides it |

When set, the composer offers a compact profile picker on new threads only.
"Default (server)" sends no selection; a named profile is sent as
`context.requestedProfile` on the first message and is locked to the thread
afterwards. The list is inlined at build time, so restart/rebuild `dev:web`
after changing it, and keep it in sync with the agent registry — the agent
remains the authority and rejects unknown or disabled profiles.

Auth is fail-closed: if `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH` or
`AUTH_SECRET` is missing, nobody can sign in and `/api/auth/login`
returns `CONFIG_ERROR`. There is no development bypass.

### 4. Run both processes

```bash
pnpm --dir apps/agent start   # own Node server + SQLite on port 2024
npm run dev:web               # Next.js on port 3000
```

`npm run dev:agent` remains available as the alternative LangGraph Dev setup.
The own server keeps threads and graph state in
`apps/agent/.agent_data/agent.sqlite` (gitignored) and does not require
LangSmith or a paid Agent Server plan. See
[docs/agent-hosting.md](docs/agent-hosting.md) for configuration, state reset,
backup, security and troubleshooting.

### 5. Sign in and smoke-test

1. Open `http://127.0.0.1:3000` (or `http://localhost:3000`) — you are
   redirected to `/login`.
2. Sign in with an email from `ALLOWED_EMAILS` and the shared password.
3. If the Settings dialog appears, use Deployment URL
   `http://127.0.0.1:2024` and Assistant ID `agent`.
4. Send a plain text message (no files) — the agent should answer.
5. Attach a file and ask about it. If the agent says it cannot read the
   file, check `FETCH_FILE_ALLOWED_ORIGINS`, `AGENT_FILE_SERVICE_TOKEN`
   and that the agent process can reach `NEXT_PUBLIC_APP_ORIGIN`.

The chat UI calls the agent from the browser, so the agent's CORS allowlist
must contain the exact origin you opened. The own server uses
`AGENT_CORS_ORIGINS` in `apps/agent/.env`; the LangGraph Dev alternative uses
`apps/agent/langgraph.json`. The defaults include `http://localhost:3000` and
`http://127.0.0.1:3000`. If you add another port or host, add it in the right
place and restart the agent, or the UI shows "Could not load assistant
metadata ... Failed to fetch".

Root shortcuts: `npm run dev:web`, `npm run dev:agent`, `npm run verify`
(web format/lint/typecheck/tests/build + agent typecheck, tests and build). The
default agent command is `pnpm --dir apps/agent start`.

### Quickstart: Docker agent + local web

Only `apps/agent` runs in a container; `apps/web` stays a local process on
`:3000`. Requires Docker Desktop (Windows) with the Linux engine running.

1. Copy `apps/agent/.env.docker.example` to `apps/agent/.env.docker` and fill in
   `OPENROUTER_API_KEY` and `AGENT_FILE_SERVICE_TOKEN` (the same value as in
   `apps/web/.env.local`).
2. In `apps/web/.env.local`, set
   `NEXT_PUBLIC_APP_ORIGIN=http://host.docker.internal:3000` and restart
   `npm run dev:web` (existing threads keep their old `fetchUrl`).
3. From the repository root:

```bash
npm run docker:agent:up     # docker compose -f apps/agent/compose.yaml up -d --build
npm run docker:agent:logs   # follow startup logs
```

The agent listens on `127.0.0.1:2024` inside a hardened container
(`read_only`, `tmpfs /tmp`, `cap_drop: ALL`, `no-new-privileges`, `user node`,
published only on loopback). SQLite state lives in the `agent-data` volume at
`/data/agent.sqlite`, so threads and checkpoints survive restarts. Stop with
`npm run docker:agent:down`. See the
[Docker runbook](docs/docker-runbook.md) for step-by-step setup, stopping,
removing the container and switching back to local mode, and
[docs/agent-hosting.md](docs/agent-hosting.md) for configuration details.

To run the file acceptance scenarios without your own files, generate the
demo fixtures with `node scripts/make-demo-fixtures.mjs` and follow
[docs/demo-scenarios.md](docs/demo-scenarios.md).

## Supported attachments

| Kind     | MIME types                                                         | Default limit | Tool                                           |
| -------- | ------------------------------------------------------------------ | ------------- | ---------------------------------------------- |
| Image    | `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif` | 10 MB         | `fetch_image` (vision description)             |
| Audio    | `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/mpeg`, `audio/wav`  | 10 MB         | `fetch_audio` (transcript)                     |
| PDF      | `application/pdf`                                                  | 25 MB         | `fetch_pdf` (text, page range for large files) |
| Document | `.docx`                                                            | 25 MB         | `fetch_docx` (text, tables flattened)          |
| Text     | `.txt`, `.md`, `.csv`, `.json`                                     | 1 MB          | `fetch_text` (strict UTF-8)                    |

- Up to 4 attachments per message, shared across kinds.
- The server validates magic bytes, not just the browser MIME type: a
  renamed binary of an unsupported format is rejected with `415`, while
  a renamed supported format is accepted under its real type.
- Long text is capped at 20,000 characters and DOCX at 50,000
  characters; the agent is instructed to say when content was truncated.
- PDFs larger than 5 MB return `page_selection_required`; the agent asks
  for a page range before downloading.
- Limits are configurable with `MAX_*_UPLOAD_BYTES` (web) and
  `*_MAX_BYTES` / `*_MAX_CHARS` (agent).

Walkthrough of all six demo scenarios: [docs/demo-scenarios.md](docs/demo-scenarios.md).

## Cost of the demo profile

The supported demo profile is local (this quickstart): local web + the own Node
agent server with SQLite + local file storage, with no LangSmith subscription
and no hosting bill. Model tokens are always billed by OpenRouter.

| Component                                | Cost               | Caveat                                                                                                                                                                                                                                        |
| ---------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local web + own agent (SQLite)           | $0 infrastructure  | Node.js 24 on your machine; OpenRouter tokens still apply                                                                                                                     |
| Vercel Hobby (optional web deploy)       | Included           | Serverless request body limit caps uploads; direct-to-Blob upload is roadmap                                                                                                  |
| Vercel Blob (optional web deploy)        | Included quota     | Storage stops when the quota is exhausted; no cleanup job yet                                                                                                                 |
| LangSmith Agent Server (alternative)     | Not used by default | Optional legacy hosting path, not required for the documented setup; verify current pricing if you choose it                                                               |
| OpenRouter                               | Pay per token      | Not free; keep a low budget key and a short-lived demo window                                                                                                                 |

A public stand is not deployed by default (see Deployment); there is no
0 ₽/month public-stand claim. Local infrastructure is free; optional
hosting costs depend on the chosen platforms and must be re-checked at
deploy time.

## Known limitations of the demo profile

- Login throttling is in-memory and per instance: it slows brute force
  but is not a distributed guarantee on serverless.
- No retention policy or orphan cleanup: abandoned drafts leave files.
- No virus scanning; uploaded content is untrusted.
- The browser talks to the agent directly; login gates the UI and file
  access, not the agent endpoint. The own server is loopback-only by default
  (and the container publishes only `127.0.0.1:2024`) and has no built-in
  authentication; put it behind a trusted proxy before any remote exposure.
  Docker isolates the agent process from the host; it is not a sandbox for
  model-driven tool execution, and secrets remain visible to the process.
- DOCX tables are flattened to cell text in reading order.
- Attachment tools read files through the chat app only; there is no
  shared filesystem between web and agent.
- The in-chat usage summary is derived per request from loaded messages: no
  cross-run comparison, wall-clock time includes network/tools/HITL wait, absent
  provider usage shows `n/a`, and errors stay in the stream banner.

Full list: [docs/roadmap.md](docs/roadmap.md).

## Deployment

**Public stand status: not deployed.** This repository is verified and
shown in the local profile (the quickstart above plus
[docs/demo-scenarios.md](docs/demo-scenarios.md)); no public demo URL is
provided, and a live deployment is not required to use the starter.

Deploying is optional and is not part of the current SQLite MVP. The intended
starting topology without LangSmith is the own Node agent server with SQLite on
a single process behind an authenticating reverse proxy, plus the Next.js web
app where convenient. Keep the agent port private, put the public origin in
`AGENT_CORS_ORIGINS`, and keep secrets server-side.

Docker packaging of `apps/agent` is implemented via
`apps/agent/compose.yaml` (see the Docker quickstart above). Web
containerization, an authenticating proxy boundary, PostgreSQL and a shared
run queue/worker model are not included. Do not scale the SQLite backend
horizontally. Any deployment still needs its own environment configuration
and live smoke test; no public stand or paid LangSmith subscription is
required for local use.

## Repository topology

- Development happens **only here**. Public showcases receive code only
  through `git subtree split` exports.
- Upstream `langchain-ai/deep-agents-ui` is never merged: there is no
  merge ancestry by design. Updates are ported by hand on a branch.
- Dependabot is configured at this root only.

Details and the manual upstream sync procedure:
[docs/upstream-sync.md](docs/upstream-sync.md).

## Documentation

- [Using and hosting the agent](docs/agent-hosting.md)
- [Authoring your own agent](docs/agent-authoring.md)
- [Demo scenarios](docs/demo-scenarios.md)
- [Run telemetry: how to use it](docs/run-telemetry.md)
- [Roadmap and extensions](docs/roadmap.md)
- [Starter TODO: model config and run telemetry](docs/starter-todo-model-config-and-run-telemetry.md)
- [Model Lab idea](docs/model-lab-idea.md)
- [Upstream sync and topology](docs/upstream-sync.md)
- [Web app docs](apps/web/docs/getting-started.md) — configuration, file handling, backend contract
- [Agent README](apps/agent/README.md) — tools, ports and composition roots

## AI-assisted development (OpenCode)

Run OpenCode from the repository root so it picks up the root
`AGENTS.md`, the project skills in `.agents/skills/` (`next-dev-loop`,
`vercel-react-best-practices`, `web-design-guidelines`,
`next-performance`, `next-bundle-optimizer` — pinned by
`skills-lock.json`) and the `next-devtools` MCP server from
`opencode.jsonc`. The MCP version is pinned (`next-devtools-mcp@0.4.2`)
and only answers while `npm run dev:web` is running on port 3000.
Check with `/skills` and `/mcps` inside OpenCode. Skill sources and
the update procedure are documented in `docs/upstream-sync.md`;
web design tokens are recorded in `apps/web/DESIGN.md`.

## License

MIT. `apps/web` is based on
[langchain-ai/deep-agents-ui](https://github.com/langchain-ai/deep-agents-ui) (MIT).
