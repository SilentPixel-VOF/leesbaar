# CLAUDE.md

Guidance for Claude Code in this repository. `docs/quality-baseline.md` is the audit behind it and
the order in which the rest gets built.

## What this is

leesbaar: a command line tool that reports text that is hard to read in a built website or an
app's string files, in Dutch and English, on the developer's own machine or in CI. It is for teams
like ours: small studios shipping web and app products in both languages.

Stack (`Planning.md`): Node 22 or later, plain ES modules, `parse5` for HTML, `node:test`,
Prettier. Step 1 of the sketch is built: readers for HTML, JSON messages and dictionary modules,
sentence length, Flesch-Douma and Flesch. **Public on GitHub** (`SilentPixel-VOF/leesbaar`, since
2026-12-28, `private` dropped on `dev`); not yet published on npm.

**It reads files and writes to the terminal, nothing else.** No network, no telemetry, no service.
That is why it needs no privacy statement, and a change that would add any of these is a decision
with a reason on the board first.

## Where things are recorded

- `Planning.md`: the spec and **source of truth** for scope and rules. Every MVP feature carries a
  marker (⬜ not built, ✅ built, ➖ decided against); mark a line only when it is true in this
  repository.
- `PROGRESS.md`: the board plus a **decision log**. Where a decision amends the spec, the decision
  wins and `Planning.md` is corrected to match. Full write-ups go in `PROGRESS-archive.md` first,
  then a one-line summary on the board; `node scripts/check-board.mjs` enforces the shape (hook and
  CI). The rules are at the bottom of `PROGRESS.md`.
- `docs/quality-baseline.md`: which sibling practices apply here, which are built, and in what
  order the rest comes. Delete a row when it is done rather than adding a "done" paragraph.
- `../handbook/README.md`: what every SilentPixel project shares (the company, DNS, the mailbox,
  Vercel, Actions minutes). Link to it rather than restating it.

## Branches

Work on `dev`; `main` is what is released. A release tags the commit its build came from, and `main`
is fast-forwarded to that tag; never merge `dev` into `main`. Each release is tagged `v<version>`,
or `release-YYYY-MM-DD` where there is no version number. GitHub does not protect `main` on a
private repository on this plan, so this rule is the only thing that holds it. Commit verified work
in small logical commits and push `dev` freely: CI runs only on `main` and pull requests, so a push
to `dev` costs nothing. Never end a session with uncommitted work: usage can run out mid-task, so
every stopping point stays green and resumable. Anything that moves `main`, makes a tag or releases
waits until the user asks for that release; Claude then runs it only after CI has passed on that
exact commit, and checks the result where it went live.

## Commands

```bash
node scripts/check-no-em-dash.mjs   # no em dash in a tracked file (--staged: the hook's form)
node scripts/check-no-secrets.mjs   # no credential in a tracked file (--staged: the hook's form)
node scripts/check-board.mjs        # PROGRESS.md within its limits, every decision archived
git config core.hooksPath scripts/hooks   # once per clone: the pre-commit hook runs all three
```

## Hard constraints

- **Nothing published that is not true.** The listing, any privacy policy and the app's own copy
  must each match what the app does. A new data flow updates all of them before it ships.
- **No real personal email** in tests, fixtures, screenshots or demo data. Use `@example.com`.
- **If it ships under SilentPixel**, write the company's name exactly as registered,
  **SilentPixel V.O.F.**, never another legal form (`../handbook/company.md`).

## Checking a change

A change is done when it has been seen working, not when it has been written. Before calling it
done:

- Run the commands above and the stack's own gates.
- Run the real thing and exercise the changed path: the app, the screen, the command. Passing
  checks do not show that the feature works.
- A test you have never seen fail proves nothing: break what it guards, watch it go red, restore.
- Say what was run and what was not. A step that could not be checked is named, not skipped.

For this project:

- `pnpm check` (Prettier, `tsc` over the JavaScript, and `node --test`), and the three template checks above.
- Run the real thing on real text: `node ../leesbaar/bin/leesbaar.js out --strict` from
  `../silentpixel-site`, after its `pnpm build` with `VERCEL_ENV=production` (without it, drafts are
  built too and fail), and `node bin/leesbaar.js ../personal-crm/messages/nl.json`. A change to the Dutch
  helper also runs with `--lint` (the `.venv` set up as the README says), and in the image when the
  `Dockerfile` or `python/requirements.txt` changed. On the site's build
  compare the findings before and after the change: each new or lost one must be meant.
- A reading change is checked against the text it was made for, and the case goes into a test.

## Dependencies

- **Check a package before adding it.** Confirm on its registry that it exists and is the one
  meant, with a real maintainer and recent releases. Never install a name from memory: an invented
  name can be registered by anyone.
- **A new dependency is a decision**: one line on the board saying why it earns its place.
- **Commit the lockfile**, and install from it.
- **Read a service's privacy terms before recommending it.** Before proposing any third-party
  service, SDK or tool that may see personal data, read its privacy policy, terms and processing
  agreement on the provider's own pages: processor or controller, where data is stored, transfers
  outside the EU and on what basis, subprocessors, and whether a processing agreement exists and
  how it is accepted. Say what they say and mark what was not checked; never recommend from
  memory. `../handbook/client-sites.md` is an example of the check.

## Secrets

Keys and passwords live in the environment or the password manager, never in a tracked file.
`node scripts/check-no-secrets.mjs` is a net, not a proof. A secret that reaches a commit is
revoked: deleting the line does not take it out of the history. `.claude/settings.json` denies
Claude reading `.env` and key files, force-pushing and `--no-verify`; do not loosen it to get past
an error.

## House style

- **No em dashes anywhere**, in copy, comments or commit messages. A colon when what follows
  explains, a full stop when it stands alone, parentheses for an aside. En dashes stay for ranges.
- LF line endings (`.gitattributes`).

## A recurring defect becomes a check

When a defect that could recur is pointed out, fix the instances and offer the check in the same
session. The house shape is a dependency-free `scripts/check-*.mjs` with a header saying why it
exists, an `ALLOW` list where every entry carries its reason, `--staged` support, a line in
`scripts/hooks/pre-commit` and a step in CI. Sabotage-verify a check before trusting it. **Keep the
tooling proportionate**: take the cheap high-value checks first, in the order in the baseline.

## When a check or CI fails

- **A local check that fails on code the change did not touch** (a test timing out on a cold
  start, a flaky run): run it once more. If it fails again, do not get past it: the hook is never
  skipped. Leave the work uncommitted on `dev`, the one exception to "never end a session with
  uncommitted work", say which check failed and why it looks unrelated, and stop.
- **CI is followed to the end.** After a push or pull request that starts a CI run, watch it until
  it finishes. If it fails, read the log, fix the cause on `dev`, run the same check locally, and
  push the fix; repeat until CI passes. A rerun without a change happens once at most, for a
  failure the change did not cause; if it fails again, stop and say so, as above. A fix that would
  loosen a check, skip a job or bypass a gate is not a fix.
