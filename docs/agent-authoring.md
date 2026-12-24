# Authoring your own agent

This guide is for creating a **custom DeepAgents agent** on top of the current
`apps/agent` host. The host is a starter: one agent per copy of the repository,
with model profiles, run telemetry, attachment tools, SQLite hosting, Docker
packaging and the paired `apps/web` chat UI already wired.

No adapter or shim is involved: you use the full `deepagents@1.17.3` API
(`tools`, `middleware`, `subagents`, `stateSchema`/`contextSchema`, `backend`,
`permissions`, `interruptOn`, `skills`, `memory`, `responseFormat`) directly
from `apps/agent/src/agent.ts`.

## Where to edit

| Area | File(s) | Notes |
| --- | --- | --- |
| System prompt | `apps/agent/src/agent.ts` (`SYSTEM_PROMPT`) | Keep the `## Attachments` section if you use chat attachments. |
| Tools | `apps/agent/src/tools/*.ts`, registered in `tools: [...]` in `src/agent.ts` | Follow the factory + ports + composition root pattern: `*.tool.ts` has no `process.env` or model/adapter imports; `*.ts` injects them. |
| Middleware | `apps/agent/src/middleware/*.ts`, added to `middleware` in `src/agent.ts` | Add **after** `createModelProfileMiddleware()` and `createTelemetryMiddleware()`; see ordering below. |
| Model profiles | `apps/agent/src/models/builtin.ts`, `src/models/registry.ts`, env | The main agent's model is selected by profile, not by the `model` argument. Provider adapter: `src/providers/`. |
| Extra state | `stateSchema` of your own middleware (via `createMiddleware`) | Safer than editing `ModelProfileState`; do not remove existing host fields. |
| Subagents | `subagents: [...]` in `src/agent.ts` | Pass an explicit model instance; see "Subagents" below. |
| Backend / skills / memory | `backend`, `skills`, `memory`, `permissions` in `src/agent.ts` | Default backend is `StateBackend` (files live in thread state, not on disk). |
| HITL | `interruptOn` in `src/agent.ts` | Uses DeepAgents' standard `humanInTheLoopMiddleware`; verify with the web UI contract. |
| Structured output | `responseFormat` in `src/agent.ts` | Works at the graph/state level (`structuredResponse`); the web UI has no dedicated viewer for it. |
| Env vars | `apps/agent/.env.example`, `.env`, `.env.docker.example` | Both the server entrypoint and LangGraph Dev read env at startup. |
| Tests | `apps/agent/src/**/*.test.ts` | Vitest includes `src/**/*.test.ts` only. |

## Starting a new agent

1. Copy this starter (or clone a fresh export) so the host files stay clean and
   the single graph `agent` remains the contract.
2. Rewrite `SYSTEM_PROMPT` in `apps/agent/src/agent.ts` for your domain. Keep
   `## Attachments` if you want to keep `fetch_*` attachment tools; otherwise
   remove their descriptions from the prompt and drop unused tools from
   `tools: [...]`.
3. Add domain tools under `apps/agent/src/tools/` using the factory + ports +
   composition root pattern, then register them in `tools: [...]`.
4. Add custom middleware under `apps/agent/src/middleware/` and append it after
   the host middleware in `middleware: [...]`.
5. Configure model profiles/env (`AGENT_MODEL`, `AGENT_MODEL_PROFILE`, or a
   named profile in `src/models/builtin.ts`). RESTART the agent and start a
   **new thread** to pick up env changes; an existing thread keeps its profile.
6. Add unit tests for new tools/middleware in `src/**/*.test.ts`.
7. Verify and smoke test:

```bash
npm run verify                 # root: web verify + agent typecheck/tests/build
npm run dev:agent              # LangGraph Dev on :2024
npm run dev:web                # chat UI on :3000
```

For the SQLite Node server (`pnpm --dir apps/agent build && pnpm --dir apps/agent start`)
or Docker (`npm run docker:agent:up`), see
[Using and hosting the agent](agent-hosting.md) and
[Docker runbook](docker-runbook.md).

## Tool and middleware details

### Tools

- DeepAgents already installs built-in filesystem tools
  (`ls`, `read_file`, `write_file`, `edit_file`, `delete`, `glob`, `grep`) and
  the `task` subagent tool (plus async task tool names when async subagents are
  enabled). `createDeepAgent` throws `ConfigurationError` if a custom tool
  collides with any of those names.
- Tool inputs/outputs must be structured and serializable; validate untrusted
  inputs at the boundary.
- Keep the `fetch_*` composition roots and their allowlist/security rules when
  attachments are used.

### Middleware ordering

`src/agent.ts` builds:

```ts
middleware: [
  createModelProfileMiddleware(),
  ...telemetryMiddleware,
  ...yourMiddleware,
]
```

`modelProfile.beforeAgent` initializes `profileId` and `resolvedModels` in
state; `telemetry` reads `profileId` and swaps/wraps model and tool calls.
Custom middleware that depends on the resolved profile belongs **after** both.
A custom middleware with the same `name` as a built-in DeepAgents middleware
replaces that built-in middleware — use this intentionally, e.g. to customize
`FilesystemMiddleware`.

### Extending state

Prefer adding fields via your middleware's `stateSchema`:

```ts
export const myMiddleware = createMiddleware({
  name: "myMiddleware",
  stateSchema: new StateSchema({ customerTier: z.string().optional() }),
  beforeAgent: (state) => ({ /* ... */ }),
});
```

Do not rename or remove `profileId`, `resolvedModels`, `requestedProfile` or
`telemetryState`: they are persisted in checkpoints and used by host
middleware and telemetry.

## Model profiles

The `model` argument to `createDeepAgent` is only a placeholder built at graph
import time from `loadProfileRuntime(process.env).createChatModel("agent")`.
`modelProfile` replaces it on every main-agent model call using the persisted
`profileId` in state.

- Selection on a new thread: `requestedProfile` in `context` (or
  `config.configurable`) → `AGENT_MODEL_PROFILE` → `default`.
- A thread is bound to its profile for its whole lifetime; requesting a
  different profile mid-thread raises `ModelProfileError`.
- `default` is built from env (`AGENT_MODEL`, `STRUCTURED_MODEL`, `VISION_MODEL`,
  `AUDIO_TRANSCRIPTION_MODEL`); named profiles are defined in
  `src/models/builtin.ts`. Only the OpenRouter provider is wired in
  `src/providers/index.ts`; another provider needs a new adapter.
- See [Model profiles](../README.md#model-profiles) and
  `apps/agent/README.md#model-profiles` for the exact env variables and
  web-side profile picker.

## Subagents

DeepAgents supports `subagents` in `createDeepAgent`, but the host middleware
wraps the **main agent** only:

- A regular inline subagent without an explicit `model` inherits the
  placeholder model created at graph import time from the default profile —
  not the profile selected for the current thread. Pass an explicit model
  instance (e.g. via `createProfileRuntime` / `createProfileRuntimeResolver`)
  or a dedicated model string with the required provider package.
- `modelProfile` and `telemetry` do not automatically cover a regular
  subagent's internal model/tool calls; account for model selection and
  observability explicitly if subagents do substantial work.
- Programmatic subagents (`runnable`/compiled graphs) are also supported by
  DeepAgents; keep the single exported top-level graph `agent`.

## Files, skills and memory

- Default `backend` is `StateBackend`: filesystem tools read/write `files` in
  the graph state, persisted per thread by the checkpointer. No host paths are
  exposed.
- To load skills or memory from disk, pass `backend` (e.g. `FilesystemBackend`
  or `CompositeBackend`), `skills: ["/skills/"]`, `memory: [...]`, and explicit
  `permissions`. The Docker runner uses `read_only: true` and `user: 1000:1000`,
  so writable paths need a volume or `StateBackend`. Do not expose the project
  root, source code or `.env` files.
- `interruptOn` uses DeepAgents' standard HITL middleware. The web UI resumes
  via `stream.submit(null, { command: { resume: value } })` with
  `editedAction`; keep this contract and validate any custom interrupt payload
  against the UI before relying on it.

## What not to touch

- `apps/agent/src/hosting/**`, `apps/agent/src/server.ts`,
  `apps/agent/langgraph.json` — transport, persistence and graph registration.
- `apps/agent/src/middleware/model-profile.ts`,
  `apps/agent/src/middleware/telemetry.ts`, and `apps/agent/src/telemetry/**` —
  host profile and telemetry contracts.
- The HITL resume contract, graph id/assistant id `"agent"`, `package.json`,
  lockfiles, `tsconfig*.json`, `Dockerfile`, `compose.yaml`.
- The persisted fields in `ModelProfileState`, `ModelProfileContextSchema` and
  `TelemetryState`.

## Host limits to know up front

- One statically exported graph `agent` (`./src/agent.ts:agent`); no graph
  factory, async initialization or top-level await. Multiple top-level
  assistants are not supported by the current host or web UI.
- The host server assigns its own SQLite checkpointer to the graph at startup;
  a per-agent `checkpointer` argument is overwritten in `pnpm start`.
- No `BaseStore` is wired for long-term memory (`StoreBackend`); this needs
  separate host integration.
- Async subagents and sandbox/shell backends depend on API endpoints and
  container capabilities not prepared by the current host; treat them as
  unverified and do not rely on them without testing.
- Built-in filesystem and `task` tools are active by default even when not
  listed in `tools: [...]`; disable or replace them explicitly if your agent
  should not have them.
