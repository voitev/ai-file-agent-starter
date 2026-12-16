# AGENTS.md — ai-file-agent-starter (monorepo root)

## Purpose and layout

Reusable starter: a LangGraph/DeepAgents chat agent plus a Next.js chat UI
with file attachments. This repository is the **single source of truth**
for development. The public `voitev/deep-agents-ui` and
`voitev/deep-agent-server` repositories are release exports only.

```text
apps/web    Next.js 16 / React 19 chat UI (pnpm) — uploads, storage, chat client
apps/agent  LangGraph agent with fetch_* file tools (npm)
plans/      archived completed plan: plans/archive/ai-file-agent-starter-plan.md
docs/       roadmap, follow-up docs, upstream sync, demo materials
.agents/skills/  Project OpenCode skills for web work (stage 1.5, see below)
```

- **Run OpenCode from this root.** Root skills and `opencode.jsonc` are
  picked up from here, not from `apps/web` or `apps/agent`.
- The starter `v0.1.0` development plan is complete and archived at
  `plans/archive/ai-file-agent-starter-plan.md` (historical reference, not
  an active checklist). New work follows `docs/roadmap.md` and
  `docs/starter-todo-model-config-and-run-telemetry.md`. There is only a
  stub in the backend repository — do not look for the plan there, and do
  not read the removed copy that used to sit in `apps/agent/plans/`.
- Nested instructions still apply inside each app:
  `apps/web/AGENTS.md` (frontend, HITL contract) and
  `apps/agent/AGENTS.md` (agent backend, tools, file handling). The HITL
  resume contract is `stream.submit(null, { command: { resume: value } })`
  with `editedAction` — preserve it.

## Commands (from this root)

```bash
npm run dev:web     # pnpm --dir apps/web dev        (port 3000)
npm run dev:agent   # npm --prefix apps/agent run dev (port 2024)
npm run verify      # web verify + agent typecheck & tests
```

Package managers are deliberately not unified yet: web stays on pnpm
(own lockfile), agent on npm (own lockfile). Do not change lockfiles or
add dependencies without a concrete benefit.

## Repository topology rules (do not break)

- Development happens **only here**. Public showcases receive code solely
  via `git subtree split` exports (plan stage 8); never hand-commit to the
  showcase clones.
- Upstream `langchain-ai/deep-agents-ui` is never merged — there is no
  merge ancestry by design. Sync = manual diff audit on a branch here
  (see `docs/upstream-sync.md`).
- Dependabot lives only at this root (`.github/dependabot.yml`).
- The retired local dev copy `C:\work\lang_chain
lessons\voit_apps\deep-agents-ui` is frozen by owner decision: do not
  touch it at all, and never use it as a source or upstream entry point.
- All external actions (GitHub repo creation, push, branch deletion) are
  performed by the owner from the assistant's exact instructions. The
  assistant does local work: files, local commits in this repository,
  installs, verification. Never print secret values.

## OpenCode skills and MCP (stage 1.5)

Project skills for web work live in `.agents/skills/` (copies, pinned in
`skills-lock.json`; sources and update procedure in
`docs/upstream-sync.md`):

- `next-dev-loop` — after editing `apps/web`, verify in the **running**
  dev server: start `npm run dev:web`, check compile/runtime errors via
  the `next-devtools` MCP (`/_next/mcp`), and check the rendered page in
  the browser (MCP `browse`). Typecheck alone is not proof.
- `vercel-react-best-practices` — default patterns for React/Next code.
- `next-performance`, `next-bundle-optimizer` — load/route performance
  and bundle work when relevant.
- `web-design-guidelines` — mandatory design/a11y review **before**
  submitting UI changes (plan stages 2, 3, 5), against
  `apps/web/DESIGN.md`.

MCP: root `opencode.jsonc` registers `next-devtools`
(`next-devtools-mcp@0.4.2`, pinned). It only works while `dev:web` is
running on port 3000; if you run Next on another port, restart it on
3000 or expect the MCP to be unreachable. Check `/skills` and `/mcps`
in OpenCode from this root to confirm pickup.

Agent-backend skills remain in `apps/agent/.opencode/skills/` (8 project
skills, listed in `apps/agent/AGENTS.md`).

## Design boundary

`apps/web/DESIGN.md` records the existing shadcn/slate token system.
New surfaces (file previews, login page) build on those tokens; do not
restyle existing upstream screens or introduce a new palette without a
separate owner decision.

## Verification

Before reporting any change: `npm run verify` from this root (web
format/lint/typecheck/build + agent typecheck/tests), plus the acceptance
criteria of the relevant roadmap or follow-up task. Do not claim a command
passed unless it actually ran.
