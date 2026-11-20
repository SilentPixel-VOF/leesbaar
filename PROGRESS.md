# leesbaar: Project Board

> Kanban-style progress board. Claude reads this at the start of each session and updates it as
> work is completed. The spec lives in `Planning.md` (source of truth for scope and rules); where
> the Notes & Decisions below amend it, the decision log wins.
>
> **This board is a summary, not the record.** Full decision write-ups and finished history live
> in [`PROGRESS-archive.md`](PROGRESS-archive.md). `node scripts/check-board.mjs` enforces the
> shape (hook and CI). See "How to update this board" at the bottom.

_Last updated: 2026-11-20. Nine step 6 items built (paragraphs, abbreviations, step summary, naamwoordstijl, link text, subheadings, double negatives, lists, spellings); SARIF waits for publishing. Steps 1 to 5 built and tested on silentpixel-site and Nearwell; silentpixel-site checks its build with the action in CI; not published._

---

## 📋 Backlog

- **After publishing**: `--sarif` for GitHub code scanning. Code scanning needs Advanced Security
  on a private repository (403 on leesbaar, 2026-11-20); it is free on public ones.
- **Before publishing**: drop `private` and publish with `npm publish --provenance` from CI.
- Step 6 candidates (`Planning.md`) the owners have not chosen, each with its "Done when" there:
- Dutch: tangconstructies from the LiNT helper's parse, under `--lint` (HAN 19).
- Rare words from a frequency list; read its licence first.
- Language files that match (keys, placeholders, untranslated, length); owners decide the scope.

## 🔨 In Progress

_Nothing; the owners choose the next step 6 candidate from the Backlog._

## 📌 Standing facts

- `leesbaar` was free on npm and on GitHub on 2026-11-16. Nothing reserves it until a first publish.

## ✅ Done

- Passive hint quotes the verb's participle, finds "ongedaan kan worden" (2026-11-20).
- "Haar" hint finds "Haar opslaan zou" and the possessive "haar plek" ("zijn") (2026-11-20).
- A folder named for a language gives Markdown and strings theirs (`content/nl/`) (2026-11-20).
- Long paragraphs: a hint over 100 words, sentence limit optional, 62 tests (2026-11-20).
- Abbreviations not spelled out: a hint at first use, 73 on the site, 63 tests (2026-11-20).
- Step summary: counts per rule and file on the run page under `--github`, 66 tests (2026-11-20).
- Naamwoordstijl hint: 7 on the site's pages, 22 in its terms, all right, 67 tests (2026-11-20).
- Vague link text (WCAG 2.4.4): a hint from the link's accessible name, 71 tests (2026-11-20).
- Long text without a subheading: a hint over 300 words, 5 of 48 site pages, 74 tests (2026-11-20).
- Dutch double negatives: a hint, 5 on the site's pages and terms, all right, 75 tests (2026-11-20).
- A list in running text: a hint from five items, 60 on the site's build, 76 tests (2026-11-20).
- One word spelled two ways in a run: a hint, 6 on the site, 1 in Nearwell, 80 tests (2026-11-20).

## 📝 Notes & Decisions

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
- 2026-11-20 · Owners chose four step 6 candidates: long paragraphs, abbreviations, a step
  summary, naamwoordstijl. Long paragraphs is a hint over 100 words (5 sentences flagged 51).
- 2026-11-20 · Owners chose vague link text next; a hint, as WCAG 2.4.4 lets a link's sentence
  carry its purpose.
- 2026-11-20 · Then subheadings, double negatives, lists as bullets and SARIF. Subheadings: the
  longest run between headings over 300 words, a hint (5 of 48 site pages).
- 2026-11-20 · Double negatives: a hint on by default for Dutch; "niet zonder meer" is an idiom
  and left out.
- 2026-11-20 · A list in running text is a hint from five items, not four as the spec had it:
  four flagged 208 sentences, mostly short lists that read fine.
- 2026-11-20 · SARIF waits for publishing (code scanning is 403 on a private repo). Two spellings:
  a hyphen, and a space in Dutch only; prefixes left out (different words on the site).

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
