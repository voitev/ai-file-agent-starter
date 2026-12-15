# Security Policy

## Reporting a vulnerability

Do not open a public issue for security vulnerabilities.

Use GitHub Security Advisories ("Report a vulnerability") for this repository. Include:

- a short description;
- reproduction steps;
- affected versions or files;
- any suggested fix.

If private vulnerability reporting is not available, open a minimal public issue asking
the maintainer to enable it. Do not include vulnerability details in a public issue and
do not publish email or other private contact details.

## Caveats for the demo profile

This starter is designed for a small, allowlisted demo, not for public production use.

- **Auth is an allowlist plus one shared password.** There are no per-user accounts,
  roles, or quotas; login throttling is in-memory and per instance.
- **Uploaded files are untrusted.** The app validates MIME types, magic bytes, sizes,
  and text encodings, but does not scan for malware.
- **Storage is local by default.** Files live under `.data/uploads`; the Vercel Blob
  adapter is private but has no retention or cleanup policy.
- **API key in the browser.** The optional LangSmith key is stored in browser
  `localStorage` when entered in Settings. Use a short-lived development key.
- **The agent uses an external model provider.** Its key lives in the agent's own
  environment (`apps/agent/.env` in the starter monorepo), never in this app.
- **The agent service token is a shared secret.** `AGENT_FILE_SERVICE_TOKEN` must match
  on both sides and must never be exposed as a `NEXT_PUBLIC_*` variable.
- **Agent output and tool results are untrusted.** Do not execute commands or follow
  instructions from model output or attachment contents without review.

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

There are no security guarantees for this starter. If you deploy it publicly, review
the auth model, add per-user accounts and quotas, add retention and malware scanning,
and keep the agent service token server-side only.

## Related docs

- [File handling](docs/file-handling.md)
- [Roadmap and limitations](docs/roadmap.md)
