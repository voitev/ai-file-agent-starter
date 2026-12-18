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
  cleanup. On serverless/LangSmith deployments the local filesystem is
  ephemeral; external log collection is the operator's/lab's job. The compact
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
| Agent hosting      | Leave LangSmith / hosted Agent Server behind a replaceable boundary, without choosing a host, database or repository yet: keep the static DeepAgents graph and persisted graph state as the source of truth; add a transport-neutral agent API (standard UI-stream protocol, with AG-UI as the leading candidate, plus a thin own threads API); use a pluggable LangGraph checkpointer; put an auth/proxy boundary in front of the agent. Detailed direction below; tracing to self-hosted Langfuse/OpenTelemetry |
| Agent              | Domain sub-agents, a HITL tool that confirms before reading large files, structured outputs                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Models & providers | **v1 implemented:** server-side registry with named profiles, env/model precedence, per-thread profile selection and runtime model swap (A/B). **D2 picker implemented web-only** from `NEXT_PUBLIC_AGENT_MODEL_PROFILES`. Next: public allowlist route/provider catalog, provider adapters beyond OpenRouter, per-role overrides                                                                                                                                                                                 |
| Run telemetry      | **v1 implemented:** versioned segment contract, per-run events/usage/tools/HITL, console JSON and opt-in JSONL sinks, `preview` default and secret/base64 redaction (C). **D1 implemented:** compact per-request usage line in chat (model, tokens, wall-clock time, tool-call counts), derived web-side from loaded messages. Next: external/lab sinks, rotation/retention outside the starter, deployed endpoint verification                                                                                   |
| Quality            | Playwright E2E for the demo scenarios; upload tests in CI for both apps                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## Agent hosting direction (idea, not scheduled)

Goal: remove the runtime dependency on LangSmith / LangGraph Agent
Server without locking the starter to a hosting provider, a database
product, or a single repository layout. This is a direction, not an
approved design.

- **Graph stays the contract.** Keep the static graph exported from
  `apps/agent` (`langgraph.json`, graph id `agent`), the existing tools,
  ports and composition root, the graph-level HITL payloads
  (`actionRequests`, `reviewConfigs`, `editedAction`) and the model
  profile stored in persisted graph state (see the model-config and
  telemetry plan). Transport, protocol and hosting code stay outside
  the graph.
- **Standard UI transport.** Evaluate a standard agent-to-UI streaming
  protocol instead of inventing a custom SSE schema; AG-UI is the
  leading candidate (event stream, state snapshots/deltas, interrupt
  outcome and resume). The exact protocol and version are chosen by a
  spike, not committed here. Graph-level HITL resume semantics must not
  change.
- **Threads API is app-owned.** Listing, creating, renaming and deleting
  threads plus updating thread state stay behind a thin API; no specific
  web framework or storage schema is fixed. Thread metadata and
  checkpoints share one ownership boundary so deletion and cleanup stay
  consistent.
- **Persistence is pluggable.** Use a LangGraph checkpointer behind
  configuration (in-memory locally, a durable saver in production); no
  database vendor is chosen. Migration/setup and retention/TTL are
  deployment concerns.
- **Hosting is undecided.** The target must support SSE streaming and
  long-running work (audio transcription can take up to 120 s, plus
  multi-step runs). Serverless limits are evaluated per target; an
  always-on container, a serverless platform, or a separate service are
  all open options.
- **Separate repository is an option.** The agent API/service, or only
  its transport/auth layer, may move to a separate repository. Keep
  `apps/agent` usable as a library/package that does not depend on
  `apps/web` or on a particular host; the graph/composition-root
  interface is the boundary.
- **Security boundary.** The agent endpoint must not be reachable by the
  browser without authentication or a server proxy, regardless of the
  chosen host.
- **Frontend compatibility.** Keep the existing chat components working
  through a transport adapter over their current state shape; avoid
  rewriting UI components unless a spike proves it unavoidable.
- **Model/telemetry contract (v1 complete).** The model registry,
  per-thread profile selection and run telemetry are implemented in
  `apps/agent` (A+B+C+E; see the
  [telemetry usage guide](run-telemetry.md)) and kept
  transport-independent; hosting work builds on them without changing
  their contracts.

Open decisions (deliberately not fixed): protocol choice, hosting
provider, database product, repository layout, auth token format.

## Follow-up designs

- **Model/provider configuration and run telemetry — v1 complete (A+B+C+E);**
  [requirements and status](starter-todo-model-config-and-run-telemetry.md).
  D1 compact usage summary under a chat message is implemented (web-only,
  derived from loaded messages). D2 picker is implemented web-only (static env
  allowlist, locked per thread). Deferred: public profile allowlist route and
  provider catalog.
- Agent hosting direction (see above) — starting point for the
  transport, persistence and hosting discussion; no implementation plan
  or host is committed.
- [Model Lab — idea and architecture](model-lab-idea.md) — separate module
  consuming the starter's model registry and run logs to store traces, view
  them and compare branches/models.

## Not planned, by decision

- Merging upstream `langchain-ai/deep-agents-ui` history. Updates are
  ported by hand; see [upstream-sync.md](upstream-sync.md).
- Changing the package managers (web stays on pnpm, agent on npm) until
  there is a concrete reason.
- Restyling the upstream UI in this starter.
