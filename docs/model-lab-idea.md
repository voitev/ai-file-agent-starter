# Model Lab — idea, architecture and starter integration

Status: idea/exploration only. No implementation commitment; not part of the
starter MVP.

## 1. Purpose and scenarios

The lab is a separate consumer of starter capabilities for debugging and
comparing agent runs:

- view a run trace: agent steps, tool calls, token usage, latency, errors;
- save runs and compare two runs ("branches"), possibly with different models
  or profiles;
- compare runs driven by the same prompt and uploaded files (PDF, DOCX, audio,
  images), not just text;
- later: datasets/fixtures, automated checks/evaluators, shared access for
  external testers through a deployed stand with login;
- in the future possibly ship as an optional starter feature — without making
  the starter heavier by default.

## 2. Boundary: starter vs lab

| Concern | Starter | Lab |
| --- | --- | --- |
| Model/provider registry and allowlist | yes | consumes it |
| Per-run model selection | yes | picks profiles/overrides per run |
| Telemetry events + minimal sinks (console/JSONL) | yes | consumes/extends via sink or import |
| Trace storage/catalogue | no | yes |
| Trace viewer UI | no (at most compact usage in chat) | yes |
| Branching/fork and comparison | no | yes |
| Datasets, evaluators, human ratings | no | yes |
| Auth for external testers | existing demo auth; roles are separate roadmap work | later, on top of deployed stand |
| File upload/storage/auth | existing `/api/uploads`, `/api/files`, session + service token | reuses files by reference or owns fixtures; never bypasses ownership |

Key rule: **the starter exposes a versioned telemetry contract and model
registry; the lab consumes them and does not put lab code into `apps/web` or
`apps/agent`.** The lab lives outside the exported prefixes (for example
`labs/model-lab/`), so subtree exports and upstream sync stay untouched.

## 3. Architecture (proposed components)

- **Runner / orchestrator.** Takes a scenario (prompt, attachment references,
  model profile or explicit selection), creates a thread/run through the agent
  API (LangGraph SDK), and records the run id, profile and resolved models.
  For comparison it runs another branch from the same input with a different
  model/profile. HITL interrupts must be handled explicitly (approve/reject/
  edit or mark as interrupted in the record); the normal resume contract stays
  with the starter.
- **Branch semantics.** Two candidate meanings, to be decided:
  1. *Replay branch*: same prompt/files in a new thread with another model/
     profile — reproducible and simple, recommended for the first version.
  2. *State fork*: copy/fork an existing thread state and continue with another
     model. Requires starter/thread support for forking; later if needed.

  Every run stores `baseRunId`/`branchOf` and the config diff.
- **Trace ingest.** Reads the starter's JSONL run logs or receives events
  through a lab sink/collector; normalises records to the lab schema. If
  needed, optional import/export with LangSmith/LangGraph runs APIs, but the
  lab must not depend on LangSmith to function.
- **Storage.** Start local (SQLite or JSONL + index), move to Postgres (for
  example Neon) when the lab is deployed or multi-user. Store run metadata,
  full telemetry records and human notes/ratings. File contents are referenced
  by metadata/hash or copied into a lab fixture store — decide retention and
  avoid duplicating large blobs by default.
- **Viewer / UI.** Lightweight web UI (or CLI/HTML report first):
  - run list with filters (model, status, scenario, date);
  - trace detail: timeline/tree of steps, tool calls, LLM calls, tokens,
    latency, error panel;
  - compare view: two runs side by side — final answer diff, tool sequence,
    token/latency/cost totals, error differences;
  - human rating/notes per run.
- **Evaluators (later).** Deterministic checks (status, tool usage, contains/
  does-not-contain, file-read checks) and rubric-based LLM judge; datasets
  built from `docs/demo-scenarios.md`, `demo-fixtures` and generated fixtures;
  regression runs.

## 4. Integration with the starter

**Local development flow**

- Starter agent writes run records (JSONL/sink); lab reads them and/or
  receives events directly.
- Lab runner talks to the local LangGraph Dev endpoint and the existing web
  upload/files API.
- Model profiles are chosen from the starter registry; lab does not invent
  model ids outside it.
- For file access, lab uses the existing session/service-token mechanism; no
  bypass of `ownerEmail` ownership.

**Deployed stand (later)**

- Starter web on Vercel + agent on LangSmith as today; lab runs against the
  deployment URL using server-side credentials (LangSmith API key / service
  token), never exposing keys in the browser.
- Uploads reuse the existing authenticated flow; for automation the lab needs
  either its own allowlisted account/session or a dedicated service identity
  agreed with the starter — an open decision.
- External testers with login are a later phase; they likely need the
  starter's auth roadmap items (per-user passwords, roles like tester/admin)
  or separate lab auth. Do not assume the single shared demo password is
  sufficient.

**Optional starter feature (future)**

- Keep `labs/` outside `apps/web`/`apps/agent`; add a root script such as
  `dev:lab` only.
- If the lab is ever distributed with the starter, do it as an optional
  module/profile/template (or separate package) that can be omitted without
  touching the starter apps; decide distribution form only after the
  architecture is proven.

**Contract and versioning**

- Telemetry contract is versioned; lab pins supported schema version(s) and
  tolerates unknown optional fields.
- Starter changes remain generic and pass `npm run verify`; lab has its own
  tests/verification.
- No lab dependency is added to `apps/web` or `apps/agent` package manifests.

## 5. Privacy and security

- Traces contain prompts, attachment contents, tool arguments/results and
  possibly PII: the lab needs access control, redaction options and retention
  policy.
- Default starter content mode should be safe; full payload logging is opt-in.
- API keys, service tokens and session cookies never go into logs or
  browser-exposed values.
- Uploaded files stay protected by the starter's ownership rules; lab sharing
  must not loosen them.

## 6. Suggested MVP slices (idea level)

1. **Slice 0:** starter emits versioned JSONL run logs with stable `runId`;
   lab CLI lists runs and prints a summary.
2. **Slice 1:** lab runner executes one fixture scenario across N model
   profiles; SQLite storage; compare report (tokens, latency, tools, errors,
   answer diff).
3. **Slice 2:** thin web UI with run list, trace detail and compare view;
   supports file scenarios (PDF/DOCX/audio/images) and explicit HITL handling.
4. **Slice 3:** deployed lab with Postgres and auth; datasets and automated
   evaluators; optional LangSmith import/export; decision on optional starter
   packaging.

## 7. Open questions

- Branch = replay in a new thread or fork of thread state? How are HITL
  decisions handled in each branch?
- Local-only vs deployed from the start; auth model for future external
  testers (reuse starter allowlist vs separate lab accounts/roles).
- Storage engine and retention; whether to copy fixture files into lab storage
  or reference starter storage.
- Telemetry transport for the lab: starter JSONL/file sink, HTTP collector,
  or reading LangGraph/LangSmith runs — likely starter sink first for
  portability.
- Default content/redaction policy and per-run override UX.
- How the lab triggers runs (server-side runner only?) and how it isolates
  credentials.
- When and in what form to offer the lab as an optional starter feature.
