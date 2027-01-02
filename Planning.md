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
  as two blocks; a list item's text beside its sublist and text straight in a `<div>` read too
  (2027-01-02). **Done when:** on `../silentpixel-site/out` it finds the same long sentences as
  that site's `pnpm check:reading` (removed there 2026-11-17, when leesbaar replaced it), and the
  tests in `test/html.test.js` pass.
* ✅ JSON messages files (next-intl, i18next): every string with its key path and line; ICU
  placeholders as one word, plurals and selects through their `other` branch; printf placeholders
  as one word; a string of only placeholders skipped. **Done when:** on
  `../personal-crm/messages/nl.json` each finding names its key and line.
* ✅ Dictionary modules (`.ts`, `.js`) named directly, imported with Node's own type stripping.
  **Done when:** on `../silentpixel-site/dictionaries/nl.ts` each finding names its key and line.
* ✅ Sentence length against a limit (18 by default, `--max-words`). **Done when:** a sentence over
  it is listed with its word count and place, and one at the limit is not.
* ✅ Reading ease per document: Flesch-Douma for Dutch, Flesch-Amstad for German, Flesch
  otherwise. **Done when:** the formulas' values are reproduced in `test/text.test.js`.
* ✅ Output for people and for scripts (`--json`), warn by default, `--strict` exits 1, a bad option
  exits 2. **Done when:** `test/cli.test.js` passes.

### Step 2: rule checks for short text

* ✅ Hard words with plainer ones, a starter list per language plus the project's own. **Done
  when:** a starter word is reported with its plainer word, a project's word is added and a
  dropped one is not reported, and a word inside another ("doch" in "dochter") is not found.
  Inflated words and phrases for "is" added 2026-12-07 (decision log): "seamless" and "serve as"
  on the site are flagged, "crucial" and "underscore" are not.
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
* ✅ Copy modules with several languages, as `../battery-passport`'s: an export keyed by language
  or a function from a language to its copy is one document per language; strings made by
  functions read with `{x}`; relative TypeScript imports without an extension resolve; paths may
  be globs. Built 2026-11-20 after v0.1.0. **Done when:** `test/modules.test.js` passes and all 74
  of Battery Passport's copy files are read (72 in English and Dutch, 2 English-only).

### Step 6: candidates (researched 2026-11-19; four chosen by the owners on 2026-11-20)

From a search of Dutch writing tools (Klinkende Taal, Textmetrics, De Schrijfassistent, Texamen,
De Schrijftrainers' B1-checker), HAN and Utrecht University's "Checklist begrijpelijke teksten"
(January 2024, its item numbers below), WCAG, and translation linters (i18n-check, x18n). Sources
in `PROGRESS-archive.md`. A new Dutch rule starts as a hint; one that fires often is opt-in.

Rules for Dutch text:

* ✅ Naamwoordstijl: a verb made into a noun ("het terugsturen van", "de uitvoering van"), the
  second most common check in the Dutch tools. Built (2026-11-20) as a hint on by default, for
  "het" + a word in -en and a determiner + a word in -ing, each before "van", with nouns for things
  on a list. On silentpixel-site, 7 hints on the pages and 22 in the terms, all naamwoordstijl;
  none on Nearwell's strings. Precision in the README.
* ✅ Abbreviations with no explanation (HAN 16, WCAG 3.1.4): a word in capitals not on an allow
  list (`API`, `EU`) and not spelled out at its first use. Built (2026-11-20) as a hint, once per
  document; `"abbreviations"` extends the list or turns it off. On the site's build, 73 hints, all
  real abbreviations; on Nearwell's strings, 6 (file formats and CRM).
* ✅ Tangconstructies (HAN 19): words that belong together far apart, from the dependency parse
  the LiNT helper already makes. Only with `--lint`. **Done when:** a split verb group over a set
  distance is flagged in `test/lint.test.js`, and a short sentence is not. Built (2026-11-20) as a
  hint over 7 words between a verb and its infinitive, participle or particle (`"splitVerbs"`),
  with pairs the small model mistags left out: 25 on the site, about 22 right. Decision log
  2026-11-20.
* ✅ Long paragraphs (HAN 7; Waalwijk's style guide: five sentences at most): a block over a limit
  in sentences or words. Built (2026-11-20) as a hint over 100 words, with a sentence limit a
  project can set (`"paragraph"`); only an HTML `<p>` or Markdown running text counts. Five
  sentences flagged 51 of the site's paragraphs, 100 words 11.
* ✅ A list in running text (HAN 20): a sentence of five or more items joined by commas and "en"
  that could be bullets (four flagged 208 sentences, mostly fine; decision log 2026-11-20).
  **Done when:** cases from our pages are flagged and a sentence with commas around a clause is
  not.
* ✅ A list of questions where a statement belongs ("How X, what Y, and whether Z."), a
  finding, not a hint (decision log 2026-11-24). **Done when:** the captions rewritten in Marnu,
  Battery Passport and the site on 2026-11-24 are flagged, and a real question, "hoe meer, hoe
  beter" and ", which" are not.
* ✅ A description that repeats its label, a finding in strings files, and contrast framing ("not
  just X"), a hint (decision log 2026-11-24). **Done when:** the Cider pair ("Select audio output
  device" / "Select the audio output device for playback.") is flagged and a description with a
  fact of its own is not; "is simply" and "niet alleen" without "maar" are no contrast.
  Widened 2026-12-07 (decision log): "It's not X, it's Y", "not a X but a Y", "No X, no Y, just
  Z" and their Dutch forms are flagged; "rather than", "in plaats van" and "geen X maar Y" are not.
* ✅ Leftovers: placeholder text, a chat assistant's own words and Markdown shown as typed, a
  finding (decision log 2026-12-07, from Wikipedia's "Signs of AI writing"). **Done when:**
  "TODO", "[Describe ...]", "I hope this helps" and `## ` at the start of a string are flagged;
  "To do", "Sure!", "als AI je helpt" and `**bold**` in a Markdown source are not.
* ✅ Title case in a heading, a hint: every Dutch one, an English one where most headings are in
  sentence case (decision log 2026-12-07). **Done when:** "Over Ons Team" and "How To Save Your
  Work" among sentence-case headings are flagged; "E-Bike Battery Passport", a name the site's
  text uses mid-sentence, and an English project mostly in title case are not.
* ✅ Typography slips, a hint: two full stops, a space before the punctuation, two spaces, and a
  straight quote or a "13.00" time where most of the run does it the other way (decision log
  2027-01-02, from `../roadtrip`'s own test). **Done when:** "6 Std.." and "the battery's" among
  curly quotes are flagged; "2.50 m", "../src", "digits and . _" and a project that uses straight
  quotes throughout are not.
* ✅ Double negatives ("niet onmogelijk", "geen ongewone"), in Klinkende Taal's extra package.
  **Done when:** they are flagged, and "niet" with a plain word is not.
* ✅ Rare words from a word-frequency list, beside the hand-made hard words. alletaal-lint already
  uses wordfreq. **Done when:** the list's licence is read and recorded, and the hints on the site
  are few enough to keep on. Built (2026-11-20) under `--lint` only: wordfreq's data is CC BY-SA
  4.0, so the helper answers and leesbaar bundles none of it. Below Zipf 2.0, with Dutch compounds
  and word forms counted as known: 67 hints on the site and Nearwell when built, 65 in 23
  documents when recounted at v0.1.0. Decision log 2026-11-20.
* ✅ One word for one idea (HAN 18) beyond the glossary: two spellings of the same term in one
  project ("e-mailadres" and "emailadres"). **Done when:** variants that differ by a hyphen,
  a space or a prefix are reported together, with the files they are in. Built (2026-11-20) for
  a hyphen, and a space in Dutch only; prefixes left out, as on the site they were different words
  ("e-bike" and "bike"). Decision log 2026-11-20.

Rules for pages:

* ✅ Vague link text (WCAG 2.4.4, level A): "klik hier", "lees meer", "meer info", "here", "read
  more" as a link's whole text. axe-core flags English phrases only. Built (2026-11-20) as a hint,
  since 2.4.4 lets the sentence around a link carry its purpose: the HTML and Markdown readers keep
  links with their accessible name, and a Dutch and English list is matched whole. None on
  silentpixel-site or Nearwell; the cases are in `test/links.test.js`.
* ✅ A long page with no subheadings (HAN 9). Built (2026-11-20) as a hint for the longest run
  of a page's text between headings, over 300 words by default, reported once per page; a page
  with no subheading is one run. On silentpixel-site, 5 of 48 pages.

Translation files:

* ✅ Language files that match: keys missing in one language, placeholders that differ, a Dutch
  string equal to the English one (not translated), a Dutch string much longer than the English
  (may not fit). leesbaar already reads both files with their keys, in six formats. **Done when:**
  the owners decide it belongs in a readability tool, and on Nearwell's `messages/` each kind is
  shown or none is found. Built (2026-11-20), chosen by the owners: keys and placeholders are
  errors, the same string (3+ words) and over 1.5 times as long are hints. Nearwell: 5 long
  strings, none of the rest; each kind shown on a copy with one of each broken. Since 2027-01-02
  placeholders inside a plural or select are compared too, by name.

Output:

* ✅ SARIF, so findings show in GitHub code scanning. **Done when:** `--sarif` output passes the
  SARIF 2.1.0 schema and uploads in a workflow. Built in v0.7.0 (2026-12-28) and wired to
  `github/codeql-action/upload-sarif@v3` in `.github/workflows/ci.yml` once public (2026-12-29).
* ✅ A summary table on the run page (`$GITHUB_STEP_SUMMARY`) next to the annotations. Built
  (2026-11-20): under `--github` leesbaar appends the counts per rule and per file there, so the
  action does too.

The hints already built:

* ✅ "Ze" or "haar" for a thing: it missed "Haar opslaan zou..." (sentence start before an
  infinitive) and the possessive "verdient haar plek", where Dutch says "zijn". Built
  (2026-11-20): both flagged, "zijn" suggested for the possessive; on the site's old text those two
  hints are the only change, and nothing new on its current build, Nearwell's strings or the legal
  pages.
* ✅ The passive: it quoted an adjective participle ("wordt een gepubliceerd paspoort ... bewerkt")
  instead of the verb's, and missed "ongedaan kan worden". Built: a participle right after a
  determiner is skipped, the scan stops at the next "worden", and "ongedaan" counts; both cases are
  in a test (2026-11-20). "The last one in the clause", the first idea, lost seven real passives
  on the site ("wordt het werk dat ... ondergewaardeerd").

Not proposed: a B1 or B2 verdict (no validated mapping from these scores to language levels),
English style rules (Vale's write-good does them), and contrast, alt text or other markup checks
(axe-core's job, better run beside leesbaar in a site's CI).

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
