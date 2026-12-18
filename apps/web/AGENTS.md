# AGENTS.md

## Project

- Standalone Next.js 16 / React 19 chat UI for a LangGraph / DeepAgents deployment.
- The backend is the monorepo sibling `apps/agent` (in `ai-file-agent-starter`);
  this app has no demo backend of its own. (The old `examples/demo-agent` was
  removed when the starter skeleton was created.)
- The frontend has no agent API routes. Server code is limited to auth
  (`/api/auth/login`, `/api/auth/logout`, `src/proxy.ts`) and attachment storage
  (`POST /api/uploads`, `GET /api/files/[id]`).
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
pnpm verify           # format, lint, typecheck, test, build
```

Automated tests cover `src/lib/uploads`, `src/lib/auth`,
`src/lib/usage-summary` and `src/lib/model-profiles` (vitest; validation, MIME,
client, session/JWT, allowlist, rate limit, per-request usage aggregation,
profile-id parsing and selection-to-context mapping) and run via `pnpm test`,
wired into `pnpm verify`. Modules that import
`next/*` (route handlers, `proxy.ts`) are covered by runtime smoke checks.
Manual demo verification uses the monorepo sibling agent (`apps/agent`) and the
starter plan's demo scenarios.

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
- `src/lib/model-profiles` holds the optional picker catalog types, the env
  source and the single `selectionToSubmitContext` wire adapter. `useChat` sends
  `context.requestedProfile` only while no profile is persisted; `page.tsx` keys
  `ChatInterface` by `threadId` to reset the local selection on thread change.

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

- State keys: `messages`, `todos`, `files`, optional `ui`, optional `profileId`
  (persisted by the agent; web type-only). The profile picker is editable only
  when `threadId == null`; existing threads show a locked label. `resumeInterrupt`
  must stay unchanged.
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
  in `apps/agent`; this app only uploads, stores, and serves files. Automated
  tests cover the pure `src/lib/*` modules listed above — do not claim
  component or E2E coverage.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
