# Roadmap and Known Limitations

This document lists what the app does not do yet. It is intentionally conservative:
the repository documents only capabilities that were verified.

## Known limitations

- **Login throttling is in-memory and per instance.** Five failed attempts per email
  per 15 minutes, counted separately by each serverless instance.
- **One shared demo password.** Membership is controlled by `ALLOWED_EMAILS`; there are
  no per-user passwords, roles, or quotas.
- **No retention policy or orphan cleanup.** Abandoned drafts and removed attachments
  leave files behind.
- **No virus scanning.** Uploaded files are validated by magic bytes, not scanned.
- **Durable storage is opt-in.** The default driver keeps files on the local
  filesystem under `.data/uploads`; a private Vercel Blob adapter is available via
  `STORAGE_DRIVER=vercel-blob`. There is no S3, R2, Supabase Storage, or database
  adapter.
- **Upload size follows the hosting request limit.** On Vercel that is lower than the
  local defaults; direct-to-Blob uploads are not implemented.
- **The LangSmith API key is stored in the browser** when entered in Settings. Use a
  short-lived development key.
- **The browser talks to the LangGraph deployment directly.** Login gates the UI and
  file access, not the agent endpoint; a server-side proxy is future work.
- **Duplicate same-name tool calls in one interrupt are ambiguous.** The UI matches
  action requests to tool calls by tool name, not `tool_call_id`.
- **Debug step mode is not implemented in the UI.**
- **Tests cover `src/lib/uploads` and `src/lib/auth` only.** Route handlers and
  `proxy.ts` are covered by runtime smoke checks, not unit tests.

## Future work

- Additional storage adapters (S3, R2, Supabase Storage) and a retention job.
- Per-user passwords, roles, and quotas.
- Server-side proxy for the LangGraph deployment.
- Direct-to-Blob uploads for large files.
- Playwright E2E tests for the demo scenarios.
- Debug step mode in the UI.

The monorepo-wide roadmap (agent hosting, extra file types, sub-agents) lives in the
starter repository: `docs/roadmap.md`.

## Related docs

- [Backend contract](backend-contract.md)
- [File handling](file-handling.md)
- [Getting started](getting-started.md)
