# leesbaar: Project Board

> Kanban-style progress board. Claude reads this at the start of each session and updates it as
> work is completed. The spec lives in `Planning.md` (source of truth for scope and rules); where
> the Notes & Decisions below amend it, the decision log wins.
>
> **This board is a summary, not the record.** Full decision write-ups and finished history live
> in [`PROGRESS-archive.md`](PROGRESS-archive.md). `node scripts/check-board.mjs` enforces the
> shape (hook and CI). See "How to update this board" at the bottom.

_Last updated: 2026-12-07. Leftovers, inflated words, title case and wider contrast built on `dev`, not released. v0.4.0 (label echo a finding, "not just X" a hint) released and in CI on silentpixel-site, Nearwell, unhook, amplify and Battery Passport. SARIF waits for publishing; not published._

---

## 📋 Backlog

- **After publishing**: `--sarif` for GitHub code scanning. Code scanning needs Advanced Security
  on a private repository (403 on leesbaar, 2026-11-20); it is free on public ones.
- **Before publishing**: drop `private` and publish with `npm publish --provenance` from CI.
  Provenance needs a public `repository` (npm docs, 2026-11-20), so the repository goes public
  first; trusted publishing (OIDC) needs no token. `leesbaar` still free on npm on 2026-11-20.

## 🔨 In Progress

_Nothing; SARIF waits for publishing._

## 📌 Standing facts

- `leesbaar` was free on npm and on GitHub on 2026-11-16. Nothing reserves it until a first publish.

## ✅ Done

- Rare words under `--lint`, from the helper's wordfreq: 67 on the site and Nearwell, 88 tests (2026-11-20).
- Tangconstructies under `--lint`: a hint over 7 words, 25 on the site, 90 tests (2026-11-20).
- v0.1.0 released (tag on `main`); in CI on the site, Nearwell, unhook and amplify (2026-11-20).
- Copy modules with several languages and glob paths: Battery Passport's 74 files, 95 tests (2026-11-20).
- A key with no words to read, or `null`, is not a missing key: Battery Passport's 8 gone, 96 tests (2026-11-20).
- A sentence opens with „ and ends after a closing quote (`?”`): Dutch quotes split, 98 tests (2026-11-21).
- A list of questions where a statement belongs: a finding, 48 in four repos, 99 tests (2026-11-24).
- A description that repeats its label (finding) and "not just X" (hint): 0 and 2 hits, 103 tests (2026-11-24).
- Leftovers (placeholder, chat-assistant, unrendered Markdown text): a finding, 0 hits in six repos, 108 tests (2026-12-07).
- Inflated words and phrases for "is" in the hard-word lists: 2 on the site, 109 tests (2026-12-07).
- Title case in a heading: a hint, names from the run left out, 0 in six repos, 114 tests (2026-12-07).
- Contrast hint widened to "It's not X, it's Y" and kin: 1 new on the site, 115 tests (2026-12-07).

## 📝 Notes & Decisions

- 2026-11-20 · SARIF waits for publishing (code scanning is 403 on a private repo). Two spellings:
  a hyphen, and a space in Dutch only; prefixes left out (different words on the site).
- 2026-11-20 · Language files that match, by the owners: a missing key and different placeholders
  are errors, the same string (3+ words) and over 1.5 times as long are hints.
- 2026-11-20 · Rare words only under `--lint`, from the helper: wordfreq's data is CC BY-SA 4.0,
  so none of it goes in the MIT package. A part of a page with its own `lang` is its own document.
- 2026-11-20 · Tangconstructies: a hint under `--lint` when a verb group is split by more than 7
  words, from the helper's parse with mistagged pairs filtered (33 to 25 on the site).
- 2026-11-20 · A key set to `null` is present, as `''` is: written down with nothing to show in
  that language on purpose (Battery Passport's English `languageNote`).
- 2026-11-20 · Copy modules: one document per language from an export keyed by language or a
  function from a language; made strings read with `{x}`; a Node resolve hook, no dependency.
- 2026-11-24 · "How X, what Y, and whether Z" is a finding, not a hint: it says nothing and reads
  as machine-written; rewritten by hand in three repos that day. The baseline keeps legal lists.
- 2026-11-24 · Label echo is a finding (it never helps), contrast framing a hint (it can be the
  point). Echo pairs by key, so strings files only; a table `caption` is not a description.
- 2026-12-07 · Leftovers (placeholder, chatbot and unrendered Markdown text) are a finding, read
  per block; Markdown marks not in `.md`/`.mdx`. From Wikipedia's "Signs of AI writing".
- 2026-12-07 · Inflated words ("seamless", "naadloos") and phrases for "is" ("serves as",
  "fungeert als") join the hard-word lists; not "crucial" or "underscore". 2 on the site.
- 2026-12-07 · Title case in a heading is a hint: every Dutch one, English only against mostly
  sentence case. A word the run capitalises mid-sentence is a name (8 of 10 on the site were).
- 2026-12-07 · Contrast hint widened ("It's not X, it's Y", "No X, no Y, just Z"); "rather than"
  and "in plaats van" dropped after 54 hits that were nearly all plain instructions.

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
