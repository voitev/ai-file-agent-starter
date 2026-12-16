# Roadmap and known limitations

What the demo profile deliberately does not do, and where those gaps are
planned to close. This is the single roadmap for the starter; the archived
plan in `plans/archive/ai-file-agent-starter-plan.md` §6 records the same
matrix in the context of the completed stage plan.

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

## Extension matrix

| Area | Next steps |
| --- | --- |
| Storage | Supabase Storage (plus Supabase Auth/Postgres), Cloudflare R2 or S3 behind the same `FileStorage` interface; direct-to-Blob uploads for large files; retention/cleanup job by object age; an antivirus hook before `save()` |
| Auth | Per-user password hashes instead of one shared password; tester/admin roles; Auth.js or Supabase Auth with a user table; per-user quotas |
| File types | XLSX (`fetch_spreadsheet`), PPTX; video preview/frames only, no transcription. DOCX and MD are already in the MVP |
| Agent hosting | Leave LangSmith: call the graph in a Next route with a free Postgres checkpointer (Neon) and a streaming transport; tracing to self-hosted Langfuse/OpenTelemetry |
| Agent | Domain sub-agents, a HITL tool that confirms before reading large files, structured outputs |
| Quality | Playwright E2E for the demo scenarios; upload tests in CI for both apps |

## Follow-up designs (not started)

- [Starter TODO: model/provider configuration and run telemetry](starter-todo-model-config-and-run-telemetry.md) —
  allowlisted model/provider registry, per-run model selection and a
  versioned per-run log (steps, tool calls, tokens, latency, errors).
- [Model Lab — idea and architecture](model-lab-idea.md) — separate module
  consuming the starter's model registry and run logs to store traces, view
  them and compare branches/models.

## Not planned, by decision

- Merging upstream `langchain-ai/deep-agents-ui` history. Updates are
  ported by hand; see [upstream-sync.md](upstream-sync.md).
- Changing the package managers (web stays on pnpm, agent on npm) until
  there is a concrete reason.
- Restyling the upstream UI in this starter.
