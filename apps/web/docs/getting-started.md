# Getting Started

This guide starts the frontend and the bundled demo backend from a clean checkout.

## Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm
- An OpenRouter API key
- Optional: a LangSmith API key for deployed LangGraph applications

## 1. Install dependencies

```bash
pnpm install
```

This installs both the frontend and the `examples/demo-agent` workspace package.

## 2. Configure the demo backend

```bash
cp examples/demo-agent/.env.example examples/demo-agent/.env
```

Edit `examples/demo-agent/.env`:

```env
OPENROUTER_API_KEY=your-key-here
AGENT_MODEL=deepseek/deepseek-v4.1-flash-1017
```

`AGENT_MODEL` is optional. The default is `deepseek/deepseek-v4.1-flash-1017`.

## 3. Configure the frontend (optional)

```bash
cp .env.example .env.local
```

The defaults in `.env.example` already point at the local demo backend:

```env
NEXT_PUBLIC_LANGGRAPH_API_URL=http://127.0.0.1:2024
NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID=agent
```

The Settings dialog overrides these values and stores them in browser `localStorage`
under `deep-agent-config`.

## 4. Run both processes

```bash
# terminal 1
pnpm demo:dev

# terminal 2
pnpm dev
```

`pnpm demo:dev` runs `langgraphjs dev --no-browser`. When it is ready, it prints the
API URL, usually `http://localhost:2024` or `http://127.0.0.1:2024`.

Open <http://localhost:3000>, click **Settings**, and use:

- Deployment URL: `http://127.0.0.1:2024`
- Assistant ID: `agent`

## 5. Try the demo

Send a short paragraph, for example:

> Today was a wonderful day. I met my friends, walked in the park, and enjoyed the
> sunshine.

The agent will propose a mood and wait for approval:

1. **Approve** creates the ASCII drawing for the proposed mood.
2. **Edit** changes the mood and reason; the drawing follows the edited mood.
3. **Reject** skips the drawing and lets the agent ask for clarification.

The demo is text-only. Attaching a file does not make the agent read it; the agent asks
you to paste the text instead.

## Checks

```bash
pnpm typecheck       # frontend + demo backend
pnpm demo:typecheck
pnpm verify          # format, lint, typecheck, build
```

There is no automated test suite in v0.1.0.

## Troubleshooting

### Connection refused

- Make sure `pnpm demo:dev` is running and printed the API URL.
- Check the deployment URL in Settings.
- The frontend and backend must both be reachable from the browser.

### Wrong assistant ID

The demo graph ID is `agent` (from `examples/demo-agent/langgraph.json`). Use exactly
`agent` in Settings unless you deployed a graph with a different ID.

### CORS errors

The demo `langgraph.json` allows `http://localhost:3000` and
`http://127.0.0.1:3000`. If you use a different origin, add it to
`examples/demo-agent/langgraph.json` and restart the backend.

### `localhost` vs `127.0.0.1`

Both are allowed for the demo backend. If one fails, try the other. If the agent runs
in Docker or WSL, use an address the agent process can reach.

### Missing OpenRouter key

If the graph fails to start, check that `examples/demo-agent/.env` exists and contains
`OPENROUTER_API_KEY`. The key is required by `ChatOpenRouter` at graph creation time.

### `langgraph` vs `langgraphjs`

The `@langchain/langgraph-cli` package exposes the `langgraphjs` binary. Use
`pnpm demo:dev`; it calls the correct command. Running `langgraph dev` directly may
fail with "command not found".

### Node version

Use Node.js 24. Other versions may work, but Node 24 is what CI and `.nvmrc` use.

## Next steps

- [Architecture](architecture.md)
- [Configuration](configuration.md)
- [HITL and tool approvals](hitl.md)
- [File handling](file-handling.md)
- [Demo agent README](../examples/demo-agent/README.md)
