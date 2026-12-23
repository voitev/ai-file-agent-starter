# Using and hosting the agent (SQLite MVP)

This guide covers the default local setup: `apps/agent` runs in its own Node
process with SQLite state, and `apps/web` connects to it through the existing
LangGraph SDK. No LangSmith account, Agent Server deployment or paid hosting
plan is required. Model tokens are still billed by the model provider
(OpenRouter in the reference setup).

## Quick start

Requirements: Node.js 24+, pnpm 12.23.0, and an OpenRouter API key.

```bash
pnpm --dir apps/agent install --frozen-lockfile
pnpm --dir apps/agent build
pnpm --dir apps/web install --frozen-lockfile

cp apps/agent/.env.example apps/agent/.env
cp apps/web/.env.example apps/web/.env.local
```

Fill in at least:

- `apps/agent/.env`: `OPENROUTER_API_KEY`;
- `apps/web/.env.local`: `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH`, `AUTH_SECRET`.

Generate the web secrets from `apps/web` as described in the
[root quickstart](../../README.md#quickstart-local). The same
`AGENT_FILE_SERVICE_TOKEN` must be set in both `.env` files if attachments are
used.

Start both processes from the repository root:

```bash
pnpm --dir apps/agent start   # agent on http://127.0.0.1:2024
npm run dev:web               # UI on http://127.0.0.1:3000
```

Open <http://127.0.0.1:3000>, sign in, and start a thread. The default web
configuration points at `http://127.0.0.1:2024` and assistant `agent`.

`npm run dev:agent` is still available as the LangGraph Dev alternative. The
own server is the default documented way to run without LangSmith.

## Server configuration

The agent loads `apps/agent/.env` (values already present in the process
environment take precedence). Restart the server after changing environment
values.

| Variable             | Default                    | Purpose                                                        |
| -------------------- | -------------------------- | -------------------------------------------------------------- |
| `AGENT_HOST`         | `127.0.0.1`                | Listen address; keep loopback unless a proxy fronts the server |
| `AGENT_PORT`         | `2024`                     | Listen port                                                    |
| `AGENT_STORAGE`      | `sqlite`                   | Storage backend; only `sqlite` is implemented                  |
| `AGENT_DATA_DIR`     | `.agent_data`              | Data directory, relative to `apps/agent`                       |
| `AGENT_SQLITE_PATH`  | `<data dir>/agent.sqlite`  | Optional explicit SQLite file path                             |
| `AGENT_CORS_ORIGINS` | localhost/127.0.0.1 UI origins | Comma-separated browser origins allowed to call the server  |
| `AGENT_GRAPH_ID`     | `agent`                    | Graph id exposed by the server                                 |

`AGENT_CORS_ORIGINS` is the own server's equivalent of
`langgraph.json`'s `http.cors.allow_origins`. It must contain the exact origin
shown in the browser address bar. The default includes
`http://localhost:3000`, `http://127.0.0.1:3000` and
`http://localhost:5173`.

For attachments, also configure:

```dotenv
# apps/agent/.env
FETCH_FILE_ALLOWED_ORIGINS=http://127.0.0.1:3000
AGENT_FILE_SERVICE_TOKEN=<same value as apps/web/.env.local>
```

If you open the UI on another origin or port, add that origin to both
`AGENT_CORS_ORIGINS` and `FETCH_FILE_ALLOWED_ORIGINS`, and update
`NEXT_PUBLIC_APP_ORIGIN` in `apps/web/.env.local`. Restart the agent after
changing these values.

## Model profiles and telemetry

Model profiles, environment variables and per-thread selection are unchanged
from the [agent README](../../apps/agent/README.md#model-profiles). Set
`AGENT_MODEL`, `VISION_MODEL`, `AUDIO_TRANSCRIPTION_MODEL` or
`AGENT_MODEL_PROFILE` in `apps/agent/.env`, then restart the server. The web
picker is enabled with `NEXT_PUBLIC_AGENT_MODEL_PROFILES`.

Run telemetry keeps the same contract: console JSON by default, optional
append-only JSONL through `RUN_TELEMETRY_JSONL_PATH`, `preview` content mode by
default. See [Run telemetry: how to use it](run-telemetry.md). The default SQLite
file is under `.agent_data/`, which is gitignored.

## State, restart and reset

One server process owns one SQLite database. On startup it creates a lock file
next to the database; a second server pointed at the same database fails with
the owning PID. The lock also records the owning process's start timestamp, so
a stale lock from a crashed process (including a restarted container where PID
is reused) is replaced automatically.

- **Restart:** stop the process with `Ctrl+C` and start it again. Threads,
  checkpoints, profile ids and the model profile state are preserved.
- **Interrupted runs:** runs execute inside the server process. A run that was
  active when the process stopped becomes an error and is not replayed.
  A thread paused for human approval stays resumable through its checkpoint.
- **Backup:** stop the server, then copy the SQLite file (and any `-wal`/`-shm`
  files if present) from `AGENT_DATA_DIR`; start it again afterwards.
- **Reset:** stop the server and delete `apps/agent/.agent_data/` (or the
  configured database path). Deleting the database removes all threads and
  graph state.

Do not delete or replace the database while the server is running. Do not run
two server instances against the same SQLite file.

## Security and deployment boundary

The MVP has no built-in authentication on the agent HTTP endpoint. It listens
on loopback by default and is intended to run locally or behind a trusted
reverse proxy/private network. Login in the web app protects the UI and file
uploads, not direct requests to the agent port.

Before exposing the agent remotely, put authentication and TLS in a proxy in
front of it, keep the proxy origin in `AGENT_CORS_ORIGINS`, and keep
`OPENROUTER_API_KEY` and `AGENT_FILE_SERVICE_TOKEN` server-side. Do not put
secrets into `NEXT_PUBLIC_*` variables. A public deployment is not part of this
MVP.

PostgreSQL and a shared run queue/multi-worker execution are deliberately
deferred. The state and persistence boundaries are kept replaceable, but only
the single-process SQLite setup is implemented and supported today. Docker
packaging of the agent is implemented as described below; web containerization
and an authenticating proxy boundary are not included.

## Container/Docker deployment (agent only)

For a step-by-step PowerShell runbook covering setup, stopping, disabling and
deleting the container, and switching back to local mode, see
[Docker runbook](docker-runbook.md).

`apps/agent/Dockerfile`, `apps/agent/.dockerignore` and
`apps/agent/compose.yaml` package the unchanged `dist/server.js` entrypoint for
Docker Desktop (Windows, Linux engine). `apps/web` stays a local process on
`:3000`. The multi-stage image builds on `node:24-bookworm-slim` with pnpm
12.23.0, builds `better-sqlite3` and installs `sharp`'s Linux prebuilt binary,
then keeps only production `node_modules`, `dist/` and `package.json` in the
runner. Secrets are injected at runtime through `env_file`, never baked in.

Container settings (hardening):

- `USER node` (uid 1000), `read_only: true`, `tmpfs: ["/tmp"]`,
  `cap_drop: ["ALL"]`, `security_opt: ["no-new-privileges:true"]`,
  `pids_limit: 256`, `mem_limit: 2g`, `restart: unless-stopped`;
- port published only on `127.0.0.1:2024`;
- `AGENT_HOST=0.0.0.0`, `AGENT_PORT=2024`, `AGENT_DATA_DIR=/data`,
  `NODE_ENV=production` are set explicitly in compose `environment` so
  `.env.docker` cannot override them;
- `HEALTHCHECK` calls `GET http://127.0.0.1:2024/assistants/agent` via
  `node -e "fetch(...)"` and checks `res.ok` (the slim image has no curl/wget);
- named volume `agent-data` mounted at `/data` keeps
  `/data/agent.sqlite` (plus WAL/SHM and the `.lock` file) across restarts.

Setup:

1. `cp apps/agent/.env.docker.example apps/agent/.env.docker` and fill in
   `OPENROUTER_API_KEY` and `AGENT_FILE_SERVICE_TOKEN` (same value as in
   `apps/web/.env.local`).
2. In `apps/web/.env.local`, set
   `NEXT_PUBLIC_APP_ORIGIN=http://host.docker.internal:3000` and restart
   `npm run dev:web`.
3. From the repository root:

```bash
npm run docker:agent:up     # build + start detached
npm run docker:agent:logs   # follow logs
npm run docker:agent:down   # stop and remove the container (volume is kept)
```

Start logs should show `Agent server listening on http://0.0.0.0:2024` and
`SQLite state: /data/agent.sqlite (storage=sqlite)`;
`curl http://127.0.0.1:2024/assistants/agent` returns `200`.

Container env differences from local mode:

| Variable | Container value | Reason |
| --- | --- | --- |
| `AGENT_CORS_ORIGINS` | `http://127.0.0.1:3000,http://localhost:3000` | Exact browser origin (the browser still opens the web at `127.0.0.1:3000`) |
| `FETCH_FILE_ALLOWED_ORIGINS` | `http://host.docker.internal:3000` | Must match `NEXT_PUBLIC_APP_ORIGIN` and be reachable from the container |
| `RUN_TELEMETRY_JSONL_PATH` | `/data/run-logs.jsonl` if used | Only `/data` (and `/tmp`) is writable under `read_only: true`; default console sink requires no path |

The `host.docker.internal:host-gateway` extra host maps to the Windows host;
on Linux Docker Engine the web dev server must also listen on the Docker bridge
interface (or the equivalent host address must be allowlisted). Exactly one
container may own the SQLite volume at a time. Owner-lock records the process
start timestamp, so a killed container's lock with reused PID 1 is recognized
as stale on the next start without manual `.lock` deletion.

Docker isolates the agent process from the host; it is **not** a sandbox for
model-driven tool execution, and secrets are readable by the process. A reverse
proxy must provide authentication and TLS before any remote exposure; the agent
endpoint itself still has no built-in auth.

## Using the SDK directly

The unchanged web SDK protocol is also available to scripts and other clients:

```ts
import { Client } from "@langchain/langgraph-sdk";

const client = new Client({ apiUrl: "http://127.0.0.1:2024" });
const thread = await client.threads.create();

for await (const chunk of client.runs.stream(thread.thread_id, "agent", {
  input: { messages: [{ role: "user", content: "Hello" }] },
  context: { requestedProfile: "default" },
})) {
  // consume values / messages / updates / end events
}
```

Human-in-the-loop resume keeps the existing command shape:

```ts
await client.runs.stream(thread.thread_id, "agent", {
  input: null,
  command: { resume: { approved: true, editedAction: { /* ... */ } } },
});
```

Assistant discovery and thread search are implemented for the web UI:
assistants are read-only from the configured graph registry, and thread
search supports pagination, metadata, status and state values. Full LangGraph
Agent Server parity is not provided — assistant versioning, the store, crons,
webhooks, MCP, A2A and durable run replay are unsupported.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `EADDRINUSE` on port 2024 | Another agent/dev server is running; stop it or set `AGENT_PORT` and update the web deployment URL |
| `Data path is already owned...` | Another server owns that SQLite file; stop it. If the PID is gone, remove the stale `.lock` file next to the database |
| UI shows assistant metadata error / `Failed to fetch` | Agent is running, port matches the UI Deployment URL, browser origin is in `AGENT_CORS_ORIGINS` |
| Agent cannot read an attachment | Origin is in `FETCH_FILE_ALLOWED_ORIGINS`, `AGENT_FILE_SERVICE_TOKEN` matches web, and the agent can reach `NEXT_PUBLIC_APP_ORIGIN` |
| `URL_NOT_ALLOWED` from `fetch_text`/other tool | The attachment origin is missing from `FETCH_FILE_ALLOWED_ORIGINS`; restart the agent |
| Threads disappeared after restart | You changed `AGENT_DATA_DIR` or started with a different working directory/database path |
| A run failed after restart | Active in-process runs are not replayed; start the question again. Interrupted threads remain resumable |
| Model profile error | Profile id is unknown/disabled or differs from the thread's persisted profile; start a new thread |
| Container cannot reach the web (`DOWNLOAD_FAILED` / `TIMEOUT` on attachments) | `extra_hosts: host.docker.internal:host-gateway` is present, the local `dev:web` listens on an interface reachable from the bridge, and `NEXT_PUBLIC_APP_ORIGIN` equals `FETCH_FILE_ALLOWED_ORIGINS` (`http://host.docker.internal:3000`) |
| `URL_NOT_ALLOWED` in Docker after switching modes | Set `NEXT_PUBLIC_APP_ORIGIN=http://host.docker.internal:3000`, restart `dev:web`, and start a **new thread**: old threads keep their saved `fetchUrl` with the previous origin |
| `EADDRINUSE` when starting the container | A local agent or LangGraph Dev is already listening on `127.0.0.1:2024`; stop `pnpm --dir apps/agent start` / `npm run dev:agent` first |
| `Data path is already owned...` in Docker | Another container owns the `agent-data` volume; stop it. A stale lock from a killed container with PID 1 is replaced automatically (lock stores the process start marker) |
| Write error with `read_only: true` | SQLite and the lock live in `/data`, `sharp` uses memory/`/tmp`; if JSONL telemetry fails, set `RUN_TELEMETRY_JSONL_PATH=/data/run-logs.jsonl` (or use the default console sink) |
| Linux Docker Engine: `host.docker.internal` or web unreachable from bridge | Ensure Docker provides `host-gateway` and the web dev server binds a bridge-reachable address; add the exact origin to `FETCH_FILE_ALLOWED_ORIGINS` |
