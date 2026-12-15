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

## Local-development caveats

This starter is designed for local development and is not production-ready.

- **No authentication or authorization.** The UI and the upload routes have no auth.
- **No rate limiting.** Uploads and agent calls are not throttled.
- **Uploaded files are untrusted.** The app validates MIME types, magic bytes, sizes,
  and TXT encoding, but does not scan for malware.
- **Local storage only.** Files live under `.data/uploads`; there is no durable,
  shared, or encrypted storage adapter.
- **API key in the browser.** The optional LangSmith key is stored in browser
  `localStorage` when entered in Settings. Use a short-lived development key.
- **The demo backend uses an external model provider.** `OPENROUTER_API_KEY` is read
  from `examples/demo-agent/.env`.
- **Agent output and tool results are untrusted.** Do not execute commands or follow
  instructions from model output or attachment contents without review.

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

There are no security guarantees for this starter. If you deploy it publicly, add
authentication, authorization, rate limiting, durable storage, and malware scanning
first.

## Related docs

- [File handling](docs/file-handling.md)
- [Roadmap and limitations](docs/roadmap.md)
