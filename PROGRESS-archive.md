# leesbaar: board archive

The record behind `PROGRESS.md`: full decision write-ups and finished history. It only grows. The
board carries a one-line summary of each; `node scripts/check-board.mjs` fails if a decision dated
on the board has no write-up here.

## 📝 Decisions

- **2026-11-16 · Types checked without a build.** Baseline item 1, done before step 2 adds code.
  `typescript` 6.0.3 (Microsoft; the version `../clipfit` pins; 7.0.2 is the
  newer Go port, left until a sibling has tried it on checked JavaScript) and `@types/node`
  24.19.2 (Node 24 is what CI runs), both dev dependencies, exact versions. `jsconfig.json` checks
  `bin`, `src` and `test` with `strict` but `noImplicitAny` off: requiring a JSDoc type on every
  parameter would double the code for little gain, while null checks and call checks catch real
  faults. The template's `scripts/` are left out, so they stay identical to the siblings' copies.
  It found four spots (an options object typed too narrowly, `unknown` errors, a nullable score
  compared in a test), all fixed. A wrong cast added to `src/text.js` turned it red.

- **2026-11-16 · Why this exists, and why as a tool rather than a product.** An online scan of
  silentpixel.net/nl (ismijnsitetoegankelijk.nl) failed the site on reading level: Flesch 40, nine
  sentences over 18 words. The scan only reaches public pages and scores Dutch with English
  formulas, which call ordinary compound words hard. `scripts/check-reading-level.mjs` in
  `../silentpixel-site` was written the same day to do it on a local build; this repository is
  that script made general, at the owners' request.

  What exists, researched the same day:
  - Dutch, for writers: Klinkende Taal (Word, Outlook, web; ZZP from about €240 a year;
    klinkendetaal.nl/prijzen/webversie), Textmetrics (plugins, a dashboard, priced per customer, no
    public API found), Texamen (about €995 a year), Tolkie and the Pastoor B1-tool (Office
    add-ins), and free paste-in checkers (De Schrijftrainers, accessibility.nl).
  - Dutch, research: T-Scan (Utrecht, AGPL) behind LiNT, the validated Dutch readability measure
    (Pander Maat, Kleijn and Frissen, Tijdschrift voor Taalbeheersing 2023); LiNT-II (2025,
    EUPL-1.2, Python on spaCy, `pip install lint_ii`, needs `nl_core_news_lg`, plain text in, a
    score of 0 to 100 and a level of 1 to 4 per sentence and document; its README warns the
    detailed analysis is slow); alletaal-lint (City of Amsterdam, EUPL-1.2, an approximation with
    a CLI, a Python API and a REST API).
  - English: Hemingway, Readable.com (URL scans, an API), Slick Write, LanguageTool; Vale for CI,
    whose `metric` check has Flesch, Flesch-Kincaid, Gunning Fog, SMOG and LIX, all English.

  The gap: nothing runs a Dutch-aware readability check where a developer's text lives (a build
  folder, an app's string files) and points at the key to edit. As a paid product it would meet
  entrenched sellers to government and AI rewriting, and WCAG puts reading level at AAA (3.1.5),
  so few businesses must buy it. As an open tool it fills that gap, and serves SilentPixel's own
  sites and apps (Nearwell, Marnu, TailMeds, the Battery Passport portal).

  Choices in step 1: `parse5` 8.1.0 (MIT; the HTML standard's parser that jsdom uses; maintainers
  fb55, inikulin and others; 8.1.1 was nine days old and skipped) in place of the Playwright browser
  the site's script used, so nobody installs a browser to read HTML. Its source locations give each
  block's line. Plain ES modules with no build, because Node does not strip TypeScript inside
  `node_modules`. Prettier 3.9.10, the newest more than two weeks old. Dictionary modules are
  imported, not parsed, so a `.ts` dictionary is read by Node's own type stripping.

  Checked on 2026-11-16: on `../silentpixel-site/out`, the same 638 English and 0 Dutch long
  sentences as that site's script, two pages one point apart (the script counts aria-hidden
  separator dots in a byline, which a screen reader skips; leesbaar's reading is the right one);
  on Nearwell's `messages/nl.json` and `en.json` and the site's `dictionaries/*.ts`, findings with
  key and line. Writing the tests found three faults, all fixed: a string of only `%s` counted as
  text, plurals were not flattened (a pattern cannot match nested braces), and a nested plural's
  `other` was taken for the outer one. Breaking the aria-hidden rule and the `--strict` exit each
  turned a test red.
