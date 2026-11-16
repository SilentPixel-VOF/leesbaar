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
| `--json` | The results as JSON. |
| `--strict` | Exit 1 on any finding. Without it, leesbaar only warns. |

A folder is searched for `.html` and `.json` files, skipping `node_modules`, `404.html`, and files
and folders starting with `.` or `_`. A `.ts` or `.js` dictionary is read only when named, because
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

## What it reads

- **Pages:** the text in `<main>`, block by block (paragraphs, headings, list items, captions,
  quotes, table cells), without navigation, footer, alt text, scripts, or anything `aria-hidden`
  or `hidden`.
- **Strings:** every string with its key. ICU placeholders count as one word and keep their name,
  plurals are read through their `other` branch, and printf placeholders (`%1$s`) count as one
  word.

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
