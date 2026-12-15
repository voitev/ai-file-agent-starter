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
| retired local dev copy (`voit_apps/deep-agents-ui`) | Out of the topology. Not a source, not an upstream entry point; archived/removed after the starter skeleton was verified |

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
  plan relocation): the canonical starter plan now lives at this monorepo
  root in `plans/ai-file-agent-starter-plan.md`, outside both subtree
  prefixes, so it is not exported to either showcase. The stale copy that
  arrived with the `apps/agent` seed import is deleted here and will be
  removed from `voitev/deep-agent-server` by the stage-8 export. The
  backend showcase keeps a stub pointing at the canonical plan.

Later divergences (file types, DOCX, Vercel Blob storage, authorization)
are demo features developed here and exported at release time; they are
documented in the stage docs as they land.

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
