# Starter TODO: model/provider configuration and run telemetry

> **Status (2026-12-18): v1 implemented — stages A, B, C and E are complete;
> D1 (usage summary UI) is implemented web-only; D2 (profile picker UI) is
> implemented web-only from a static build-time allowlist.** The implementation and final decisions are recorded in the
> local archived plan (gitignored, not tracked in this repository); the
> status matrix is in [roadmap.md](roadmap.md).
>
> Shipped v1: named model profiles selected by API/context/env and persisted
> per thread (no global mutable model state; HITL resume keeps the profile);
> per-question logical runs split into segments across HITL resume with a
> versioned telemetry contract; structured console JSON and opt-in append-only
> JSONL sinks; `preview` default content mode with recursive secret/base64
> redaction and explicit `full` opt-in; best-effort sinks and no content
> duplicated in checkpoint `telemetryState`. The web UI now shows a compact
> per-request usage line (model, tokens, wall-clock time, tool-call counts),
> derived from messages already loaded by the chat; the D2 profile picker is
> web-only, using `NEXT_PUBLIC_AGENT_MODEL_PROFILES` and locked per thread.
>
> The original requirements checklist below is kept as the historical
> baseline; where it mentions optional cost or a different run/event model,
> the completed plan and its fixed decisions take precedence (for example, v1
> does not compute cost and uses one logical `runId` per question with
> numbered segments).

## 1. Purpose

Give the starter two reusable capabilities:

1. **Model and provider configuration** — a server-side allowlisted registry
   with runtime selection per run/thread.
2. **Per-run telemetry (work log)** — a structured, versioned record of one
   run: agent steps, LLM calls, tool calls, token usage, latency and errors.

The starter owns configuration and emission. Storage of many runs, trace
viewing, branching and comparison belong to the separate lab (see
[model-lab-idea.md](model-lab-idea.md)).

Non-goals:

- persistent history/catalogue of runs and a trace viewer UI;
- run comparison, branch/fork UI, datasets and evaluators;
- additional providers beyond the current OpenRouter adapter (the provider
  port only prepares for them).

## 2. Current state (historical baseline)

> The text below describes the state before v1 implementation and is kept for
> context only; see the status block at the top and the archived plan for the
> current contracts.

- `apps/agent/src/models/models.ts` creates module-level singletons from env:
  - `AGENT_MODEL` (chat, default `deepseek/deepseek-v4.1-flash-1017`, with
    `modelKwargs.provider.sort = "price"`);
  - `STRUCTURED_MODEL` (structured output, default `openai/gpt-oss-20b`);
  - `getVisionModel()` from `VISION_MODEL` (no default, validated lazily);
  - transcription model comes from `AUDIO_TRANSCRIPTION_MODEL` in
    `apps/agent/src/services/transcription.ts`, which calls the OpenRouter
    transcription endpoint directly and already returns usage (`seconds`,
    `cost`, `totalTokens`).
- `apps/agent/src/agent.ts` exports one graph (`agent`) bound to the singleton
  `model`; `langgraph.json` maps `agent` to that export.
- Tools use the factory + ports pattern: `fetch_image.ts` injects
  `getVisionModel`; `fetch_audio.ts` injects `transcribeAudio`; portable tool
  code does not read env directly.
- `apps/web/src/app/hooks/useChat.ts` uses `useStream` with a fixed
  `assistantId`; model settings are not passed. HITL resume contract is
  `stream.submit(null, { command: { resume: value } })` with `editedAction`.
- Tracing exists only as optional LangSmith tracing via env; the live demo sets
  `LANGSMITH_TRACING=false` to save quota. There is no provider-neutral local
  run log.

Consequences: changing a model requires editing env and restarting/redeploying
the agent; one run cannot select another model; provider-specific code is
spread across chat, vision and transcription; no unified run record exists.

## 3. Work items

### A. Model/provider registry

- [ ] **A1. Registry schema.** Add a versioned config schema (Zod or the
      validation library already used) describing available model entries:
  - `id` — stable logical name exposed to the UI/API (never the raw provider
    model id);
  - `provider` — `openrouter` initially, extensible later;
  - `model` — provider model id;
  - `capabilities` — e.g. `chat`, `tools`, `vision`, `structured`,
    `transcription`;
  - optional `params` — temperature, provider routing, etc.;
  - roles/defaults — which entry is used for `agent`, `structured`, `vision`,
    `transcription` when no selection is made.
- [ ] **A2. Configuration precedence and backwards compatibility.** Existing
      env vars (`AGENT_MODEL`, `STRUCTURED_MODEL`, `VISION_MODEL`,
      `AUDIO_TRANSCRIPTION_MODEL`) must keep working as defaults. Document
      precedence (explicit registry/defaults vs env vs code fallback) and add
      a test matrix for it.
- [ ] **A3. Provider port.** Introduce a provider/composition-root layer that
      builds chat models and the transcriber from a registry entry and
      credentials. Move the OpenRouter specifics (chat kwargs, STT HTTP call)
      behind adapters. Portable tools keep receiving factories/ports, not env
      reads. OpenAI/Anthropic/other adapters are later work and must not
      require changing the registry or tools.
- [ ] **A4. Allowlist and capability validation.** Model selection must be
      resolved and validated server-side against the registry; unknown ids or
      disabled entries are rejected. Capability checks produce clear, lazy
      tool errors where applicable (for example a vision-less entry used for
      `fetch_image`).
- [ ] **A5. Secrets.** API keys stay in env per provider; the registry and any
      client-facing model list never contain secrets.
- [ ] **A6. Tests and docs.** Unit tests for parsing, precedence,
      unknown/disabled ids, capabilities; update the env tables in
      `README.md`, `apps/agent/README.md` and
      `apps/web/docs/configuration.md`.

### B. Runtime model selection

- [ ] **B1. Per-run resolution.** Replace the module-level singletons with a
      runtime resolver that builds the graph/tools for the selected profile.
      Verify the native API of the installed `@langchain/langgraph` /
      `deepagents` versions (`context`, configurable run config, graph factory)
      before choosing the mechanism. **No global mutable "current model"
      state** — concurrent runs with different models must not leak into each
      other.
- [ ] **B2. Selection unit.** Decide and document what a selection is: a named
      profile from the registry (covering all roles) for v1, with per-role
      overrides as a later extension. A profile applies consistently to the
      chat, structured, vision and transcription models of the run; a missing
      capability fails explicitly, as today.
- [ ] **B3. Thread and HITL semantics.** Selection is fixed when the run/thread
      is created and does not silently change mid-thread. A resumed HITL run
      keeps the same selection. Persist enough run metadata (profile id,
      resolved provider/model per role) to make later debugging and lab
      comparison possible. A different model means a new run/thread — forking
      is lab scope.
- [ ] **B4. Web surface.** The web app receives the allowlisted public model
      list (safe fields only) through a server route or existing config
      mechanism — credentials stay server-side. If a model picker is included,
      it lives in the existing settings/chat surface without restyling, and
      submits the selected profile using the client submit config/context.
      Without a selection, behavior is identical to today. Do not break
      existing `deep-agent-config` settings or the HITL resume contract.
- [ ] **B5. Tests.** Two concurrent runs with different profiles; unknown
      profile rejected; HITL resume keeps the model; default env-only setup
      unchanged; typecheck, unit tests, runtime smoke via the dev loop.

### C. Per-run telemetry (work log)

- [ ] **C1. Versioned contract.** Define a JSON-serialisable run record
      (schema + version), including at least:

  - identifiers: `schemaVersion`, `runId`, `turnId`/parent if relevant,
    `threadId`, assistant/graph id;
  - timing and status: started/finished timestamps, total latency, final
    status (`success`, `error`, `interrupted`, `cancelled`);
  - model metadata: selected profile and resolved provider/model per role;
  - usage: token counts per model call and aggregated (input/output/total,
    cache tokens where the provider reports them), optional cost when the
    provider returns it, plus tool call count;
  - events: agent steps, LLM calls, tool calls/results, HITL interrupt/resume,
    errors;
  - payload policy marker (content mode / redaction applied).

  Define clearly whether one "run" is one submit→completion including
  resumes, or one invocation segment grouped by a turn id. HITL interrupts
  make this choice explicit.

- [ ] **C2. Collection.** Capture data from LangGraph stream events/updates,
      model callback metadata (`usage_metadata`, response metadata), tool
      wrappers/timers, and HITL interrupts. Check actual event shapes in the
      installed SDK on both LangGraph Dev and a deployed LangSmith endpoint.
      Include transcription usage returned by `transcribeAudio` and
      vision/structured calls. Handle missing usage metadata, streaming final
      usage chunks, provider errors, tool timeouts, cancelled streams and
      left-pending interrupts; partial records must still be valid.
- [ ] **C3. Sink port.** Define a small `RunLogSink` interface and ship
      built-in sinks: structured console JSON and an opt-in JSONL file writer
      (configurable path). LangSmith tracing remains a separate optional
      feature. Sink failures must never fail or delay the user run
      (best-effort, log the sink error). External tools such as the lab will
      implement/consume this contract rather than changing agent code.
- [ ] **C4. Sensitive data.** Prompts, tool arguments/results and
      attachment-derived text may contain private data. Define a content mode
      (`metadata`, `preview`, `full`), default to the safest useful mode
      (recommended: metadata/preview by default, `full` opt-in for local
      debugging), and redact API keys, service/auth tokens and cookies. Add
      tests proving secrets never appear in output.
- [ ] **C5. Tests.** Schema validation; event mapping from fixture stream
      events; error/interrupt cases; JSONL round-trip; secret-leak test;
      existing agent and web tests and `npm run verify` stay green; runtime
      smoke shows the same UI behavior as before.

### D. Minimal starter surface

- [x] **D1. Usage visibility (done 2026-12-18).** Compact per-request line in
      the chat: model, input/output tokens (`n/a` when absent), wall-clock
      duration and tool-call counts by name. Derived entirely web-side from
      loaded messages and SDK metadata; no new graph state, storage, API or
      error status. The full trace viewer (steps, tool arguments/results)
      belongs to the lab.
- [x] **D2. Model picker (done 2026-12-18, web-only).** Compact `Select` in the
      composer for new threads, driven by the build-time
      `NEXT_PUBLIC_AGENT_MODEL_PROFILES` allowlist. "Default (server)" sends no
      context; a named choice is sent as `context.requestedProfile` on the first
      message and is locked afterwards. No agent changes; agent registry remains
      authoritative. Public allowlist route and provider catalog stay deferred.
- [ ] **D3. Compatibility.** Keep the HITL contract, existing settings dialog
      behavior and the current visual design (see `apps/web/DESIGN.md`).

### E. Documentation, rollout, verification

- [ ] **E1. Docs.** Update root `README.md`, `apps/agent/README.md`,
      `apps/web/docs/configuration.md`, `docs/roadmap.md` (extension matrix),
      and link this document.
- [ ] **E2. Backward compatibility and verification.** An existing env-only
      setup must start and work unchanged; run unit tests and
      `npm run verify`; smoke-check web + agent in the running dev servers.
- [ ] **E3. Topology impact.** All changes are inside `apps/web` and
      `apps/agent`, so they will be exported to the public showcases at the
      next release export. Keep them starter-generic (no lab-specific terms or
      dependencies); `labs/` stays outside the exported prefixes. Decide the
      release timing after stages 7–8 (`v0.1.0`); this is a follow-up version.
- [ ] **E4. Risks to track.** SDK API drift between LangGraph/DeepAgents
      versions; coupling to stream event shapes; accidental cross-run state;
      extra provider calls or latency; sensitive data in logs; keeping the
      upstream-sync diff manageable by not restructuring unrelated UI.

Suggested order: **A → B → C → D → E**. A and C can be developed partly in
parallel; B depends on A.

Open decisions:

- whether the model picker appears in the starter UI or selection is
  config/API-only at first;
- profile-level selection vs per-role overrides in v1;
- default telemetry content mode and retention expectations;
- run vs turn definition across HITL resumes;
- where the registry file lives (agent side) and how the web obtains the
  public list;
- whether cost is computed in the starter or left to the lab from raw usage.
