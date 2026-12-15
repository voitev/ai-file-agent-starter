# AI File Agent Starter

Reusable starter: a DeepAgents/LangGraph chat agent (`apps/agent`) plus a
Next.js chat UI (`apps/web`) with file attachments. This repository is the
canonical development monorepo; the public `voitev/deep-agents-ui` and
`voitev/deep-agent-server` repositories are release exports of the two apps.

## Layout

```text
apps/web    Next.js chat UI (pnpm) — uploads, attachment storage, chat client
apps/agent  LangGraph agent with fetch_image / fetch_audio / fetch_pdf / fetch_text tools (npm)
docs/       architecture, upstream sync, file handling, demo scenarios
```

## Local quickstart

Requires Node.js 24+ and pnpm.

1. Agent (port 2024):

   ```bash
   cp apps/agent/.env.example apps/agent/.env
   # set OPENROUTER_API_KEY (and FETCH_FILE_ALLOWED_ORIGINS=http://127.0.0.1:3000 for attachments)
   npm --prefix apps/agent ci
   npm --prefix apps/agent run dev
   ```

2. Web UI (port 3000):

   ```bash
   cp apps/web/.env.example apps/web/.env.local
   pnpm --dir apps/web install --frozen-lockfile
   pnpm --dir apps/web dev
   ```

3. Open `http://127.0.0.1:3000`. If prompted for connection settings
   (Settings dialog), use Deployment URL `http://127.0.0.1:2024` and
   Assistant ID `agent`, then send a plain text message — no files needed
   for the first smoke test.

Root shortcuts: `npm run dev:agent`, `npm run dev:web`, `npm run verify`
(web verify + agent typecheck & tests).

See `docs/upstream-sync.md` for how this monorepo relates to the public
showcase repositories and to the upstream `langchain-ai/deep-agents-ui`.
