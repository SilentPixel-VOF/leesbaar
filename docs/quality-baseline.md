# Quality baseline

Written on <date>, before any app code, from the practices of the sibling projects
(`../tailmeds/docs/quality-baseline.md` is the model). `CLAUDE.md` holds the rules; this file holds
the plan. When a row is done, delete it here rather than adding a "done" paragraph.

## What carries over

| Lesson | Where it comes from | PROJECT_NAME |
| --- | --- | --- |
| One written source of rules that a session reads first | all siblings' `CLAUDE.md` | `CLAUDE.md` |
| The spec lives in the repository, with markers saying what is built | product `Planning.md` | `Planning.md` |
| A board with a decision log, kept lean by a check | product `PROGRESS.md` | `PROGRESS.md`, `scripts/check-board.mjs` |
| No em dashes, enforced | all siblings | `scripts/check-no-em-dash.mjs`, hook and CI |
| No secret in a tracked file, enforced | leaked keys cannot be taken back | `scripts/check-no-secrets.mjs`, hook and CI |
| A change is done when it has been seen working | site "Checking a change", product testing rules | `CLAUDE.md`, "Checking a change" |
| A dependency is checked and decided, not assumed | product rule 9, `fino` alerts | `CLAUDE.md`, "Dependencies", Dependabot alerts |
| Claude cannot reach keys or get round the hook | `.claude/settings.json` | deny rules, committed |
| A pre-commit hook moves failures before the commit | all siblings | `scripts/hooks/pre-commit` |
| CI is one short job, because minutes are shared | `../handbook/github-actions.md` | `.github/workflows/ci.yml`, `main` and pull requests only |
| LF in the repository, whatever the Windows machine says | all siblings | `.gitattributes` |

## Order of work

1. <The scaffold, with the stack's gates in the hook and CI in the same commit.>
