# Deep Agents UI

A starter template for building a chat UI on top of a DeepAgents / LangGraph deployment.
It is based on [langchain-ai/deep-agents-ui](https://github.com/langchain-ai/deep-agents-ui)
(MIT) and adds a small text-only demo agent for local development.

The frontend is a standalone Next.js application. It connects to a separately running
LangGraph deployment; the bundled demo is started with `pnpm demo:dev` from
`examples/demo-agent`.

## Features

- Streaming chat with a thread list and history.
- DeepAgents state: `todos` and `files`.
- Tool calls and subagents rendered in the chat.
- HITL approval cards with approve, edit, reject, and resume after reload.
- Attachment upload UI for images, audio, PDF, and TXT. The bundled demo agent is
  text-only and does not read attachments; the upload and storage pipeline is a
  frontend feature.
- Local attachment storage for development.
- Settings dialog with `NEXT_PUBLIC_*` defaults and browser-local overrides.

## Architecture

```text
Browser
  -> src/app/page.tsx
  -> ClientProvider -> ChatProvider -> useChat -> ChatInterface
  -> POST /api/uploads / GET /api/files/[id]   (local attachment storage)

LangGraph deployment (examples/demo-agent)
  -> graph "agent"
  -> propose_mood (HITL) -> model-generated ASCII art
```

See [docs/architecture.md](docs/architecture.md) for the data flow and the
frontend/backend boundary.

## Prerequisites

- Node.js 24
- pnpm
- An OpenRouter API key for the bundled demo backend
- Optional: a LangSmith API key

## Quick start

```bash
pnpm install

# Optional frontend defaults. You can also configure everything in Settings.
cp .env.example .env.local

# Demo backend configuration.
cp examples/demo-agent/.env.example examples/demo-agent/.env
# Set OPENROUTER_API_KEY in examples/demo-agent/.env.
```

Run the demo backend and the frontend in separate terminals:

```bash
# terminal 1
pnpm demo:dev

# terminal 2
pnpm dev
```

Open <http://localhost:3000>, open **Settings**, and use:

- Deployment URL: `http://127.0.0.1:2024`
- Assistant ID: `agent`

Send a short paragraph, approve or edit the proposed mood, and the agent will draw a
small ASCII picture for the confirmed mood.

## Configuration

Runtime configuration is resolved as:

1. Values saved by the **Settings** dialog in browser `localStorage`
   (`deep-agent-config`).
2. `NEXT_PUBLIC_*` environment defaults from `.env.local`.

See [docs/configuration.md](docs/configuration.md) for the full environment table.

## Checks

```bash
pnpm typecheck       # frontend + demo backend
pnpm demo:typecheck
pnpm verify          # format, lint, typecheck, build
```

There is no automated test suite in v0.1.0. The demo is verified with the manual
scenarios in [examples/demo-agent/README.md](examples/demo-agent/README.md).

## Documentation

- [Getting started](docs/getting-started.md)
- [Architecture](docs/architecture.md)
- [Configuration](docs/configuration.md)
- [HITL and tool approvals](docs/hitl.md)
- [File handling and local storage](docs/file-handling.md)
- [Backend contract](docs/backend-contract.md)
- [Roadmap and limitations](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Changelog](CHANGELOG.md)

## Known limitations

- No automated tests in v0.1.0.
- The bundled demo agent is text-only; it does not read uploaded attachments.
- Attachment storage is local-development only: no authentication, rate limiting,
  retention policy, or virus scanning.
- The LangSmith API key is stored in the browser when entered in Settings.
- Duplicate same-name tool calls in one interrupt are ambiguous.
- The demo model requires an OpenRouter API key.

See [docs/roadmap.md](docs/roadmap.md) for the full list.

## Attribution

This project is based on
[langchain-ai/deep-agents-ui](https://github.com/langchain-ai/deep-agents-ui),
licensed under the MIT License.

Modifications Copyright (c) 2026 voitev. See [LICENSE](LICENSE).
