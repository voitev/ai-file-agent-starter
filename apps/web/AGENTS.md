# AGENTS.md

## Project

- Standalone Next.js 16 / React 19 chat UI for a LangGraph / DeepAgents deployment.
- The backend is the monorepo sibling `apps/agent` (in `ai-file-agent-starter`);
  this app has no demo backend of its own. (The old `examples/demo-agent` was
  removed when the starter skeleton was created.)
- The frontend has no agent API routes. The only server code is local attachment
  storage (`POST /api/uploads`, `GET /api/files/[id]`).
- Runtime configuration comes from browser `localStorage` (`deep-agent-config`) and
  falls back to `NEXT_PUBLIC_*` environment defaults. The Settings dialog wins.

## Commands

Use pnpm. Node 24 is expected (`.nvmrc` and CI).

```bash
pnpm install
pnpm dev              # Next.js dev server
pnpm lint
pnpm lint:fix
pnpm format
pnpm format:check
pnpm typecheck
pnpm verify           # format, lint, typecheck, build
```

There is currently no automated test suite in this app. Manual demo
verification uses the monorepo sibling agent (`apps/agent`) and the
starter plan's demo scenarios; unit tests for `src/lib/uploads` are
planned in stage 2 of the monorepo plan.

## Architecture

- Entry: `src/app/page.tsx` → `ClientProvider` → `ChatProvider` → `useChat` →
  `ChatInterface` → `ChatMessage` → `ToolCallBox` / `ToolApprovalInterrupt`.
- `src/app/hooks/useChat.ts` owns stream state and actions. Components read it through
  `useChatContext()`. `src/providers/ChatProvider.tsx` is only a wrapper.
- `src/app/hooks/useThreads.ts` creates its own SDK `Client` from saved config for SWR.
  Update it together with `ClientProvider` when changing auth, headers, or config.
- App components live in `src/app/components`, providers in `src/providers`, and
  shadcn primitives in `src/components/ui`. Path alias: `@/*` → `src/*`.
- Attachments live in `src/lib/uploads`: shared types, MIME normalization, upload
  client, and the local storage layer. Messages carry a `[[CHAT_ATTACHMENTS]]` text
  block. See `docs/file-handling.md` and `docs/backend-contract.md`.

## HITL

- Resume an interrupt only with
  `stream.submit(null, { command: { resume: value } })`.
- Edit decisions use camelCase `editedAction`, never `edited_action`:
  `{ decisions: [{ type: "edit", editedAction: { name, args } }] }`.
- Interrupt payloads use `actionRequests` and `reviewConfigs` (camelCase).
- Action requests are matched to tool calls by tool name, not `tool_call_id`. Duplicate
  same-name calls in one interrupt are ambiguous.
- Tool calls may arrive as `additional_kwargs.tool_calls`, `message.tool_calls`, or
  content `tool_use` blocks. `ChatInterface` normalizes all three.
- `task` tool calls with `subagent_type` render as subagents.

## State and config

- State keys: `messages`, `todos`, `files`, optional `ui`.
- File edits use `client.threads.updateState(threadId, { values: { files } })`.
- `assistantId` may be a graph name or a deployed assistant UUID. Local graphs do not
  set `assistant_id` thread metadata.
- URL state uses `nuqs`: `threadId`, `sidebar`, `assistantId`. Keep `NuqsAdapter` in
  `src/app/layout.tsx` and the page's `Suspense` wrapper.

## Conventions

- Keep code, API names, filenames, and documentation in English.
- Check installed LangChain / LangGraph versions before changing APIs.
- Do not bulk-update dependencies.
- Make focused changes and run `pnpm verify` before reporting completion.
- Do not commit `.env`, `.data`, `.next`, `node_modules`, or `.langgraph_api`.
- Do not claim that this app reads attachments itself: file-reading tools live
  in `apps/agent`; this app only uploads, stores, and serves files. Do not
  claim automated tests exist here until stage 2 adds them.
