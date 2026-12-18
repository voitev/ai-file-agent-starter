# Run telemetry: how to use it

The starter emits one versioned telemetry record per run segment. There is no
telemetry viewer in the web UI in v1; inspect the records in stdout or in an
opt-in JSONL file. The same versioned contract is intended for the separate
model lab or an external log pipeline.

## Quick start

### Console output (default)

The agent writes one JSON object per line to stdout with either
`npm --prefix apps/agent run start` (own Node server) or `npm run dev:agent`
(LangGraph Dev alternative). Each record line is one valid segment record; other
agent logs may appear on separate lines, so select JSON lines when piping
output.

### JSONL file (opt-in)

Add a path to `apps/agent/.env` (or pass the variable to the agent process) and
restart the agent:

```dotenv
RUN_TELEMETRY_JSONL_PATH=./.data/run-logs.jsonl
```

- Setting only `RUN_TELEMETRY_JSONL_PATH` enables both `console` and `jsonl`
  (`both`), so the default console output keeps working.
- Set `RUN_TELEMETRY_SINK=jsonl` for file-only output, `console` for
  stdout-only, `both` for both, or `off` to disable telemetry entirely.
- The relative path is resolved from the agent working directory
  (`apps/agent` for both start modes); an absolute path also works.
- The parent directory is created lazily. The file is append-only and is never
  rotated, truncated or cleaned by the starter; manage retention yourself.
- `.data/` is gitignored. On temporary container or serverless filesystems the
  local filesystem is ephemeral — use console logs, an external log collector or
  a lab sink there instead. JSONL works normally on the local own server.
- Invalid telemetry env values fail at startup with `TelemetryConfigError`.
  `jsonl` and `both` require `RUN_TELEMETRY_JSONL_PATH`.

### Read the logs

```bash
# Follow new segments (macOS/Linux)
tail -f .data/run-logs.jsonl

# Pretty-print the latest segment
tail -n 1 .data/run-logs.jsonl | jq .

# Print one question/run with its segments (replace the id)
jq 'select(.runId == "PUT-RUN-ID-HERE")
    | {segmentIndex, status, profileId, events: [.events[].type], usage: .usage.accumulated}' \
  .data/run-logs.jsonl

# Summarize logical runs by grouping lines with the same runId
jq -s 'group_by(.runId)
       | map({runId: .[0].runId,
              input: .[0].input.text,
              segments: length,
              status: (sort_by(.segmentIndex) | last | .status),
              totalTokens: (sort_by(.segmentIndex) | last | .usage.accumulated.totalTokens)})' \
  .data/run-logs.jsonl

# Show segments that contain errors or timeouts
jq 'select(.events[]? | select(.type == "error" or .status == "timeout"))' \
  .data/run-logs.jsonl
```

On Windows PowerShell, `Get-Content .\.data\run-logs.jsonl -Wait -Tail 20`
follows the file; pipe lines to `ConvertFrom-Json` to inspect them.

## Logical runs, segments, and HITL

- A new user question starts a new logical run: a new `runId` with
  `segmentIndex: 0` and the user input on `input` (subject to content mode).
- A HITL `interrupt` ends the current segment as `status: "interrupted"` with
  `hitlPaused: true` and a `hitl_interrupt` event. The partial record is written
  immediately, even if nobody resumes.
- Resuming the same interrupt continues the same `runId` with the next
  `segmentIndex` and `hitl_resume` event; `usage.accumulated` carries forward
  counters from earlier segments.
- Cancelled or failed runs write a valid partial record with
  `status: "cancelled"` or `status: "error"`.
- Group JSONL lines by `runId`, sort by `segmentIndex`, and use the last
  segment for final status/accumulated usage.

## Record fields

Every segment is validated against `schemaVersion: 1` before it is emitted.

| Field                                       | Meaning                                                          |
| ------------------------------------------- | ---------------------------------------------------------------- |
| `schemaVersion`                             | Always `1` for v1                                                |
| `runId`, `segmentId`, `segmentIndex`        | Logical run and its segment sequence                             |
| `threadId`, `graphId`, `assistantId`        | Thread and graph correlation                                     |
| `profileId`, `models`                       | Selected model profile and resolved provider/model per role      |
| `status`                                    | `success`, `error`, `interrupted`, or `cancelled`                |
| `hitlPaused`                                | `true` exactly when status is `interrupted`                      |
| `startedAt`, `endedAt`, `durationMs`        | Segment timing                                                   |
| `events[]`                                  | Ordered telemetry events (see below)                             |
| `usage.segment` / `usage.accumulated`       | Per-segment and run-to-date counters                             |
| `tools.segment` / `tools.accumulated`       | Tool call counters, including `byName`                           |
| `contentMode`, `previewLimit`, `redactions` | Content policy used and redaction count                          |
| `input`                                     | User text/attachment metadata, present only on `segmentIndex: 0` |

The starter does not estimate cost; records contain raw provider usage only.
Usage fields reported by the provider are kept; missing fields are omitted
rather than set to zero.

### Events

All events carry `type`, `at`, `durationMs`, and `status`. Event types:

- `agent_step` — step/node name, kind, step number;
- `llm_call` — role, provider/model, streaming flag, finish reason, request/
  response text previews, token usage, provider error;
- `tool_call` — tool name, call id, status, argument/result previews, and
  structured `fetch_*` metadata (`pages`, `truncated`, `extractedChars`,
  `format`, `bytes`, etc.);
- `transcription_call` — model, audio duration, language, `seconds`/
  `totalTokens` usage, transcript preview;
- `vision_call` — model, task/response preview, token usage;
- `hitl_interrupt` — interrupt id, action request names and arguments;
- `hitl_resume` — decision types, resume value/`editedAction`, optional
  `resumeMessage` and `waitedMs`;
- `error` — source, code/type, redacted/truncated message (no stack or env);
- `cancellation` — reason and optional message.

## Content modes and redaction

| `RUN_TELEMETRY_CONTENT_MODE` | What is written                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `metadata`                   | Identifiers, timings, counters, content-mode marker; no prompts, arguments, results, transcripts or error messages       |
| `preview` (default)          | Metadata plus truncated previews; each preview content string is capped by `RUN_TELEMETRY_PREVIEW_LIMIT` (default `400`) |
| `full`                       | Full content (redacted), explicit opt-in only                                                                            |

Secret-like values are redacted recursively before truncation or writing in
every mode: API keys (`sk-…`, `lsv2_…`), `Bearer`/`Authorization`/`Basic`,
`Cookie`/`Set-Cookie`, `x-agent-service-token`, `x-api-key`, query secrets,
sensitive JSON keys, `data:…;base64,…` and long base64 blobs. `redactions` is
the number of replacements applied to the segment. In `preview`, the system
prompt is represented only by its length/marker; in `full`, it is written
redacted.

Redaction is pattern-based and best-effort. `preview` and especially `full`
can still contain private user content that does not match a known secret
pattern. Keep `preview` as the default, use `full` only for temporary local
debugging, and do not commit JSONL files.

## Where telemetry lives and what it does not do

- The starter keeps no run history database, viewer or `localStorage`; sinks
  only write records.
- The LangGraph checkpoint stores only `telemetryState`: run/segment
  correlation ids and numeric counters. Prompts, tool arguments/results,
  previews and HITL payloads are never copied into the checkpoint.
- Sink failures are logged and never fail or delay the agent run.
- Telemetry does not call the model provider or tools an extra time.
- D1 (in-chat usage summary) is implemented in the web UI: a compact per-request
  line (model, tokens, wall-clock time, tool-call counts) derived from messages
  and SDK metadata the chat already has. It does not read telemetry sinks,
  write new state, or depend on `RUN_TELEMETRY_SINK`. D2 (profile picker UI) is
  implemented web-only from a static env allowlist and leaves telemetry
  unchanged. To disable telemetry completely, set `RUN_TELEMETRY_SINK=off`
  and restart the agent. See `apps/web/docs/roadmap.md` for the summary's
  limitations.

For model profiles and selection precedence, see the
[agent README](../apps/agent/README.md#model-profiles) and the
[root README](../README.md#model-profiles).
