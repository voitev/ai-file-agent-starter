# Demo Agent: Text Mood Analyzer

Minimal DeepAgents backend for the starter template. It demonstrates streaming, a tool
call, HITL approve/edit/reject/resume, and continuation after approval.

The flow is intentionally small:

```text
user text -> mood analysis -> propose_mood (HITL) -> model-generated ASCII art
```

The demo is text-only. It does not read attachments, call vision or transcription
models, or use external storage.

## Prerequisites

- Node.js 24
- pnpm
- An OpenRouter API key

## Setup

```bash
# from the repository root
pnpm install
cp examples/demo-agent/.env.example examples/demo-agent/.env
```

Set `OPENROUTER_API_KEY` in `examples/demo-agent/.env`. `AGENT_MODEL` is optional and
defaults to `nvidia/nemotron-3-ultra-550b-a55b:free`.

## Run

```bash
# terminal 1
pnpm demo:dev

# terminal 2
pnpm dev
```

Open <http://localhost:3000>, open Settings, and use:

- Deployment URL: `http://127.0.0.1:2024`
- Assistant ID: `agent`

## Tool contract

### `propose_mood`

```ts
{
  mood: string; // happy | sad | peaceful | angry | excited | mysterious | neutral
  reason: string; // one short sentence
}
```

The tool is gated by HITL. It runs only after the user approves or edits the proposal
and returns the confirmed mood and reason. The model then draws the ASCII art.

- **Approve** uses the proposed mood.
- **Edit** replaces the arguments; the model uses the edited mood.
- **Reject** skips the tool and lets the model ask a clarifying question.

## Manual scenarios

1. Send a positive paragraph, approve the mood, and check the ASCII art.
2. Use **Edit** to change the mood and confirm the art follows the edited value.
3. Use **Reject** and confirm no art is produced.
4. After a successful drawing, say the mood was different and confirm a new approval.
5. Attach a file and confirm the agent says the demo is text-only.
6. Optionally ask for a multi-step plan (`write_todos`) or to save the drawing
   (`write_file`).

## Limitations

- Text-only: uploaded attachments are not read.
- No persistence beyond LangGraph thread state.
- Art quality and the exact drawing depend on the model.
- No unit or E2E tests in this version.
- Local development only; no auth or production storage.
