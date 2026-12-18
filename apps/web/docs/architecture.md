# Architecture

This document describes how the Next.js chat UI talks to a LangGraph/DeepAgents
backend and where the frontend/backend boundary is.

## Overview

- The frontend is a standalone Next.js 16 / React 19 application. Page code is
  client-side (`"use client"`); server code exists only for auth and attachment
  storage.
- The reference backend is `apps/agent`, run by default as an own Node process with
  SQLite state (`npm --prefix apps/agent run start`). It embeds the official
  experimental LangGraph server routes and exposes the same SDK protocol; no
  LangSmith service or Agent Server subscription is required. Any compatible
  LangGraph deployment with a `messages` channel still works.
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
       -> MessageUsageSummary
       -> ToolCallBox
       -> ToolApprovalInterrupt
       -> FilesPopover / FileViewDialog
       -> attachment preview components
```

`src/app/hooks/useChat.ts` owns the stream, messages, todos, files, interrupt state, and
actions (`sendMessage`, `stopStream`, `resumeInterrupt`). Components read it through
`useChatContext()`. `src/providers/ChatProvider.tsx` is only a wrapper.

The reference backend is a normal LangGraph graph:

```text
apps/agent/src/agent.ts
  -> createDeepAgent
  -> model (OpenRouter)
  -> tools: fetch_image, fetch_audio, fetch_pdf, fetch_docx, fetch_text
```

It has no HITL-gated tool of its own; the UI supports interrupts for any deployment
that emits them.

## Frontend and backend boundary

- `ClientProvider` creates the SDK `Client` from the current deployment URL and the
  optional LangSmith API key (unused by the local own server).
- `useChat` calls `useStream` with the active assistant ID, the current thread ID,
  `reconnectOnMount`, and `fetchStateHistory`.
- `useThreads` creates its own SDK `Client` from saved configuration for SWR. If you
  change auth, headers, or the config shape, update both places.
- The frontend has no agent API routes. Server code is limited to auth
  (`/api/auth/login`, `/api/auth/logout`, `src/proxy.ts`) and attachment storage
  (`POST /api/uploads`, `GET /api/files/[id]`).

## Threads

`assistantId` may be either a graph name from `langgraph.json` or a deployed assistant
UUID. The app branches on this:

- **UUID**: fetch the assistant directly and filter threads by the `assistant_id`
  metadata.
- **Graph name**: search assistants by graph ID and use the default one. The
  reference own server exposes a read-only assistant catalog from its graph
  registry and stores `assistant_id`/`graph_id` metadata on threads. Local
  `langgraphjs dev` graphs do not set that metadata, so the thread list is not
  filtered by that field there.

URL state is managed with `nuqs`: `threadId`, `sidebar`, and `assistantId`. Keep
`NuqsAdapter` in `src/app/layout.tsx` and the page's `Suspense` wrapper.

## Agent state

The UI reads these state keys:

| Key              | Meaning                                                        |
| ---------------- | -------------------------------------------------------------- |
| `messages`       | LangChain message history                                      |
| `todos`          | DeepAgents planning items                                      |
| `files`          | DeepAgents filesystem state                                    |
| `ui`             | Optional UI-specific state, not required                       |
| `resolvedModels` | Optional model records; used for the usage-summary label       |
| `profileId`      | Optional id of the thread's model profile; shown by the picker |

File edits call `client.threads.updateState(threadId, { values: { files } })`. The
file editor is disabled while the stream is loading or an interrupt is pending.

## Tool calls and subagents

Tool calls may arrive through three different shapes:

1. `message.additional_kwargs.tool_calls`
2. `message.tool_calls`
3. Content blocks with `type: "tool_use"`

`ChatInterface` normalizes all three before rendering. Preserve this behavior when
changing message rendering.

`src/lib/usage-summary` computes the per-request usage line from these normalized
tool calls, message usage metadata, checkpoint timestamps and the optional
`resolvedModels` state. `MessageUsageSummary` renders it; nothing is written back
to state.

`src/lib/model-profiles` holds the optional catalog types, the build-time env
source and the single `selectionToSubmitContext` adapter. `useChat` sends
`context.requestedProfile` only while no profile is persisted; `page.tsx` keys
`ChatInterface` by `threadId` so the local selection resets on thread change.

`task` tool calls with `subagent_type` are rendered as subagents rather than ordinary
tool calls.

## HITL

When a graph interrupts for human approval, the interrupt value contains:

```json
{
  "actionRequests": [{ "name": "some_tool", "args": {}, "description": "..." }],
  "reviewConfigs": [
    {
      "actionName": "some_tool",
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

1. The browser uploads a file to `POST /api/uploads` (session required).
2. The server validates the bytes, then stores them through `FileStorage`: local
   `.data/uploads` by default, or private Vercel Blob when `STORAGE_DRIVER=vercel-blob`.
3. The human message carries a `[[CHAT_ATTACHMENTS]]...[[/CHAT_ATTACHMENTS]]` text
   block with metadata and an absolute `fetchUrl`, and the uploader's email is stored
   as `ownerEmail`.
4. The backend reads the file from `GET /api/files/<uuid>`, authorized either by the
   owner's session or by the shared `x-agent-service-token` header, and exposes it to
   the model through `fetch_image`, `fetch_audio`, `fetch_pdf`, `fetch_docx`, and
   `fetch_text`.

See [file-handling.md](file-handling.md) and [backend-contract.md](backend-contract.md).

## Auth

- `ALLOWED_EMAILS` lists who may sign in; everyone shares one bcrypt-hashed password.
- The session is a signed JWT in the httpOnly `demo_session` cookie.
- `src/proxy.ts` (Next 16 renamed middleware to proxy) redirects unauthenticated pages
  to `/login` and answers `401` for API routes; route handlers repeat the checks.
- Details and the security model: [configuration.md](configuration.md) and
  [file-handling.md](file-handling.md).

## Reference agent

`apps/agent` in the starter monorepo is a general-purpose DeepAgents graph:

- tools: `fetch_image`, `fetch_audio`, `fetch_pdf`, `fetch_docx`, `fetch_text`;
- PDF text extraction with a page-range confirmation for large documents;
- DOCX extraction with mammoth; text extraction with strict UTF-8;
- no filesystem access to the host: attachments are read over HTTP only.

## Hosting

The own Node server composes the official `createEmbedServer` with the official
SQLite checkpointer and app-owned thread/run metadata. It adds assistant
discovery, status-aware thread search and CORS, and runs on loopback by default.
One process owns the SQLite database; runs are in-process and are not replayed
after a restart. The endpoint has no built-in authentication and must be behind
a proxy if exposed remotely. PostgreSQL, a shared run queue and Docker are
deferred. Operations are documented in `docs/agent-hosting.md` in the monorepo;
the wire contract itself is unchanged.

See [backend-contract.md](backend-contract.md) for the SDK surface the UI uses.

## Configuration

`getConfig()` resolves configuration in this order:

1. Saved Settings values from `localStorage` (`deep-agent-config`).
2. `NEXT_PUBLIC_LANGGRAPH_API_URL`, `NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID`, and
   `NEXT_PUBLIC_LANGSMITH_API_KEY`.

See [configuration.md](configuration.md) for the full table.

## Integration boundary

To use this UI with your own agent:

1. Deploy a LangGraph graph that implements the `messages` channel.
2. Set the deployment URL and assistant ID in Settings or `NEXT_PUBLIC_*` values.
3. Implement the optional attachment tools if you want the agent to read files; they
   must call `GET /api/files/<uuid>` with the shared service token.
4. Configure storage (`STORAGE_DRIVER`) and auth (`ALLOWED_EMAILS`, `AUTH_SECRET`)
   before exposing the app publicly.
