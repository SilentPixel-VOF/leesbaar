# leesbaar

Readability checks for websites and apps, in Dutch and English, on your own machine or in CI.
It reads a built site or an app's string files and lists every sentence over a word limit, with
where it came from, and a reading ease score per page or file. Dutch is scored with Flesch-Douma,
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
| `--json` | The results as JSON. |
| `--strict` | Exit 1 when a sentence is over the limit. Without it, leesbaar only warns. |

A folder is searched for `.html` and `.json` files, skipping `node_modules`, `404.html`, and files
and folders starting with `.` or `_`. A `.ts` or `.js` dictionary is read only when named, because
a build folder is full of script bundles.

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
long sentence is the part to act on: split it and keep what it says.

## Developing

```bash
pnpm check                          # Prettier and the tests
git config core.hooksPath scripts/hooks
```
