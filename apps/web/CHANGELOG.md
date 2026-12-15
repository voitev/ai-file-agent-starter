# Changelog

All notable changes to this starter template are documented here.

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
