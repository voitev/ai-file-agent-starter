# Changelog

All notable changes to this starter template are documented here.

## Unreleased

- feat: optional model-profile picker on new threads from the build-time
  `NEXT_PUBLIC_AGENT_MODEL_PROFILES` allowlist. "Default (server)" keeps the
  agent default; a named choice is sent once as `context.requestedProfile` and
  is locked to the thread afterwards. Hidden when the env is empty.
- feat: compact per-request usage summary under assistant messages (model,
  tokens, wall-clock time, tool-call counts), derived from messages the chat
  already has. No cross-run comparison; `n/a` when the provider omits usage;
  time includes network, tools and HITL wait; errors use the stream banner.

## v0.1.0

Initial public starter.

- Next.js 16 / React 19 chat UI for DeepAgents and LangGraph deployments.
- Streaming chat, thread list, and thread history.
- DeepAgents state: `todos` and `files`.
- Tool calls and subagents rendered in the chat.
- HITL approvals: approve, edit, reject, and resume after reload.
- Attachment upload UI for images, audio, PDF, and TXT.
- Local attachment storage under `.data/uploads`.
- Settings dialog with `NEXT_PUBLIC_*` defaults.
- Text-only demo backend in `examples/demo-agent`:
  - `propose_mood` HITL tool;
  - model-generated ASCII art;
  - no attachment tools.
- Documentation in English.

Known limitations are listed in [docs/roadmap.md](docs/roadmap.md).
