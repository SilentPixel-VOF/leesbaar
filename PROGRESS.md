# leesbaar: Project Board

> Kanban-style progress board. Claude reads this at the start of each session and updates it as
> work is completed. The spec lives in `Planning.md` (source of truth for scope and rules); where
> the Notes & Decisions below amend it, the decision log wins.
>
> **This board is a summary, not the record.** Full decision write-ups and finished history live
> in [`PROGRESS-archive.md`](PROGRESS-archive.md). `node scripts/check-board.mjs` enforces the
> shape (hook and CI). See "How to update this board" at the bottom.

_Last updated: 2026-11-19. Steps 1 to 5 built and tested on silentpixel-site and Nearwell; silentpixel-site checks its build with the action in CI; not published._

---

## 📋 Backlog

- **Before publishing**: drop `private` and publish with `npm publish --provenance` from CI.
- Step 6 candidates (`Planning.md`), not yet decided, each with its "Done when" there:
- Dutch: naamwoordstijl hint.
- Dutch: abbreviations with no explanation (HAN 16, WCAG 3.1.4).
- Dutch: tangconstructies from the LiNT helper's parse, under `--lint` (HAN 19).
- Long paragraphs, with a configurable limit (HAN 7).
- A list in running text that could be bullets (HAN 20).
- Dutch: double negatives.
- Rare words from a frequency list; read its licence first.
- Two spellings of one term in a project (HAN 18).
- Pages: vague link text in Dutch and English (WCAG 2.4.4).
- Pages: a long page with no subheadings (HAN 9).
- Language files that match (keys, placeholders, untranslated, length); owners decide the scope.
- `--sarif` output for GitHub code scanning.
- A summary table in `$GITHUB_STEP_SUMMARY`.
- "Ze"/"haar" hint: "Haar opslaan..." and possessive "haar plek" (suggest "zijn").
- Passive hint: quote the right participle; "ongedaan kan worden".

## 🔨 In Progress

_Nothing yet._

## 📌 Standing facts

- `leesbaar` was free on npm and on GitHub on 2026-11-16. Nothing reserves it until a first publish.

## ✅ Done

- Step 3: `--lint`, a Dutch LiNT score via alletaal-lint, unreversed; Docker image (2026-11-16).
- Step 4: `--write-baseline`, `--github` annotations and `action.yml`, 41 tests (2026-11-17).
- The action run by GitHub on a sample page, `action.yml` workflow (2026-11-17).
- Step 5, first part: Flutter `.arb` and Android `strings.xml` readers, 47 tests (2026-11-17).
- Step 5, second part: iOS `.xcstrings` and gettext `.po` readers, 52 tests (2026-11-17).
- Step 5 done: Markdown and MDX, matching the built site sentence for sentence, 57 tests (2026-11-17).
- The action reachable from the organization's repositories: Actions access set by an owner (2026-11-17).
- silentpixel-site's CI runs the action on `out/` with a 674-finding baseline; `check:reading` gone (2026-11-17).
- README rewritten for strangers: why, install from a clone, real sample output, privacy (2026-11-17).
- MIT licence: `LICENSE`, `package.json`, README (2026-11-17).
- Hint for Dutch "ze"/"haar" for a thing: 38 of 38 right on the site's old text, 59 tests (2026-11-19).
- Opt-in hint for the Dutch passive: 120 of 120 right on the site, 60 tests (2026-11-19).

## 📝 Notes & Decisions

- 2026-11-16 · Types checked with `tsc` 6.0.3 over the JavaScript (`jsconfig.json`, strict but
  implicit any allowed), with `@types/node` 24.19.2, before step 2 grows the code. Dev only.
- 2026-11-16 · Step 2's rules are hints, matched by whole word; an error message passes with a
  command opening a sentence or a rule word anywhere. Starter lists written here, no dependency.
- 2026-11-16 · Step 3 paused: LiNT-II's code is EUPL, but its score needs SUBTLEX-NL (CC BY-NC-SA)
  and an RBN-based noun list, neither usable commercially. The owners choose a way on.
- 2026-11-16 · Owners chose alletaal-lint. Its 1.1.0 inverts the LiNT formula, so plain sentences
  score as hardest; unreversed, it ranks them right. Owners decide whether leesbaar unreverses it.
- 2026-11-16 · Unreversed, by the owners. LiNT scores only sentences of 3+ words, per sentence in
  JSON only (too rough for findings). 3,435 sentences in 6.5 s; the image is 1.22 GB.
- 2026-11-17 · Step 4: a baseline matched by file, key, rule and text, never by line; `--github`
  workflow commands; a composite `action.yml` installing from the lockfile. No new dependency.
- 2026-11-17 · Android `strings.xml` read with regular expressions, not an XML parser: the format
  is flat, and a parser would be a dependency for one format. `.arb` checked on fixtures only.
- 2026-11-17 · A file can hold several documents: an `.xcstrings` gives one per language. `.po`
  checked on mintty's translations; `.xcstrings` on fixtures only. Text-keys cut at 60 characters.
- 2026-11-17 · Markdown and MDX read line by line, without a parser (MDX parsing would be several
  dependencies). Component props named title, caption, name, label, description count as text.
- 2026-11-17 · MIT, by the owners, for adoption: anyone can add it to CI without a legal review. The
  LiNT helper and Docker image keep their parts' own licences (alletaal-lint EUPL-1.2).
- 2026-11-19 · "Ze"/"haar" for a thing is a new severity, a hint: shown, `::notice` under
  `--github`, never failing `--strict`, since it cannot tell a thing from a woman. On by default for
  Dutch, `"pronouns": false` turns it off. No dependency: word lists and clause rules.
- 2026-11-19 · The passive voice is an opt-in hint (`"passive": true`): first of the checks the
  research found in every Dutch writing tool, but one sentence in twenty on the site is passive.

_None yet._

## 🧹 How to update this board

Carried over from battery-passport, where the board re-bloated to 42 KB in a week because prose
rules alone did not hold. `node scripts/check-board.mjs` is the gate; it states every limit in one
place.

- **Done** = one line: title + a short clause + date. Never a paragraph.
- **Notes & Decisions** = the decision, why, and the key identifiers, in one or two sentences. The
  **full write-up goes into `PROGRESS-archive.md` first**: the check fails if a date summarized
  here has no `- **<date> · …**` entry there.
- **Status lives in one place**: the "Last updated" line.
- When a phase finishes, roll its older Done lines and decision summaries into the archive.
- When a ⬜ in `Planning.md` is built, make it ✅ in the same commit.
