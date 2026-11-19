# leesbaar: spec and tech stack

The product spec and the **source of truth** for scope and rules. Where a decision in `PROGRESS.md`
amends this document, the decision log wins, and this file is corrected to match.

## Coverage markers

Every MVP feature below carries one of three markers. The markers say what exists; they do not
change what this document asks for.

* ⬜ Not built. Each one is on the board in `PROGRESS.md`.
* ✅ Built, and checked in this repository.
* ➖ Out of scope by a recorded decision (the MVP's non-goals, and anything later decided against).

## Summary

A command line tool, and later a GitHub Action, that reads a built website or an app's string
files and reports text that is hard to read: every sentence over a word limit, a reading ease
score per document, and (later) rule checks for short interface text. Dutch is scored with Dutch
measures, never with English formulas. Each finding names where the text came from: a page and a
line, or a file, a line and a string key.

## Problem and users

Teams that ship websites and apps in Dutch and English (small studios like SilentPixel, and their
clients) have no readability check that runs where their text lives. The tools that exist are for
writers (Word and Outlook plugins: Klinkende Taal, Textmetrics, Texamen, Tolkie), for public pages
(online scans that test a live URL), or English only (Vale's readability metrics, Hemingway,
Readable). The validated Dutch measure, LiNT, exists as research software (T-Scan) and as Python
libraries (LiNT-II, Amsterdam's alletaal-lint), with no build or CI front end. Researched
2026-11-16; the sources are in `PROGRESS-archive.md`.

It started as `scripts/check-reading-level.mjs` in `../silentpixel-site` (2026-11-16), after an
online scan of silentpixel.net/nl flagged nine long sentences.

## MVP scope

Every feature says how it will be judged: what someone can do or see when it works, and the failure
cases that matter. That line is what gets checked before the marker turns ✅.

### Step 1: reading and scoring

* ✅ Built HTML pages: the text in `<main>` (or `<body>`), block by block, without navigation,
  footer, alt text, scripts or anything aria-hidden or hidden; a caption of title over line read
  as two blocks. **Done when:** on `../silentpixel-site/out` it finds the same long sentences as
  that site's `pnpm check:reading`, and the tests in `test/html.test.js` pass.
* ✅ JSON messages files (next-intl, i18next): every string with its key path and line; ICU
  placeholders as one word, plurals and selects through their `other` branch; printf placeholders
  as one word; a string of only placeholders skipped. **Done when:** on
  `../personal-crm/messages/nl.json` each finding names its key and line.
* ✅ Dictionary modules (`.ts`, `.js`) named directly, imported with Node's own type stripping.
  **Done when:** on `../silentpixel-site/dictionaries/nl.ts` each finding names its key and line.
* ✅ Sentence length against a limit (18 by default, `--max-words`). **Done when:** a sentence over
  it is listed with its word count and place, and one at the limit is not.
* ✅ Reading ease per document: Flesch-Douma for Dutch, Flesch otherwise. **Done when:** the
  formulas' values are reproduced in `test/text.test.js`.
* ✅ Output for people and for scripts (`--json`), warn by default, `--strict` exits 1, a bad option
  exits 2. **Done when:** `test/cli.test.js` passes.

### Step 2: rule checks for short text

* ✅ Hard words with plainer ones, a starter list per language plus the project's own. **Done
  when:** a starter word is reported with its plainer word, a project's word is added and a
  dropped one is not reported, and a word inside another ("doch" in "dochter") is not found.
* ✅ A glossary: one term for one thing ("accu", never "batterij"). **Done when:** an avoided term,
  including its forms through a final `*`, names the term to use.
* ✅ Form of address: "je" or "u" for a whole project. **Done when:** the other form is reported in
  Dutch text, and nothing is checked without the setting or in English.
* ✅ Error messages say what to do next. **Done when:** on `../personal-crm/messages/*.json` the
  strings under an error key that give no command and no rule are listed, the same keys in both
  languages, and the ones that do ("Kies een andere.", "Up to five links.") are not.
* ✅ "Ze" or "haar" for a thing in Dutch (English "it" translated word for word), as a hint that
  never fails a run (decision of 2026-11-19). **Done when:** the sentences silentpixel-site fixed
  on 2026-11-19 are flagged and plural or object "ze" ("als je ze kent") is not
  (`test/rules.test.js`), and on that site's fixed build the hints are few and named in the README.
* ✅ The passive voice in Dutch ("wordt verwijderd"), an opt-in hint (decision of 2026-11-19).
  **Done when:** passives from silentpixel-site and Nearwell are flagged, and "worden" as
  "become", a perfect tense and "duurder dan gedacht" are not (`test/rules.test.js`), with the
  precision on that site in the README.
* ✅ `leesbaar.config.json`: paths per language, limits, the lists above, ignores, warn or fail.
  **Done when:** `test/cli.test.js` runs from a config alone, `fail` exits 1, and an unknown or
  malformed field exits 2 naming it.

### Step 3: a LiNT score for Dutch

* ✅ An optional Python helper scoring Dutch per sentence and per document, with Flesch-Douma as
  the fallback; a Docker image for CI. Through alletaal-lint with its score unreversed, not
  LiNT-II, whose word data is non-commercial (decisions of 2026-11-16). **Done when:** plain
  Dutch scores as easy and ambtelijk Dutch as hard (`test/lint.test.js`), a missing helper is a
  warning and not a failure, the image gives the same scores as the local helper with no network,
  and the speed on a whole site is measured.

### Step 4: CI

* ✅ A GitHub Action with annotations on the pull request's lines: `--github` prints workflow
  commands, `action.yml` runs it. **Done when:** each finding is an annotation with its file,
  line and title, a warning or under `--strict` an error (`test/baseline.test.js`), and the
  action installs and runs on a runner (`.github/workflows/action.yml`, a warning and an error
  annotation on a sample page).
* ✅ A baseline file, so an existing project fails only on new findings. **Done when:** after
  `--write-baseline` a run hides those findings, a moved sentence stays known, an edited or
  copied one is new, and a fixed one is counted (`test/baseline.test.js`).

### Step 5: more formats

* ✅ Flutter `.arb`: every message but the `@` metadata, the language from `@@locale` or the name.
  **Done when:** `test/apps.test.js` passes. No real `.arb` exists in our projects, so it is
  checked on files written to Flutter's gen_l10n format.
* ✅ Android `res/values*/strings.xml`: strings, the `other` plural, array items, Android's escapes,
  entities, markup and CDATA, the language from the folder; a folder is walked for its own
  `res/values*` files, not build output. **Done when:** `test/apps.test.js` passes and on
  `../unhook/app/src/main/res` every string with words is read, with its name and line.
* ✅ iOS `.xcstrings`: one result per language from the one file; a key without a source-language
  value is its own text; plurals and device variations through `other`. **Done when:**
  `test/apps.test.js` passes. Checked on a catalog written to Apple's format: none of our
  projects has one.
* ✅ gettext `.po` and `.pot`: translated msgstr keyed by msgid, fuzzy and obsolete entries left
  out, the language from the header, the `LC_MESSAGES` folder or the name. **Done when:**
  `test/apps.test.js` passes and on mintty's translations (shipped with Git for Windows) every
  translated entry is read.
* ✅ Markdown and MDX, read block by block like a page: code, front matter, comments, images,
  imports and exports left out; a component's text and its text props (`title`, `caption`)
  read. **Done when:** `test/markdown.test.js` passes and on `../silentpixel-site/content`
  every long sentence is also found on the built page (`out/`).

### Non-goals

* ➖ Rewriting text. It reports; a person decides. Tools that rewrite (Tolkie, AI assistants) exist.
* ➖ Any network call or telemetry. It runs where the files are.
* ➖ A grade that claims a text is understood. Scores predict difficulty; the output says so.

## Tech stack and architecture

Node 22 or later, plain ES modules with no build step, so the package runs as published.
TypeScript is avoided in the package itself because Node does not strip types inside
`node_modules`; a project's own `.ts` dictionaries are read with Node's type stripping, which works
outside it.

- `src/text.js`: sentences, words, syllables, the two formulas.
- `src/html.js`: built pages, with `parse5` (the HTML standard's parser, MIT, one dependency) and
  its source locations for line numbers.
- `src/strings.js`: JSON messages and dictionary modules, keys and lines. `src/apps.js`: apps'
  own formats (`.arb`, Android `strings.xml`, iOS `.xcstrings`, gettext `.po`).
- `src/markdown.js`: Markdown and MDX, as blocks with lines.
- `src/rules.js` with `src/lists.js`: the rule checks and their starter lists. `src/config.js`:
  `leesbaar.config.json`.
- `src/baseline.js`: the baseline file, matched by file, key, rule and text.
- `src/index.js`: files in, one result per document out. `bin/leesbaar.js`: the command line.

The Dutch engine of step 3 is Python (spaCy, alletaal-lint), in `python/leesbaar_lint.py`. It
joins as a separate process speaking JSON (`src/lint.js`), so the core stays one runtime for
everyone who does not need it; `Dockerfile` builds an image with both.
