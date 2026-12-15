# Architecture

This document describes how the Next.js chat UI talks to a LangGraph/DeepAgents
deployment and where the frontend/backend boundary is.

## Overview

- The frontend is a standalone Next.js 16 / React 19 application. All page code is
  client-side (`"use client"`).
- The agent backend is a separate LangGraph deployment. The repository ships a small
  demo backend in `examples/demo-agent`.
- The UI never sends attachment binaries to LangGraph. Files are uploaded to the
  Next.js app and referenced from the human message as a text block.
- Runtime configuration is stored in browser `localStorage` under
  `deep-agent-config`; `NEXT_PUBLIC_*` values are only defaults.

## Data flow

```text
src/app/page.tsx
  -> ClientProvider (LangGraph SDK Client)
  -> ChatProvider
  -> useChat (useStream)
  -> ChatInterface
       -> ChatMessage
       -> ToolCallBox
       -> ToolApprovalInterrupt
       -> FilesPopover / FileViewDialog
       -> attachment preview components
```

`src/app/hooks/useChat.ts` owns the stream, messages, todos, files, interrupt state, and
actions (`sendMessage`, `stopStream`, `resumeInterrupt`). Components read it through
`useChatContext()`. `src/providers/ChatProvider.tsx` is only a wrapper.

The demo backend is a normal LangGraph graph:

```text
examples/demo-agent/src/agent.ts
  -> createDeepAgent
  -> model (OpenRouter)
  -> tools: propose_mood
  -> interruptOn: propose_mood
```

## Frontend and backend boundary

- `ClientProvider` creates the SDK `Client` from the current deployment URL and the
  optional LangSmith API key.
- `useChat` calls `useStream` with the active assistant ID, the current thread ID,
  `reconnectOnMount`, and `fetchStateHistory`.
- `useThreads` creates its own SDK `Client` from saved configuration for SWR. If you
  change auth, headers, or the config shape, update both places.
- The frontend has no agent API routes. The only server code is local attachment
  storage (`POST /api/uploads`, `GET /api/files/[id]`).

## Threads

`assistantId` may be either a graph name from `langgraph.json` or a deployed assistant
UUID. The app branches on this:

- **UUID**: fetch the assistant directly and filter threads by the `assistant_id`
  metadata.
- **Graph name**: search assistants by graph ID and use the default one. Local
  `langgraphjs dev` graphs do not set `assistant_id` thread metadata, so the thread
  list is not filtered by that field.

URL state is managed with `nuqs`: `threadId`, `sidebar`, and `assistantId`. Keep
`NuqsAdapter` in `src/app/layout.tsx` and the page's `Suspense` wrapper.

## Agent state

The UI reads these state keys:

| Key        | Meaning                                  |
| ---------- | ---------------------------------------- |
| `messages` | LangChain message history                |
| `todos`    | DeepAgents planning items                |
| `files`    | DeepAgents filesystem state              |
| `ui`       | Optional UI-specific state, not required |

File edits call `client.threads.updateState(threadId, { values: { files } })`. The
file editor is disabled while the stream is loading or an interrupt is pending.

## Tool calls and subagents

Tool calls may arrive through three different shapes:

1. `message.additional_kwargs.tool_calls`
2. `message.tool_calls`
3. Content blocks with `type: "tool_use"`

`ChatInterface` normalizes all three before rendering. Preserve this behavior when
changing message rendering.

`task` tool calls with `subagent_type` are rendered as subagents rather than ordinary
tool calls.

## HITL

When a graph interrupts for human approval, the interrupt value contains:

```json
{
  "actionRequests": [
    { "name": "propose_mood", "args": {}, "description": "..." }
  ],
  "reviewConfigs": [
    {
      "actionName": "propose_mood",
      "allowedDecisions": ["approve", "edit", "reject"]
    }
  ]
}
```

`ChatInterface` builds lookup maps by tool name and `ToolApprovalInterrupt` renders the
approval card. See [hitl.md](hitl.md) for the decision payloads and the resume call.

Action requests are matched to tool calls by **tool name**, not `tool_call_id`.
Duplicate same-name calls in one interrupt are ambiguous.

## Attachments

The attachment pipeline is a frontend feature:

1. The browser uploads a file to `POST /api/uploads`.
2. The file is stored locally under `.data/uploads` by default.
3. The human message contains a `[[CHAT_ATTACHMENTS]]...[[/CHAT_ATTACHMENTS]]` text
   block with metadata and an absolute `fetchUrl`.
4. A backend may implement `fetch_image`, `fetch_audio`, `fetch_pdf`, and `fetch_text`
   to read the file.

The bundled demo agent is text-only and does not implement these tools. It tells the
user to paste text instead. See [file-handling.md](file-handling.md) and
[backend-contract.md](backend-contract.md).

## Demo backend

`examples/demo-agent` is a minimal DeepAgents graph:

- `propose_mood({ mood, reason })` is gated by HITL.
- After approve or edit, the tool returns the confirmed mood and reason.
- The model then generates a small ASCII drawing for that mood.
- Reject skips the tool and lets the model ask for clarification.
- No attachment tools, vision, transcription, or PDF extraction are included.

## Configuration

`getConfig()` resolves configuration in this order:

1. Saved Settings values from `localStorage` (`deep-agent-config`).
2. `NEXT_PUBLIC_LANGGRAPH_API_URL`, `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID`, and
   `NEXT_PUBLIC_LANGSMITH_API_KEY`.

See [configuration.md](configuration.md) for the full table.

## Integration boundary

To use this UI with a real agent:

1. Replace `examples/demo-agent` with your LangGraph deployment.
2. Set the deployment URL and assistant ID in Settings or `NEXT_PUBLIC_*` values.
3. Implement the state keys your UI needs (`messages`, and optionally `todos`, `files`,
   `ui`).
4. If you want attachments, implement the optional tools in
   [backend-contract.md](backend-contract.md).
5. Select durable storage with `STORAGE_DRIVER=vercel-blob` (or add another
   `FileStorage` adapter) and add authentication before exposing the upload routes
   publicly.
