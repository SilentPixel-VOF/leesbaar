# leesbaar

Readability checks for websites and apps, in Dutch and English, on your own machine or in CI.
It reads a built site or an app's string files and lists every sentence over a word limit, with
where it came from, and a reading ease score per page or file. It also reports hard words with a
plainer one, terms your glossary rules out, "u" in a "je" project (or the other way round), and
error messages that do not say what to do next. Dutch is scored with Flesch-Douma,
the Dutch adaptation, never with the English formula. It reads files and prints; it makes no
network call.

Not published yet. Built by SilentPixel; the plan is in `Planning.md` and the state in
`PROGRESS.md`.

## Use

```bash
pnpm install
node bin/leesbaar.js ../silentpixel-site/out               # every built page
node bin/leesbaar.js ../personal-crm/messages/nl.json      # an app's Dutch strings
node bin/leesbaar.js ../silentpixel-site/dictionaries/nl.ts
```

| Option | What it does |
| --- | --- |
| `--only nl` | Only documents in that language. |
| `--lang nl` | The language for files that do not say (default `en`). A page says it with `<html lang>`, a strings file with its name (`nl.json`, `messages.nl.json`). |
| `--max-words 20` | The sentence limit (default 18, the one Dutch B1 guidance uses). |
| `--config file` | Another config file (default: `leesbaar.config.json` in the current folder, if there is one). |
| `--lint` | Also a LiNT score for Dutch, from the optional Python helper (below). |
| `--json` | The results as JSON. |
| `--strict` | Exit 1 on any finding. Without it, leesbaar only warns. |
| `--write-baseline` | Write today's findings to `leesbaar.baseline.json`, so later runs show only new ones (below). |
| `--baseline file` | Another baseline file. |
| `--github` | Findings as GitHub annotations, for a workflow. |

A folder is searched for `.html`, `.md`, `.mdx`, `.json`, `.arb`, `.xcstrings`, `.po` and `.pot`
files (not a `README`, `CHANGELOG` or other repository file, unless named), and for Android's `res/values*/*.xml`
outside a `build` folder, skipping `node_modules`, `404.html`, and files and folders starting with
`.` or `_`. For an Android app, name `app/src/main/res` rather than the whole project, whose
build output holds JSON of its own. A `.ts` or `.js` dictionary is read only when named, because
a build folder is full of script bundles.

## Config

`leesbaar.config.json` writes a project's settings down once, so every run checks the same thing.
Every field is optional, and an unknown one is an error, so a typo never turns a check off.

```json
{
  "paths": { "nl": ["messages/nl.json"], "en": ["messages/en.json"] },
  "maxWords": 18,
  "fail": false,
  "address": "je",
  "words": { "nl": { "middels": "met", "echter": null } },
  "starterWords": true,
  "glossary": { "nl": { "accu": ["batterij*"] } },
  "errorMessages": true,
  "lint": false,
  "ignore": ["out/nl/privacy/**"],
  "ignoreKeys": ["legal.**"]
}
```

- `paths`: what to check when the command names nothing. Given per language, it also sets the
  language of a file that does not say. Paths are relative to the config file.
- `fail`: what `--strict` does. Options on the command line win over the config.
- `address`: `"je"` or `"u"` for all Dutch text.
- `words`: hard words and a plainer word, added to the starter list in `src/lists.js`; `null`
  drops a starter word. `starterWords: false` drops the whole list.
- `glossary`: the term to use, with the terms to avoid.
- `errorMessages`: strings whose key has a part `errors`, `error`, `fout`, `failed` or ending in
  `Error` must say what to do next: start a sentence with a command ("Kies", "Try") or state the
  rule ("hooguit 50 tekens", "up to"). `false` turns this off.
- `ignore`, `ignoreKeys`: files and keys to leave out. `*` is any run within one part, `**` across
  parts, and a pattern without a wildcard covers everything below it.

In every list a final `*` matches any ending (`verstrek*` finds "verstrekt" and "verstrekken"),
and several words match as a phrase. Words are matched whole: "doch" is not found in "dochter".

## Only new findings: the baseline

An existing site has long sentences its owners may keep for now. `leesbaar out --write-baseline`
writes them to `leesbaar.baseline.json` (next to the config, or in the current folder); commit it,
and every later run hides what it lists, so `--strict` fails only on what is new. A finding is
matched by its file, its key, its rule and its text, not its line: a sentence that moves is still
known, an edited one is checked again. Run `--write-baseline` again to drop what was fixed.

## In GitHub Actions

```yaml
- uses: actions/setup-node@v5
  with: { node-version: 24 }
- run: pnpm build
- uses: SilentPixel-VOF/leesbaar@<tag, or a full 40-character commit SHA>
  with:
    args: out --strict
```

Each finding becomes an annotation on its file and line in the pull request: a warning, or an
error when the run fails. GitHub shows the first 10 of each per step; the log has all of them. For
a strings file the line is in the diff; for a built page it is in the build, so the annotation
shows in the run's summary. The action needs Node 22 or later and installs leesbaar's one
dependency; `--lint` is not set up there. Elsewhere, `--github` alone prints the same commands.

## A LiNT score for Dutch (optional)

Flesch-Douma counts syllables; LiNT, the Dutch readability measure validated on readers, also
weighs how common the words are and how far apart the words that belong together stand. With
`--lint` (or `"lint": true`), each Dutch document also gets a LiNT score from 0 to 100 (higher is
easier) and a level from 1 (easiest) to 4; `--json` adds a score per sentence.

It runs [alletaal-lint](https://github.com/Amsterdam/alletaal-lint) (City of Amsterdam, EUPL-1.2)
in a Python helper, `python/leesbaar_lint.py`, with two things to know:

- **It approximates LiNT.** Word frequencies come from `wordfreq`, the concrete-noun part of the
  formula is left out, and spaCy's small Dutch model does the parsing, so its scores are not
  comparable to T-Scan's or LiNT-II's. Read them as a trend, like Flesch-Douma.
- **The score is unreversed.** alletaal-lint 1.1.0 returns 100 minus the LiNT formula, which made
  "Ik ga naar huis." very difficult; the helper undoes that and keeps the rest of its arithmetic.

Only running text is scored: a sentence of three words or more that ends in `.`, `!` or `?`. A
label such as "Opslaan" is no sentence, and the parser reads a lone capitalised word as a name.
When the helper cannot run, leesbaar says so and reports Flesch-Douma only.

Setting it up, with Python 3.11 to 3.13 (about 330 MB):

```bash
python3.13 -m venv .venv            # in leesbaar's folder, where it is found by itself
.venv/bin/pip install -r python/requirements.txt
.venv/bin/pip install --no-deps "git+https://github.com/Amsterdam/alletaal-lint@1d934f37a949eff2bebf10d5fd4cb9e0b3da3445"
```

Elsewhere, point `LEESBAAR_PYTHON` at the Python that has it. Or use the Docker image, which has
it all and makes no network call when it runs:

```bash
docker build -t leesbaar .
docker run --rm -v "$PWD:/work" leesbaar out --lint
```

Word frequencies by `wordfreq` (Robyn Speer, CC BY-SA 4.0 data), which include SUBTLEX-NL by
Keuleers, Brysbaert and New (2010), used with their permission as wordfreq records. The Dutch model
`nl_core_news_sm` is by Explosion, CC BY-SA 4.0.

## What it reads

- **Pages:** the text in `<main>`, block by block (paragraphs, headings, list items, captions,
  quotes, table cells), without navigation, footer, alt text, scripts, or anything `aria-hidden`
  or `hidden`.
- **Markdown and MDX:** block by block, like a page: headings, paragraphs, list items, quotes and
  table cells. Code, front matter, comments, images (with their alt text), link targets, and
  MDX's `import` and `export` statements are left out; a component's text is read, and its
  `title`, `caption`, `name`, `label` and `description` props. The language is the front
  matter's `lang`, else the name (`about.nl.md`). A file that says neither is read as `--lang`
  (default English): for `content/nl/` folders, give the config `paths` per language.
- **Strings:** every string with its key. ICU placeholders count as one word and keep their name,
  plurals are read through their `other` branch, and printf placeholders (`%1$s`) count as one
  word. JSON messages (next-intl, i18next), `.ts` and `.js` dictionaries, and:
- **Flutter `.arb`:** every message, not the `@` metadata. The language is `@@locale`, else the
  end of the name (`app_nl.arb`).
- **Android `strings.xml`:** each `<string>`, the `other` item of a `<plurals>`, each item of a
  `<string-array>` (`steps.0`), with escapes, entities and markup resolved as the app shows them.
  `translatable="false"` strings are left out. The language comes from the folder (`values-nl`);
  plain `values` takes `--lang` or the config's language, else English.
- **iOS `.xcstrings`:** one result per language from the one file. A key with no value in the
  source language is shown as its own text, as Xcode does; plurals and device variations are read
  through `other`; `shouldTranslate: false` is left out.
- **gettext `.po`:** each translated `msgstr`, keyed by its `msgid` (with `msgctxt.` before it); a
  plural reads its last form. Fuzzy and obsolete entries are left out, as gettext does. The
  language is the header's `Language:`, else `locale/nl/LC_MESSAGES/`, else the name (`nl.po`). A
  `.pot` template reads its `msgid`s.

A key that is the text itself (iOS, gettext) is shown on one line, cut at 60 characters.

## What the numbers mean

The score runs from 0 to 100, higher is easier; around 60 and up reads as plain language (B1). Its
syllable count is an estimate, so read it as a trend between versions of a text, not a grade. A
long sentence is the part to act on: split it and keep what it says. The rule checks are hints for
a person to weigh, not errors: the legal pages of a site may need "termination".

## Developing

```bash
pnpm check                          # Prettier, types and the tests
git config core.hooksPath scripts/hooks
```
