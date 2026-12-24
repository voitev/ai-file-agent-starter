# Repository topology and upstream sync

This monorepo (`voitev/ai-file-agent-starter`) is the single source of truth
for development. Everything else is a seed, a showcase, or an external
reference.

## Sources

| Path / repo | Role |
| --- | --- |
| `github.com/voitev/deep-agents-ui` (local clone `C:\work\!git_deep-agents-ui-public`) | Seed for `apps/web` (subtree import at skeleton creation, `main` @ `a992dc5`) and release-export destination. No hand commits after the starter exists — exports only |
| `github.com/voitev/deep-agent-server` (local clone in `voit_apps/deep-agent-server`) | Seed for `apps/agent` (subtree import at skeleton creation, `master`) and release-export destination |
| `langchain-ai/deep-agents-ui` (upstream) | External reference only. There is deliberately **no merge ancestry** between upstream history and `apps/web`; upstream is never merged |
| retired local dev copy (`voit_apps/deep-agents-ui`) | Out of the topology. Not a source and not an upstream entry point; by owner decision the directory is frozen and not touched at all. Archiving or removing it is a separate future decision |

## Divergences of `apps/web` from its seed

Recorded at skeleton creation (stage 1):

- `examples/demo-agent` removed (replaced by `apps/agent`); `demo:dev` /
  `demo:typecheck` scripts removed from `apps/web/package.json`.
- `.github/dependabot.yml` is absent (removed from the showcase before the
  seed import, commit `a992dc5` on the showcase). Dependabot configuration
  lives only at this monorepo root (`.github/dependabot.yml`, directories
  `/apps/web` and `/apps/agent`). GitHub has no Disable toggle for
  Dependabot version updates — deleting the file is the way to disable it.
- The retired dev copy's unique `.gitignore` line
  (`/PUBLISHING.release-starter.md`) was **not** carried over: publishing
  notes are not used in the starter.
- `apps/agent/plans/ai-file-agent-starter-plan.md` removed (stage 1.5,
  plan relocation): the completed starter plan lived at this monorepo root
  in `plans/` and was archived after `v0.1.0` at
  `plans/archive/ai-file-agent-starter-plan.md`, outside both subtree
  prefixes, so it is not exported to either showcase. The stale copy that
  arrived with the `apps/agent` seed import was removed from
  `voitev/deep-agent-server` by the stage-8 export. The backend showcase
  keeps a stub pointing at the archived plan.

- `DESIGN.md` added at the app root (stage 1.5): records the existing
  shadcn/slate design tokens for design reviews. No visual redesign.
- `AGENTS.md` cleaned of stale `examples/demo-agent` / `demo:*`
  references left over from the skeleton cleanup (stage 1.5).
- `next` updated `16.2.6` → `16.5.1` and `eslint-config-next`
  `16.1.6` → `16.5.1` (pre-stage-2 security microstep, 2026-12-15): later
  16.x security advisories affect the installed version (among them a
  Middleware/Proxy bypass fixed in `16.2.11` and an HttpOnly-cookie
  exposure on Edge routes fixed in `16.4.5` — the exact surfaces stage 5
  builds on with `proxy.ts` and the `demo_session` cookie). React stays
  pinned at `19.1.0` (peer-satisfied by both versions). The update also
  removes the previous `next`/`eslint-config-next` version skew.
  `pnpm verify` passes on `16.5.1`; `pnpm audit` reports no advisories
  for `next`. Runtime smoke on the updated version (web dev server +
  agent): the chat UI renders, a text exchange completes, and file
  upload via `/api/uploads` works; `/_next/mcp` reports
  `get_compilation_issues` empty and `get_errors` clean. `apps/web/AGENTS.md` gained the `nextjs-agent-rules` /
  `nextjs-agent-upgrade` managed blocks that `next dev` on 16.5
  auto-generates there (reverting them just re-dirties the tree on the
  next dev run, so they are committed with this change).

- File-type expansion (stage 2, 2026-12-15): `apps/web` gained
  `image/gif`, `image/avif`, `audio/mpeg`, `audio/wav`, `text/markdown`,
  `text/csv` and `application/json` support in `src/lib/uploads`, browser MIME
  aliases (`audio/x-wav`, `text/x-markdown`) and an extension fallback for
  empty/generic browser MIME types. `fetch_image` needed no changes (its
  `Accept` header and magic-byte detector already covered GIF/AVIF); the
  backend changes are `audio-format.ts` (MP3/WAV), `fetch_text.tool.ts`
  (text-like MIME types) and the prompt wording in `agent.ts`. Unit tests
  were added on both sides: `vitest` became an `apps/web` devDependency with
  tests limited to `src/lib/uploads/**`, wired into `pnpm verify`.
  Live precheck for stage 2: `qwen/qwen3-asr-1.7b` on OpenRouter accepts both
  WAV and MP3 (real requests, HTTP 200, correct transcripts).

- DOCX support (stage 3, 2026-12-15): `apps/web` gained a new `document`
  kind for `application/vnd.openxmlformats-officedocument.wordprocessingml.document`.
  Detection requires the ZIP `PK\x03\x04` header plus a `word/document.xml`
  entry (a renamed XLSX/plain ZIP is rejected), with a
  `MAX_DOCUMENT_UPLOAD_BYTES` limit (25 MB default) and a document preview
  card. The backend gained the `fetch_docx` tool backed by `mammoth`
  (new dependency in `apps/agent`), returning extracted text with the same
  truncation contract as `fetch_text`.
- Vercel Blob storage (stage 4): `apps/web` gained a `VercelBlobStorage`
  adapter behind the existing `FileStorage` interface, selected by
  `STORAGE_DRIVER=vercel-blob` (`@vercel/blob` 2.9.0 pinned exact in
  `apps/web`; private blobs at `attachments/<uuid>.bin` plus a JSON sidecar,
  mirroring the local layout). `StoredFile` and the `save()` input gained an
  optional `ownerEmail` for stage 5; the local adapter persists it in its
  sidecar through the same shared metadata parser.
- Allowlist auth and file ownership (stage 5, 2026-12-15): `apps/web` gained
  `src/lib/auth/*` (allowlist, bcrypt demo password, `jose` HS256 session,
  in-memory login throttle, constant-time service-token check),
  `/login`, `/api/auth/login`, `/api/auth/logout`, and `src/proxy.ts` (Next 16
  renamed middleware to proxy; it defaults to the Node.js runtime). Uploads
  store the session email as `ownerEmail`; `/api/files/<id>` serves the owner
  or a request with `x-agent-service-token`, and sends
  `Content-Security-Policy: sandbox`. `apps/agent` sends that header when
  `AGENT_FILE_SERVICE_TOKEN` is set. New dependencies in `apps/web`:
  `bcryptjs` 3.0.3 and `jose` 6.3.1 (pinned exact).

- Demo packaging (stage 6, 2026-12-15): the root `README.md` now documents the
  authenticated flow (login, uploads, storage drivers, service token), the supported
  attachment types and the cost profile; `docs/demo-scenarios.md` holds the six
  acceptance scenarios, `docs/roadmap.md` the extension matrix, and
  `scripts/make-demo-fixtures.mjs` generates the (git-ignored) demo fixtures. The stale
  `examples/demo-agent` references were removed from the `apps/web` docs (`README`,
  `docs/getting-started`, `docs/architecture`, `docs/backend-contract`, `docs/hitl`,
  `docs/roadmap`, `CONTRIBUTING`, `SECURITY`), which now describe the web app and point
  at `apps/agent` in this monorepo. `apps/web/CHANGELOG.md` is left as historical
  record. Root `.gitignore` added for the generated fixtures.

- Dev-origin fixes found while running the stage 6 acceptance (2026-12-15):
  opening the documented `http://127.0.0.1:3000` left the UI stuck on
  "Loading configuration..." because Next 16 blocks dev resources for that
  host unless `allowedDevOrigins: ["127.0.0.1"]` is set in
  `apps/web/next.config.ts`, and the browser could not reach the agent
  because `apps/agent/langgraph.json` allowed only `http://localhost:3000`.
  Both are development-scoped changes; the CORS list now also contains
  `http://127.0.0.1:3000`.

- Release packaging (stage 8, 2026-12-16): the backend plan stub is kept at
  `apps/agent/plans/ai-file-agent-starter-plan.md` so the public export still
  points readers to the completed plan, now archived at
  `plans/archive/ai-file-agent-starter-plan.md` in this monorepo. Both app
  READMEs link to `ai-file-agent-starter` and state that development happens
  here; the agent README and `.env.example` no longer point at paths that only
  exist inside the monorepo. The remaining `pnpm demo:dev` placeholder in
  `apps/web/.github/ISSUE_TEMPLATE/bug_report.yml` was replaced with the
  reference-agent startup step. `v0.1.0` was published from the stage-8
  exports; Dependabot PRs opened in the starter were closed and their branches
  removed after the release.

Later divergences (deploy docs at stage 7) are demo features developed here and
exported at release time; they are documented in the stage docs as they land.

## Project tooling skills (stage 1.5)

Web-development OpenCode skills are vendored copies at the monorepo root
in `.agents/skills/`, pinned by `skills-lock.json`. They sit outside both
subtree prefixes, so release exports never carry them into the showcases.

| Skill | Source | Installed |
| --- | --- | --- |
| `next-dev-loop`, `next-bundle-optimizer`, `next-performance` | `vercel/next.js` @ `826bd01` | 2026-12-15 |
| `vercel-react-best-practices`, `web-design-guidelines` | `vercel-labs/agent-skills` @ `18e8440` | 2026-12-15 |

Install mode is **copy** (never symlink — this repository is public).
Update procedure: re-run the `skills add … --copy` commands from the
root `AGENTS.md`, review the diff like any upstream change, refresh the
table above, and run `npm run verify`.

The `next-devtools` MCP server is configured in the root
`opencode.jsonc` with a pinned version (`next-devtools-mcp@0.4.2` at
install time); bump it deliberately, not via `@latest`. The
`agent-browser` skill is intentionally not vendored — the `browse` MCP
already covers browser verification on the maintainer's machine.

## Manual upstream sync procedure

Because there is no merge ancestry, upstream updates are ported by hand:

1. On a separate branch in this repository, review the upstream diff for
   the new release (`langchain-ai/deep-agents-ui`).
2. Port the needed files/changes into `apps/web` (resolve conflicts against
   the divergences listed above).
3. Run `pnpm --dir apps/web verify`.
4. Merge the branch, then export a release (see below).

Never use `--allow-unrelated-histories` to fake a merge with upstream.

## Release exports

- `apps/web` → `voitev/deep-agents-ui`: `git subtree split --prefix=apps/web`
  from this repository, pushed to `main` via the local showcase clone.
  Fetch first and require a fast-forward; force push only by explicit owner
  decision.
- `apps/agent` → `voitev/deep-agent-server`: same procedure with
  `--prefix=apps/agent`.

At `v0.1.0` the backend `master` was force-updated on GitHub with explicit
owner approval because two docs-only commits had landed in the showcase after
the seed import (`3d75627` → `12dd628`). Prefer fast-forward exports next time;
force push only by explicit owner decision.

At `v0.2.0` both showcase branches are fast-forward exports from monorepo
commit `15e662b`: `voitev/deep-agents-ui` `main` → `230dde6` (`apps/web`) and
`voitev/deep-agent-server` `master` → `4ef1027` (`apps/agent`). These exports
include model profiles, run telemetry, the SQLite agent server, the pnpm
migration, Docker packaging, the authoring guide and the verified agent
dependency updates. No force push was needed.
