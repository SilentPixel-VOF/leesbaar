# Quality baseline

Written on 2026-11-16, with step 1's code, from the practices of the sibling projects
(`../tailmeds/docs/quality-baseline.md` is the model). `CLAUDE.md` holds the rules; this file holds
the plan. When a row is done, delete it here rather than adding a "done" paragraph.

## What carries over

| Lesson | Where it comes from | leesbaar |
| --- | --- | --- |
| One written source of rules that a session reads first | all siblings' `CLAUDE.md` | `CLAUDE.md` |
| The spec lives in the repository, with markers saying what is built | product `Planning.md` | `Planning.md` |
| A board with a decision log, kept lean by a check | product `PROGRESS.md` | `PROGRESS.md`, `scripts/check-board.mjs` |
| No em dashes, enforced | all siblings | `scripts/check-no-em-dash.mjs`, hook and CI |
| No secret in a tracked file, enforced | leaked keys cannot be taken back | `scripts/check-no-secrets.mjs`, hook and CI |
| A change is done when it has been seen working | site "Checking a change", product testing rules | `CLAUDE.md`, "Checking a change" |
| A dependency is checked and decided, not assumed | product rule 9, `fino` alerts | `CLAUDE.md`, "Dependencies", Dependabot alerts, exact versions |
| Claude cannot reach keys or get round the hook | `.claude/settings.json` | deny rules, committed |
| A pre-commit hook moves failures before the commit | all siblings | `scripts/hooks/pre-commit`, with `pnpm check` |
| CI is one short job, because minutes are shared | `../handbook/github-actions.md` | `.github/workflows/ci.yml`, `main` and pull requests only |
| LF in the repository, whatever the Windows machine says | all siblings | `.gitattributes` |
| Formatting by Prettier with the house config | site and product `.prettierrc.json` | `pnpm format:check` in `pnpm check` |
| Types checked, here without a build | product and site `tsc --noEmit` | `jsconfig.json`, `pnpm typecheck` in `pnpm check` (2026-11-16) |
| A test that has never failed proves nothing | site "Checking a change" | each reader's rule broken once and seen red (2026-11-16) |

## Order of work

1. A lint (ESLint) once there is more than one contributor.
2. Before publishing: a licence chosen by the owners, the README written for strangers, and
   `npm publish --provenance` from CI.
