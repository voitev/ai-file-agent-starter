# Docker runbook: agent in a container, web on the host

This runbook covers the second run mode of the starter: **only `apps/agent`**
runs in Docker, while `apps/web` stays a local Next.js process on `:3000`. The
container uses the same `dist/server.js` entrypoint, graph, `fetch_*` tools,
HITL contract and LangGraph SDK protocol as local mode — only environment
variables and the process location change.

Target environment: Docker Desktop on Windows with the Linux engine. Linux
Docker Engine notes are called out separately below.

> **Security boundary:** the container isolates the agent process from the
> host; it is not a sandbox for model-driven tool execution. Secrets
> (`OPENROUTER_API_KEY`, `AGENT_FILE_SERVICE_TOKEN`) are readable by the
> process and are injected through `env_file`, never baked into the image. The
> agent endpoint has no built-in authentication and is published only on
> `127.0.0.1:2024`.

## Prerequisites

- Docker Desktop running with the Linux engine:

  ```powershell
  docker info --format '{{.OSType}}'   # linux
  docker version --format '{{.Server.Version}}'
  ```

- Node.js 24+ and pnpm 12.23.0 for the local web app and the local agent mode.
- `apps/web/.env.local` already configured (`ALLOWED_EMAILS`,
  `DEMO_PASSWORD_HASH`, `AUTH_SECRET`, `AGENT_FILE_SERVICE_TOKEN`). See the
  [root quickstart](../README.md#quickstart-local) if needed.
- Port `127.0.0.1:2024` is free. If a local agent or LangGraph Dev is running,
  stop it first (`pnpm --dir apps/agent start` / `npm run dev:agent`).
- An active OpenRouter API key.

All commands below are PowerShell, run from the repository root. On Linux or
macOS, use the equivalent shell commands.

## 1. Configure secrets and origins

### 1.1. Create `apps/agent/.env.docker`

`apps/agent/.env.docker` is gitignored; the tracked example is
`apps/agent/.env.docker.example`.

```powershell
Copy-Item apps/agent/.env.docker.example apps/agent/.env.docker
```

Set a valid `OPENROUTER_API_KEY` in that file. Copy the
`AGENT_FILE_SERVICE_TOKEN` value from `apps/web/.env.local` so both apps share
the same secret; this can be done without printing it:

```powershell
$token = (Get-Content apps/web/.env.local |
  Where-Object { $_ -match '^AGENT_FILE_SERVICE_TOKEN=' }) -replace '^AGENT_FILE_SERVICE_TOKEN=',''
$lines = Get-Content apps/agent/.env.docker | ForEach-Object {
  if ($_ -match '^AGENT_FILE_SERVICE_TOKEN=') { "AGENT_FILE_SERVICE_TOKEN=$token" } else { $_ }
}
Set-Content apps/agent/.env.docker -Value $lines -NoNewline
```

The example already contains the container origins:

```dotenv
AGENT_CORS_ORIGINS=http://127.0.0.1:3000,http://localhost:3000
FETCH_FILE_ALLOWED_ORIGINS=http://host.docker.internal:3000
```

### 1.2. Point the local web app at the container-facing origin

In `apps/web/.env.local`, change one line:

```dotenv
NEXT_PUBLIC_APP_ORIGIN=http://host.docker.internal:3000
```

Keep `NEXT_PUBLIC_LANGGRAPH_API_URL=http://127.0.0.1:2024` unchanged: the
**browser** still calls the agent through the published host port, while the
**agent inside the container** downloads attachments from
`http://host.docker.internal:3000`.

Restart the web dev server so the inlined `NEXT_PUBLIC_*` value is refreshed:

```powershell
npm run dev:web
```

Leave this process running; the UI is at `http://127.0.0.1:3000`.

### 1.3. Environment summary

| Variable | Local mode | Docker mode |
| --- | --- | --- |
| `AGENT_HOST`, `AGENT_PORT` | `127.0.0.1:2024` | `0.0.0.0:2024`, published as `127.0.0.1:2024:2024` (forced in compose `environment`) |
| `AGENT_DATA_DIR`, `AGENT_STORAGE` | `.agent_data`, `sqlite` | `/data`, `sqlite` (forced in compose `environment`, named volume `agent-data`) |
| `AGENT_CORS_ORIGINS` | local UI origins | `http://127.0.0.1:3000,http://localhost:3000` (exact browser origin) |
| `FETCH_FILE_ALLOWED_ORIGINS` | `http://127.0.0.1:3000` | `http://host.docker.internal:3000` (must equal `NEXT_PUBLIC_APP_ORIGIN`) |
| `NEXT_PUBLIC_APP_ORIGIN` | `http://127.0.0.1:3000` | `http://host.docker.internal:3000` (restart `dev:web`) |
| `NEXT_PUBLIC_LANGGRAPH_API_URL` | `http://127.0.0.1:2024` | unchanged |
| `AGENT_FILE_SERVICE_TOKEN` | same in `.env` and `.env.local` | same in `.env.docker` and `.env.local` |
| `RUN_TELEMETRY_JSONL_PATH` | optional `./.data/run-logs.jsonl` | writable path under `/data`, e.g. `/data/run-logs.jsonl`; default console sink needs no path |

> Existing threads store their attachment `fetchUrl` in message state. After
> changing `NEXT_PUBLIC_APP_ORIGIN`, start a **new thread** for attachment
> tests; old threads may keep pointing at the previous origin.

## 2. Start the agent container

From the repository root:

```powershell
npm run docker:agent:up     # docker compose -f apps/agent/compose.yaml up -d --build
npm run docker:agent:logs   # follow logs; Ctrl+C only stops following
```

Startup logs should contain:

```text
Agent server listening on http://0.0.0.0:2024
SQLite state: /data/agent.sqlite (storage=sqlite)
```

Verify health and settings:

```powershell
docker compose -f apps/agent/compose.yaml ps
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:2024/assistants/agent).StatusCode   # 200
docker inspect agent-agent-1 --format 'health={{.State.Health.Status}} user={{.Config.User}} readonly={{.HostConfig.ReadonlyRootfs}}'
docker exec agent-agent-1 ls -la /data
```

Expected: `health=healthy`, `user=1000:1000`, `readonly=true`, and `/data`
containing `agent.sqlite`, `-wal`/`-shm` files and `agent.sqlite.lock` owned by
`node`.

Container hardening configured in `apps/agent/compose.yaml`:
`read_only: true`, `tmpfs: ["/tmp"]`, `cap_drop: ["ALL"]`,
`security_opt: ["no-new-privileges:true"]`, `pids_limit: 256`,
`mem_limit: 2g`, `restart: unless-stopped`, `user: "1000:1000"`, and a
`HEALTHCHECK` on `GET http://127.0.0.1:2024/assistants/agent` via
`node -e "fetch(...)"` (the slim image has no curl/wget).

## 3. Smoke test and persistence

1. Open `http://127.0.0.1:3000`, sign in, and send a plain text message.
2. Attach a supported file (`.txt`, image, PDF, DOCX, audio) and ask about it.
3. Check that threads and checkpoints survive a clean restart:

   ```powershell
   docker compose -f apps/agent/compose.yaml restart
   ```

4. Check crash recovery — the stale lock from the killed container must not
   block the next start:

   ```powershell
   docker compose -f apps/agent/compose.yaml kill
   docker compose -f apps/agent/compose.yaml up -d
   docker compose -f apps/agent/compose.yaml logs --no-log-prefix | Select-Object -Last 6
   docker exec agent-agent-1 cat /data/agent.sqlite.lock
   ```

   The lock file records `pid` (often `1` in a container) plus
   `processStartedAtMs`. A new container has a different process start
   timestamp, so the old lock is replaced automatically — do **not** delete
   `/data/agent.sqlite.lock` manually.

## 4. Stopping, disabling and deleting the container

These are three distinct operations:

### 4.1. Pause without removing the container

```powershell
docker compose -f apps/agent/compose.yaml stop
docker compose -f apps/agent/compose.yaml start
```

Fast pause/resume of the same container; environment and state are unchanged.

### 4.2. Disable / remove the container (keeps image and data)

```powershell
npm run docker:agent:down
# equivalent: docker compose -f apps/agent/compose.yaml down
```

This stops and **removes the container and the `agent_default` network**, but
**keeps**:

- the image `ai-file-agent:local`;
- the named volume `agent_agent-data` (SQLite database, `-wal`/`-shm`,
  `.lock`, optional `/data/run-logs.jsonl`).

To start again later, run `npm run docker:agent:up` — threads and checkpoints
are still in the volume. To inspect where the volume lives on the host:

```powershell
docker volume inspect agent_agent-data --format '{{.Mountpoint}}'
```

### 4.3. Delete the container and its state (destructive)

If you want to remove the data too:

```powershell
npm run docker:agent:down
docker volume rm agent_agent-data
```

or in one command (`-v` removes volumes declared in the compose file):

```powershell
docker compose -f apps/agent/compose.yaml down -v
```

Optionally delete the built image as well (the next `up` rebuilds it):

```powershell
docker rmi ai-file-agent:local
```

> **Data loss warning:** removing `agent_agent-data` deletes all agent threads,
> checkpoints, run status, the owner lock and any JSONL telemetry stored under
> `/data`. The web app's own uploads in `apps/web/.data/uploads` are separate
> and are not affected.

## 5. Switch back to local agent mode

1. Stop and remove the container (keeping the volume if you want to return to
   Docker later):

   ```powershell
   npm run docker:agent:down
   ```

2. In `apps/web/.env.local`, restore:

   ```dotenv
   NEXT_PUBLIC_APP_ORIGIN=http://127.0.0.1:3000
   ```

3. Restart the web dev server:

   ```powershell
   npm run dev:web
   ```

4. Build and start the local agent:

   ```powershell
   pnpm --dir apps/agent build
   pnpm --dir apps/agent start
   ```

   `npm run dev:agent` (LangGraph Dev) remains available as an alternative,
   with CORS configured in `apps/agent/langgraph.json`.

Note that Docker and local mode use **different data directories**:
`agent-data:/data` in the container vs `apps/agent/.agent_data` on the host.
Switching modes does not automatically migrate threads or checkpoints. Old
threads also keep their original `fetchUrl` origin, so create a new thread when
switching.

## 6. Optional: JSONL telemetry in the container

By default telemetry is emitted as structured JSON on stdout, which works with
`read_only: true`. To also write JSONL, add to `apps/agent/.env.docker`:

```dotenv
RUN_TELEMETRY_JSONL_PATH=/data/run-logs.jsonl
```

Then recreate the container and inspect the file:

```powershell
docker compose -f apps/agent/compose.yaml up -d --force-recreate
docker exec agent-agent-1 tail -n 20 /data/run-logs.jsonl
```

Because the root filesystem is read-only, this path **must** be under `/data`
(or `/tmp`); a local-relative `./.data/run-logs.jsonl` cannot be written.

## 7. Troubleshooting

| Symptom | Check / fix |
| --- | --- |
| `OPENROUTER_API_KEY is not configured` in container logs | Fill in `OPENROUTER_API_KEY` in `apps/agent/.env.docker`, then `docker compose -f apps/agent/compose.yaml up -d --force-recreate` (`restart` does not reload `env_file`) |
| `OpenRouterAuthError` / `API key expired` / `401 invalid_token` in chat | The key itself was rejected by OpenRouter. Create a new key at <https://openrouter.ai/keys>, replace `OPENROUTER_API_KEY=` in `.env.docker`, then `up -d --force-recreate`. Check the injected key without printing it: `docker exec agent-agent-1 node -e "const k=process.env.OPENROUTER_API_KEY||'';console.log('len='+k.length,'prefix='+k.slice(0,7),'last4='+k.slice(-4))"`; verify against `https://openrouter.ai/api/v1/key` if needed |
| `EADDRINUSE` on port 2024 | A local agent or LangGraph Dev is listening; stop `pnpm --dir apps/agent start` / `npm run dev:agent` |
| UI shows `Failed to fetch` / assistant metadata error | Agent is healthy, `NEXT_PUBLIC_LANGGRAPH_API_URL=http://127.0.0.1:2024`, and the browser origin is in `AGENT_CORS_ORIGINS` |
| `URL_NOT_ALLOWED` from `fetch_*` | `FETCH_FILE_ALLOWED_ORIGINS` must equal `NEXT_PUBLIC_APP_ORIGIN=http://host.docker.internal:3000`; restart `dev:web` and recreate the container; use a new thread for attachment tests |
| `DOWNLOAD_FAILED` / `401` when reading an attachment | `AGENT_FILE_SERVICE_TOKEN` matches `apps/web/.env.local`, and the agent can reach `http://host.docker.internal:3000` (check `docker exec agent-agent-1 node -e "fetch('http://host.docker.internal:3000/login').then(r=>console.log(r.status))"`) |
| `Data path is already owned...` | Another container owns `agent_agent-data`; stop it. A killed container's stale PID-1 lock is replaced automatically on the next start |
| Write error with `read_only: true` | SQLite and the lock are in `/data`, `sharp` uses memory/`/tmp`; set `RUN_TELEMETRY_JSONL_PATH=/data/run-logs.jsonl` or use the default console sink |
| Linux Docker Engine: `host.docker.internal` not usable | Ensure `host-gateway` support is available and the local `dev:web` listens on an address reachable from the Docker bridge; allowlist that exact origin |

## 8. Quick command reference

| Task | Command (from repository root) |
| --- | --- |
| Build and start detached | `npm run docker:agent:up` |
| Follow logs | `npm run docker:agent:logs` |
| Health check | `Invoke-WebRequest http://127.0.0.1:2024/assistants/agent` → `200` |
| Pause / resume container | `docker compose -f apps/agent/compose.yaml stop` / `start` |
| Disable container (keep image + volume) | `npm run docker:agent:down` |
| Apply new `.env.docker` values | `docker compose -f apps/agent/compose.yaml up -d --force-recreate` |
| Restart (keeps env) | `docker compose -f apps/agent/compose.yaml restart` |
| Crash test | `docker compose -f apps/agent/compose.yaml kill` then `up -d` |
| Delete container and SQLite state | `docker compose -f apps/agent/compose.yaml down -v` |
| Delete image | `docker rmi ai-file-agent:local` |
| Local agent mode | `pnpm --dir apps/agent build` then `pnpm --dir apps/agent start` |

For configuration details, state/reset semantics and the production security
boundary, see [Using and hosting the agent](agent-hosting.md).
