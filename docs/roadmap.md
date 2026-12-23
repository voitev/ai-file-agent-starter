# Roadmap and known limitations

What the demo profile deliberately does not do, and where those gaps are
planned to close. This is the single roadmap for the starter.

## Known limitations of the demo profile

- **Login throttling is per instance and in memory.** Five failed
  attempts per email per 15 minutes is enforced by one server instance;
  on serverless each instance counts separately. It slows brute force
  and is not a distributed guarantee.
- **One shared demo password.** Everyone in `ALLOWED_EMAILS` uses the
  same bcrypt hash; there is no per-user password, no roles, no
  per-user quota.
- **No retention policy or orphan cleanup.** Abandoned drafts and
  deleted messages leave files in storage.
- **No virus scanning.** Uploaded content is untrusted; it is only
  validated by magic bytes.
- **The browser talks to the agent deployment directly.** Login gates
  the UI and file access, not the LangGraph endpoint. Moving the agent
  behind a server proxy is part of the live-deploy hardening.
- **Upload size is bounded by the hosting request limit.** On Vercel
  that is below the local defaults; direct-to-Blob uploads are the
  planned fix for large files.
- **DOCX tables are flattened** to cell text in reading order.
- **Long text and DOCX are truncated** (20,000 and 50,000 characters by
  default) and marked; the agent is instructed to report truncation.
- **PDF pages without a text layer** are reported as unreadable; there
  is no OCR or page-image vision pass yet.
- **Audio is MP4-tagged audio, not video.** Any MP4 with an `ftyp` box
  is accepted as audio; video frames are not analyzed.
- **Duplicate same-name tool calls in one interrupt are ambiguous** in
  the UI (they are matched by tool name, not `tool_call_id`).
- **Run telemetry is local and has no in-app viewer.** The starter emits
  structured JSON on stdout by default and can opt into an append-only JSONL
  file (`RUN_TELEMETRY_JSONL_PATH`), but keeps no run history, rotation or
  cleanup. On temporary container or serverless filesystems the local
  filesystem is ephemeral; external log collection is the operator's/lab's
  job. The compact
  per-request usage summary (D1) is now derived in the web UI from already
  loaded messages (no extra storage); the build-time profile picker (D2) is
  web-only and sends no context unless a named profile is explicitly chosen.
- **The in-chat usage summary is not a run history.** It is derived web-side
  per user request from loaded messages; time is wall-clock (network, tools and
  HITL wait included), absent provider usage renders `n/a`, tool tokens from
  vision/transcription calls are excluded, and errors stay in the stream
  banner. There is no cross-run comparison, cost or status flag.
- **Telemetry redaction is best-effort and pattern-based.** Known API key,
  auth/cookie/service-token, query-secret and base64 shapes are redacted before
  writing, `preview` is the default content mode, and `full` is explicit opt-in;
  other sensitive user content can still appear in `preview`/`full`.

## Extension matrix

| Area               | Next steps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storage            | Supabase Storage (plus Supabase Auth/Postgres), Cloudflare R2 or S3 behind the same `FileStorage` interface; direct-to-Blob uploads for large files; retention/cleanup job by object age; an antivirus hook before `save()`                                                                                                                                                                                                                                                                                       |
| Auth               | Per-user password hashes instead of one shared password; tester/admin roles; Auth.js or Supabase Auth with a user table; per-user quotas                                                                                                                                                                                                                                                                                                                                                                          |
| File types         | XLSX (`fetch_spreadsheet`), PPTX; video preview/frames only, no transcription. DOCX and MD are already in the MVP                                                                                                                                                                                                                                                                                                                                                                                                 |
| Agent hosting      | **SQLite MVP + Docker packaging implemented:** own Node server, official embed routes, SQLite checkpointer and thread/run metadata, no LangSmith service, unchanged web SDK protocol; `apps/agent/compose.yaml` runs the hardened agent container with a `/data` volume. Deferred: PostgreSQL adapter, shared queue/multi-worker execution, authenticating proxy boundary, web containerization, retention/TTL and self-hosted tracing (Langfuse/OpenTelemetry) |
| Agent              | Domain sub-agents, a HITL tool that confirms before reading large files, structured outputs                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Models & providers | **v1 implemented:** server-side registry with named profiles, env/model precedence, per-thread profile selection and runtime model swap (A/B). **D2 picker implemented web-only** from `NEXT_PUBLIC_AGENT_MODEL_PROFILES`. Next: public allowlist route/provider catalog, provider adapters beyond OpenRouter, per-role overrides                                                                                                                                                                                 |
| Run telemetry      | **v1 implemented:** versioned segment contract, per-run events/usage/tools/HITL, console JSON and opt-in JSONL sinks, `preview` default and secret/base64 redaction (C). **D1 implemented:** compact per-request usage line in chat (model, tokens, wall-clock time, tool-call counts), derived web-side from loaded messages. Next: external/lab sinks, rotation/retention outside the starter, deployed endpoint verification                                                                                   |
| Quality            | Playwright E2E for the demo scenarios; upload tests in CI for both apps                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## Agent hosting — SQLite MVP + Docker agent implemented, further hardening deferred

The starter now runs the agent in its own Node process without LangSmith or
LangGraph Agent Server. `pnpm --dir apps/agent start` composes the
official embeddable server routes with the official SQLite checkpointer and
app-owned thread/run metadata. The existing `apps/web` SDK protocol, DeepAgents
graph, model profiles, HITL payloads and telemetry contracts are unchanged.
See [Using and hosting the agent](agent-hosting.md) for setup and operations.

Implemented boundaries:

- **Graph stays the contract.** `apps/agent` still exports the static graph
  (`langgraph.json`, id `agent`); transport and persistence stay outside it.
- **Thread/run metadata is app-owned.** Assistant discovery is read-only from
  the graph registry; thread create/get/update/delete/search and status
  projection are implemented for the UI. Deletion removes checkpoints too.
- **SQLite is the implemented store.** Checkpoints use the official
  `SqliteSaver`; threads and run status use an app-owned SQLite repository.
  One process owns one database via a lock file.
- **Runs are in-process.** Active runs become errors on restart and are not
  replayed; interrupted threads remain resumable.
- **Security is still a boundary, not a feature.** The agent endpoint has no
  built-in auth and binds loopback by default. Any remote exposure needs an
  authenticating proxy and TLS.

Implemented:

- **Docker agent packaging** (`apps/agent/Dockerfile`, `.dockerignore`,
  `compose.yaml`, `.env.docker.example`): hardened single-container agent with
  `agent-data:/data` volume, loopback-only port and owner-lock that survives
  PID reuse; web remains a local process.

Deferred and still open:

- PostgreSQL adapter behind the same persistence boundary;
- shared run queue/worker model for multiple processes (SQLite must not scale
  horizontally);
- public authentication/proxy setup and rate limiting;
- web containerization;
- retention/cleanup/TTL and self-hosted tracing (Langfuse/OpenTelemetry).

## Follow-up designs

- **Model/provider configuration and run telemetry — v1 complete (A+B+C+E);**
  [requirements and status](starter-todo-model-config-and-run-telemetry.md).
  D1 compact usage summary under a chat message is implemented (web-only,
  derived from loaded messages). D2 picker is implemented web-only (static env
  allowlist, locked per thread). Deferred: public profile allowlist route and
  provider catalog.
- Agent hosting — SQLite MVP implemented (own Node server, unchanged UI
  protocol) plus Docker packaging of the agent; PostgreSQL, queue/multi-worker,
  proxy auth and web containerization remain deferred. See
  [Using and hosting the agent](agent-hosting.md).
- [Model Lab — idea and architecture](model-lab-idea.md) — separate module
  consuming the starter's model registry and run logs to store traces, view
  them and compare branches/models.

## Not planned, by decision

- Merging upstream `langchain-ai/deep-agents-ui` history. Updates are
  ported by hand; see [upstream-sync.md](upstream-sync.md).
- Reintroducing npm for either app or a root workspace: both apps now use
  pnpm 12.23.0 with separate lockfiles (an investment in the one-command
  setup and dependency hygiene); the root stays an npm script runner.
- Restyling the upstream UI in this starter.
