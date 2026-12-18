# Deep Agents UI

Next.js 16 / React 19 chat UI for a DeepAgents / LangGraph deployment, with
authenticated file attachments. Based on
[langchain-ai/deep-agents-ui](https://github.com/langchain-ai/deep-agents-ui) (MIT).

This app is developed as `apps/web` in the
[`ai-file-agent-starter`](https://github.com/voitev/ai-file-agent-starter) monorepo,
next to the reference agent (`apps/agent`) that reads the attachments. The agent is a
separate LangGraph deployment; this repository contains only the frontend.

## Features

- Streaming chat with a thread list and history.
- DeepAgents state: `todos` and `files`.
- Tool calls and subagents rendered in the chat.
- Compact per-request usage line under the assistant answer (model, tokens,
  wall-clock time, tool-call counts).
- Optional model-profile picker on new threads from a build-time allowlist;
  the chosen profile is locked to the thread afterwards.
- HITL approval cards with approve, edit, reject, and resume after reload.
- Attachment upload for images, audio, PDF, DOCX, and text-like files, validated on
  the server by magic bytes.
- Allowlist sign-in with a shared demo password and an httpOnly session cookie.
- Per-file ownership: a file is served to its owner or to the agent's service token.
- Pluggable storage: local filesystem for development, private Vercel Blob for
  durable deployments.
- Settings dialog with `NEXT_PUBLIC_*` defaults and browser-local overrides.

## Architecture

```text
Browser
  -> /login                     allowlist + shared demo password
  -> src/app/page.tsx
  -> ClientProvider -> ChatProvider -> useChat -> ChatInterface
  -> POST /api/uploads / GET /api/files/[id]   (local or Vercel Blob storage)

Agent backend (for example the own Node server in apps/agent with SQLite)
  -> graph "agent" (LangGraph SDK HTTP protocol)
  -> fetch_image / fetch_audio / fetch_pdf / fetch_docx / fetch_text
```

See [docs/architecture.md](docs/architecture.md) for the data flow and the
frontend/backend boundary, and [docs/backend-contract.md](docs/backend-contract.md) for
the message format.

## Prerequisites

- Node.js 24 (`.nvmrc`)
- pnpm
- A compatible LangGraph backend to talk to (the starter's own Node server in `apps/agent` is the reference; `npm --prefix apps/agent run start`; no LangSmith account required)
- Optional: a Vercel Blob store for durable attachment storage

## Quick start

```bash
pnpm install
cp .env.example .env.local
```

Set at least `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH` and `AUTH_SECRET` in `.env.local`
(see [docs/configuration.md](docs/configuration.md); the app fails closed without them),
then:

```bash
pnpm dev
```

Open <http://127.0.0.1:3000>, sign in, and — if the Settings dialog appears — use the
deployment URL and assistant ID of your backend (`http://127.0.0.1:2024` and `agent`
for the starter agent).

To run the full stack with attachments, start the starter agent as well:

```bash
npm --prefix ../agent run dev
```

and keep `AGENT_FILE_SERVICE_TOKEN` identical on both sides.

## Checks

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test            # vitest: uploads, auth, usage summary, model profiles, session, rate limit
pnpm verify          # all of the above plus build
```

Automated tests cover `src/lib/uploads`, `src/lib/auth`, `src/lib/usage-summary`
and `src/lib/model-profiles` (pure helpers). Modules that import `next/*` (route
handlers, `proxy.ts`) are covered
by runtime smoke checks, not by unit tests.

## Documentation

- [Getting started](docs/getting-started.md)
- [Architecture](docs/architecture.md)
- [Configuration](docs/configuration.md)
- [HITL and tool approvals](docs/hitl.md)
- [File handling and storage](docs/file-handling.md)
- [Backend contract](docs/backend-contract.md)
- [Roadmap and limitations](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Changelog](CHANGELOG.md)

## Known limitations

- Login throttling is in-memory and per instance.
- No retention policy, orphan cleanup, or virus scanning.
- The browser talks to the LangGraph deployment directly; login gates the UI and file
  access, not the agent endpoint.
- The optional LangSmith API key is stored in the browser when entered in Settings.
- Duplicate same-name tool calls in one interrupt are ambiguous.
- The usage summary is derived per request from loaded messages: no run comparison,
  wall-clock time includes network/tools/HITL wait, missing token data shows `n/a`,
  and errors use the stream banner only.

See [docs/roadmap.md](docs/roadmap.md) for the full list.

## Attribution

This project is based on
[langchain-ai/deep-agents-ui](https://github.com/langchain-ai/deep-agents-ui),
licensed under the MIT License.

Modifications Copyright (c) 2026 voitev. See [LICENSE](LICENSE).
