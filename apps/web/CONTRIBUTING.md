# Contributing

Thanks for taking a look at this starter template.

## Setup

Requirements: Node.js 24 and pnpm.

```bash
pnpm install
cp .env.example .env.local
# Set ALLOWED_EMAILS, DEMO_PASSWORD_HASH and AUTH_SECRET (see docs/configuration.md).
```

The app talks to a separate LangGraph deployment. The reference agent lives in
`apps/agent` of the starter monorepo; start it from the monorepo root with
`npm run dev:agent`.

## Commands

```bash
pnpm dev              # Next.js dev server
pnpm lint
pnpm lint:fix
pnpm format
pnpm format:check
pnpm typecheck
pnpm test             # vitest: uploads, auth, usage summary
pnpm verify           # format:check, lint, typecheck, test, build
```

Automated tests cover `src/lib/uploads`, `src/lib/auth` and
`src/lib/usage-summary`. Route handlers and `proxy.ts` are covered by runtime
smoke checks. End-to-end demo checks are the six
scenarios in the starter repository's `docs/demo-scenarios.md`.

## Project structure

- `src/app` — pages, components, hooks, providers.
- `src/components/ui` — shadcn-generated primitives.
- `src/lib/uploads` — attachment types, upload client, storage adapters.
- `src/lib/auth` — allowlist, session, rate limiting, service token.
- `src/lib/usage-summary` — pure per-request usage aggregation and formatting.
- `src/proxy.ts` — route gate (Next 16 renamed middleware to proxy).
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

- `.env`, `.env.local`, and any local agent `.env`;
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
        editedAction: { name: "save_note", args: { title: "Edited title" } },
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
