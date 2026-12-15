# Roadmap and Known Limitations

This document lists what v0.1.0 does not do yet. It is intentionally conservative: the
repository documents only capabilities that were verified.

## Known limitations

- **No automated tests in v0.1.0.** The frontend and the demo backend have no unit,
  integration, or E2E test suite. `pnpm verify` runs formatting, lint, typecheck, and
  build only.
- **The demo agent is text-only.** It does not read uploaded attachments. The upload
  and storage pipeline is a frontend feature; optional attachment tools are described
  in [backend-contract.md](backend-contract.md).
- **Attachment storage is local-development only.** There is no authentication, rate
  limiting, retention policy, or virus scanning. Do not expose `/api/uploads` or
  `/api/files/:id` as-is in a public deployment.
- **Durable storage is opt-in.** The default driver keeps files on the local
  filesystem under `.data/uploads`; a private Vercel Blob adapter is available via
  `STORAGE_DRIVER=vercel-blob`. There is no S3, R2, Supabase Storage, or database
  adapter, and no retention or cleanup.
- **No orphan cleanup.** Files are not deleted automatically when a draft is abandoned
  or an attachment is removed before sending.
- **The LangSmith API key is stored in the browser** when entered in Settings. Use a
  short-lived development key.
- **Duplicate same-name tool calls in one interrupt are ambiguous.** The UI matches
  action requests to tool calls by tool name, not `tool_call_id`.
- **Debug step mode is not implemented in the UI.**
- **No multi-user or production infrastructure.** There is no authentication,
  tenancy, billing, or hosted deployment.
- **The demo model requires an OpenRouter API key.**
- **No screenshots or sanitized assets in v0.1.0.** The README is text-only.

## Future work

- Reusable chat packages for other agents.
- Retention and cleanup for stored attachments (and additional storage adapters).
- Automated tests and a CI test job.
- Authentication, authorization, and rate limiting for uploads and deployments.
- Debug step mode in the UI.
- Optional attachment tools in the demo agent (image, audio, PDF, TXT).
- Sanitized screenshots and a short demo video.

## Related docs

- [Backend contract](backend-contract.md)
- [File handling](file-handling.md)
- [Getting started](getting-started.md)
