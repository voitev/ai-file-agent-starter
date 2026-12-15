# Contributing

Thanks for taking a look at this starter template.

## Setup

Requirements: Node.js 20 and pnpm.

```bash
pnpm install
cp .env.example .env.local
cp examples/demo-agent/.env.example examples/demo-agent/.env
# Set OPENROUTER_API_KEY in examples/demo-agent/.env.
```

## Commands

```bash
pnpm dev              # Next.js dev server
pnpm demo:dev         # demo LangGraph backend (langgraphjs dev)
pnpm lint
pnpm lint:fix
pnpm format
pnpm format:check
pnpm typecheck        # frontend + demo backend
pnpm demo:typecheck
pnpm verify           # format:check, lint, typecheck, build
```

There is no test suite in v0.1.0. The demo is verified with the manual checklist in
`examples/demo-agent/README.md`.

## Project structure

- `src/app` — pages, components, hooks, providers.
- `src/components/ui` — shadcn-generated primitives.
- `src/lib/uploads` — attachment types, upload client, local storage.
- `examples/demo-agent` — text-only DeepAgents demo backend.
- `docs/` — public documentation.

Keep code, API names, filenames, and documentation in English.

## Pull requests

- Keep changes focused and explain the behavior change.
- Do not mix documentation, refactoring, and feature work in one PR unless they are
  inseparable.
- Run `pnpm verify` before opening a PR.
- PR titles use a type prefix: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`,
  `test`, `build`, `ci`, `chore`, `revert`, or `release`.
- Scopes are optional.

## Do not commit

- `.env`, `.env.local`, and `examples/demo-agent/.env`;
- `.data/` and uploaded files;
- `.next/`, `node_modules/`, and `.langgraph_api/`;
- internal `plans/` and `.opencode/` files.

## HITL rules

- Resume an interrupt only with
  `stream.submit(null, { command: { resume: value } })`.
- Use camelCase `editedAction` in edit decisions:

  ```ts
  {
    decisions: [
      {
        type: "edit",
        editedAction: { name: "propose_mood", args: { mood: "peaceful" } },
      },
    ],
  }
  ```

- Do not change `editedAction` to `edited_action` without checking the installed SDK.
- Interrupt payloads use `actionRequests` and `reviewConfigs`.

## Dependencies

Do not bulk-update dependencies. Change a version only when there is a specific
reason, and run `pnpm install` and `pnpm verify` afterwards.

## Documentation

Public documentation is in English. Update the relevant file in `docs/` when behavior,
configuration, or commands change.
