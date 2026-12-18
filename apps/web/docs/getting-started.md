# Getting Started

This guide starts the chat UI against the reference agent from the starter monorepo.
The frontend works with any LangGraph deployment; the commands below assume
`apps/agent` is available next to this app.

## Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm
- An OpenRouter API key for the reference agent
- Optional: a Vercel Blob store for durable attachment storage

## 1. Install dependencies

```bash
pnpm install
```

## 2. Configure the frontend

```bash
cp .env.example .env.local
```

At minimum, set the sign-in secrets (the app fails closed without them):

```env
ALLOWED_EMAILS=you@example.com
DEMO_PASSWORD_HASH=\$2b\$10\$...
AUTH_SECRET=<32+ random characters>
```

Generate them without storing plaintext:

```bash
node -e "require('bcryptjs').hash(process.argv[1], 10).then(h => console.log(h.replace(/\$/g, '\\$')))" 'your-demo-password'
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

In `.env` files `$` must be escaped as `\$`, because Next expands `$variables`.
The session cookie is signed with `AUTH_SECRET` and lasts 7 days.

The defaults in `.env.example` already point at the local agent:

```env
NEXT_PUBLIC_LANGGRAPH_API_URL=http://127.0.0.1:2024
NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID=agent
```

The Settings dialog overrides these values and stores them in browser `localStorage`
under `deep-agent-config`.

## 3. Start the reference agent

From the monorepo root:

```bash
cp apps/agent/.env.example apps/agent/.env
# set OPENROUTER_API_KEY, FETCH_FILE_ALLOWED_ORIGINS=http://127.0.0.1:3000,
# VISION_MODEL, AUDIO_TRANSCRIPTION_MODEL and the shared AGENT_FILE_SERVICE_TOKEN
pnpm --dir apps/agent install --frozen-lockfile
pnpm --dir apps/agent build
pnpm --dir apps/agent start
```

The own Node server listens on `http://127.0.0.1:2024`, exposes the graph
`agent`, and stores threads and checkpoints in
`apps/agent/.agent_data/agent.sqlite`. It does not require LangSmith or a paid
Agent Server plan. `npm run dev:agent` remains available as the LangGraph Dev
alternative. For configuration, state reset, security and troubleshooting, see
the monorepo guide `docs/agent-hosting.md`.

If you use a different backend, point `NEXT_PUBLIC_LANGGRAPH_API_URL` (or the Settings
dialog) at it instead.

## 4. Run the frontend

```bash
pnpm dev
```

Open <http://127.0.0.1:3000>, sign in with an allowlisted email and the shared demo
password, and confirm the Settings dialog uses:

- Deployment URL: `http://127.0.0.1:2024`
- Assistant ID: `agent`

## 5. Try the demo

Send a text message first:

> Summarize the difference between a PDF and a DOCX attachment.

Then attach a file and ask about it. The agent reads attachments through
`GET /api/files/<uuid>`, using the shared `AGENT_FILE_SERVICE_TOKEN` instead of a user
session. If it says it cannot read the file, check:

- `FETCH_FILE_ALLOWED_ORIGINS` on the agent lists `http://127.0.0.1:3000`;
- `AGENT_FILE_SERVICE_TOKEN` is identical in `apps/web/.env.local` and
  `apps/agent/.env`;
- the agent process can reach `NEXT_PUBLIC_APP_ORIGIN`.

All six demo scenarios with expected answers are in the starter monorepo:
`docs/demo-scenarios.md`.

## Checks

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm verify          # format, lint, typecheck, test, build
```

## Troubleshooting

### Redirected to `/login` in a loop

The session cookie is not being stored. `Secure` is set only in production, so plain
`http://127.0.0.1:3000` works locally; a wrong `AUTH_SECRET` invalidates the cookie on
every request. Re-check `.env.local` and restart the dev server.

### Login returns `CONFIG_ERROR`

`ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH` or `AUTH_SECRET` is missing or the hash lost its
`\$` escapes. The app fails closed by design.

### Connection refused

- Make sure the agent is running and printed its API URL.
- Check the deployment URL in Settings.
- The frontend and backend must both be reachable from the browser.
- If you started `pnpm --dir apps/agent start` and got an ownership
  error, another process still owns the SQLite file; stop it or use a different
  `AGENT_DATA_DIR`.

### Wrong assistant ID

The reference agent's graph ID is `agent` (from `apps/agent/langgraph.json`). Use
exactly `agent` unless you deployed a graph with a different ID.

### CORS errors

The reference own server allows the origins in `AGENT_CORS_ORIGINS`, and
attachment downloads use `FETCH_FILE_ALLOWED_ORIGINS`. The LangGraph Dev
alternative uses `langgraph.json` for CORS. If you use a different origin, add
it to the right place and restart the agent.

### `localhost` vs `127.0.0.1`

Both work locally. If the agent runs in Docker or WSL, use an address the agent process
can reach and set `NEXT_PUBLIC_APP_ORIGIN` accordingly.

### Agent cannot read an attachment

`401` from `/api/files/<id>` means the service token does not match between the two
apps. `404` means the file belongs to another user and no valid token was sent.

### Node version

Use Node.js 24. Other versions may work, but Node 24 is what CI and `.nvmrc` use.

## Next steps

- [Architecture](architecture.md)
- [Configuration](configuration.md)
- [HITL and tool approvals](hitl.md)
- [File handling](file-handling.md)
- [Backend contract](backend-contract.md)
