# leesbaar

Finds text that is hard to read in a website or an app, in Dutch and English, before it ships.

Point it at a built site or at an app's string files. It lists every sentence that runs too long,
words with a plainer alternative, "u" in a project that says "je" (or the other way round), and
error messages that do not tell the reader what to do next, each with its file, line and key. It
runs on your own machine or in CI, and it makes no network call.

```text
$ leesbaar messages/nl.json
messages/nl.json (nl): Flesch-Douma 68, 1 long sentence(s), 3 other finding(s)
  messages/nl.json:3 (home.intro): 29 words: Wij zijn een klein bureau dat websites en apps bouwt voor organisaties die hun klanten op een duidelijke en toegankelijke manier willen bereiken, ongeacht het apparaat dat zij gebruiken.
  messages/nl.json:4 (home.contact): "middels" has a plainer word: met, via: Neem middels het formulier contact met ons op.
  messages/nl.json:5 (home.welcome): "u" where the project says "je": Fijn dat u er bent.
  messages/nl.json:8 (errors.email): error message does not say what to do next: Ongeldig e-mailadres.

leesbaar: 1 document(s), 1 sentence(s) over 18 words, 3 other finding(s).
```

Dutch is scored with Flesch-Douma, the Dutch adaptation of Flesch, never with the English
formula. English gets Flesch reading ease. German gets the core checks (long sentences, long
paragraphs, matching language files) and Flesch-Amstad, the German adaptation; the word and style
checks are Dutch and English only.

## Why

Writing tools for plain Dutch and English exist, but they check a document someone pastes in.
leesbaar checks what you actually ship: the pages your site builds and the strings your app
shows, on every change, the way a linter checks code. It reports; a person decides what to
rewrite.

## Install

You need Node 22 or later. leesbaar is not on npm yet, so for now run it from a clone:

```bash
git clone https://github.com/SilentPixel-VOF/leesbaar.git
cd leesbaar
pnpm install
node bin/leesbaar.js path/to/your/site/out
```

## Quick start

```bash
leesbaar out                        # every page of a built site
leesbaar messages/nl.json           # an app's Dutch strings
leesbaar app/src/main/res           # an Android app's strings
leesbaar out --only nl --max-words 20
```

Run from a clone, `leesbaar` above is `node path/to/leesbaar/bin/leesbaar.js`.

By default leesbaar only reports and exits 0, so you can try it on an existing project without
breaking anything. Add `--strict` (or `"fail": true` in the config) to exit 1 on any finding, and
a [baseline](#only-new-findings-the-baseline) to fail only on what is new.

## What it checks

- **Long sentences.** Over 18 words by default, the limit Dutch B1 guidance uses. This is the
  part most worth acting on: split the sentence and keep what it says.
- **Long paragraphs**, a hint: over 100 words by default, and over a number of sentences if you
  set one (`"paragraph"` in the config). Only paragraphs count: a list item, a heading, a table
  cell or an app string never does. On SilentPixel's site it flagged 11 of about 1,300 paragraphs;
  a five-sentence limit would have flagged 51, mostly Dutch written in short sentences.
- **Long text without a subheading** on a page, a hint (HAN's checklist item 9): the longest run
  between two headings, over 300 words by default (`"subheadings"`), reported once per page where
  the run starts. On SilentPixel's site: 5 of 48 pages, the longest the terms at 529 words.
- **A reading ease score** per page or file: Flesch-Douma for Dutch, Flesch-Amstad for German,
  Flesch for English.
- **Hard words** with a plainer one ("middels": "met", "via"), from a starter list you can extend
  or turn off. It holds the inflated words and the phrases for "is" that model text reaches for
  ("pivotal", "seamless", "serves as"; "naadloos", "fungeert als"), but not "crucial" or
  "essential", which are often the right word. On SilentPixel's site they found 2.
- **Abbreviations not spelled out** at their first use on a page or in a file, a hint (HAN's
  checklist item 16, WCAG 3.1.4): "API" with no "(...)" after it and no "(API)" after its full
  name. Abbreviations most readers know (EU, PDF, KVK and a few more, in `src/lists.js`) pass,
  and a project adds its own with `"abbreviations"`. On SilentPixel's site: 73 hints over 50
  pages, all real ones (API, UX, CRM, MVP, CSV), which one config line clears.
- **Your glossary**: the term to use and the terms to avoid ("accu", not "batterij").
- **Je or u**: the form of address the project chose, for all Dutch text.
- **Error messages** that state a problem without saying what to do ("Ongeldig e-mailadres.").
- **"Ze" or "haar" for a thing**, a hint for Dutch text translated from English
  ([below](#ze-or-haar-for-a-thing)).
- **Vague link text** on pages, a hint (WCAG 2.4.4): a link whose whole text is "Lees meer",
  "klik hier", "Read more" or the like, in Dutch or English. Someone moving from link to link
  with a screen reader hears only that. The text is the link's accessible name, so an
  `aria-label` or screen-reader-only text that names the page passes. `"linkText": false` turns
  it off.
- **Naamwoordstijl** in Dutch, a hint: a verb made into a noun and tied on with "van" ("het
  bijwerken van bibliotheken", "de uitvoering van de overeenkomst"), where the verb reads easier.
  Nouns for things ("de woning van", "de privacyverklaring van") are on a list and left alone.
  On SilentPixel's Dutch pages: 7 hints, and 22 in its legal terms, all naamwoordstijl; a few read
  fine as they are ("het sluiten van de overeenkomst"), which is why it is a hint. `"nominal":
  false` turns it off.
- **Double negatives** in Dutch, a hint: "niet onmogelijk", "geen ongewone vraag", "niet zonder
  grondslag", where saying it positively is shorter. Words in on- that negate nothing ("niet
  onmiddellijk", "niet ongedaan", "onderzoek") and the idiom "niet zonder meer" are left alone.
  On SilentPixel's Dutch pages and legal terms: 5 hints, all double negatives.
  `"doubleNegatives": false` turns it off.
- **A list in running text**, a hint: five or more items joined by commas and a last "en" or "of"
  ("and", "or"), which may read easier as bullets. Commas around a clause ("die", "omdat",
  "which") do not make a list. Four items, as the HAN guide has it, flagged 208 sentences on
  SilentPixel's site and terms, mostly short lists that read fine; five flags the long ones.
  `"lists": false` turns it off.
- **A list of questions where a statement belongs**, a finding: "How invoices are numbered and
  what they say.", "What you charged, what you can reclaim, what you owe.", "Privacy lessons: who
  sees what, and where data lives." The sentence, or a part of it before or after a colon, opens
  with a question word (how, what, which, where, when, whether, who, why; hoe, wat, welke, waar,
  wanneer, wie, waarom) and a second one opens a clause after a comma or "and"/"en". It names
  what a page covers instead of saying something, and readers now take it as text a language
  model wrote. A real question ("...?") passes, and so do "hoe meer, hoe beter", ", which" (a
  relative clause) and a first clause that is not an item ("When you join, it receives..."). A list of what a privacy statement holds can be one on purpose: the
  baseline keeps it. On SilentPixel's repositories it found 11 in Marnu, 4 in Nearwell, 16 in
  Battery Passport (its legal pages and placeholders) and 17 on the studio site. `"questionLists": false` turns
  it off.
- **A description that repeats its label**, a finding, in strings files: "Select audio output
  device" over "Select the audio output device for playback." A label and its description are
  siblings (`title` or `label` beside `description`, `summary`, `hint`, `help` or
  `subtitle`), a key and the same key with a description suffix (`terms`, `termsHint`), or an
  Android pair (`gapless_title`, `gapless_summary`). It repeats the label when it holds every
  content word of the label and adds at most two of its own, fewer than the label has. A
  description that adds a fact ("Saved on this device only") passes, and so does a table
  `caption`. On SilentPixel's repositories: none. `"labelEcho": false` turns it off.
- **Contrast framing**, a hint: "not just X", "more than just", "not only X but Y"; in Dutch
  "niet alleen X, maar Y" and "meer dan alleen". A contrast against something nobody claimed is a
  habit of text a language model wrote, but "Write down why, not just what" can be the point, so
  it is a hint. "Niet alleen" with no "maar" ("je staat er niet alleen voor") passes. On
  SilentPixel's site: 2, both headings that mean it. Also "It's not X, it's Y", "not a X but a
  Y" and "No X, no Y, just Z"; in Dutch "Het is geen X, het is Y" and "Geen X, geen Y, alleen Z".
  "Rather than" and "in plaats van" are not looked for: in SilentPixel's copy they were nearly
  always a plain instruction ("scan a code rather than type a serial number"), and neither is
  Dutch "geen X maar Y". `"contrast": false` turns it off.
- **Leftovers**, a finding: text that should never have shipped. Placeholder text ("TODO",
  "FIXME", "[Describe the feature]", "Lorem ipsum", "2025-XX-XX", "INSERT_SOURCE_URL"), a chat
  assistant talking to its user ("I hope this helps", "Certainly! Here is", "As an AI language
  model"; in Dutch "Ik hoop dat dit helpt", "als taalmodel"), and Markdown shown as typed
  (`**bold**`, `## ` at the start of a string, `[text](https://...)`). Each block is read whole,
  in strings files and pages; Markdown marks are not looked for in `.md` and `.mdx` sources, where
  they are the syntax. "To do" and "Sure!" pass. On SilentPixel's repositories: none.
  `"leftovers": false` turns it off.
- **Title case in a heading**, a hint: "How To Save Your Work", "Over Ons Team". A heading is a
  page's or Markdown file's h1 to h6, or a string whose key ends in `title`, `heading`, `header`
  or `headline`. Small words, abbreviations and numbers do not count, and neither do names: a word
  the run capitalises in the middle of a sentence ("we built the E-Bike Battery Passport"). Every
  Dutch heading in title case is a hint, since Dutch capitalises only the first word; an English
  one only where the run's other English headings are mostly in sentence case, so a title-case
  house style is left alone. On SilentPixel's repositories: none. `"titleCase": false` turns it
  off.
- **Typography slips**, a hint: two full stops ("6 Std.."), and in a strings file a
  space before the punctuation or two spaces in a row. Also a straight quote ("the battery's") where most of the
  run's texts in that language have curly ones, and a time with a full stop ("13.00 uur") where
  most have a colon; a project that writes them so throughout is left alone. Quotes in `.md` and
  `.mdx` are not judged, since a renderer often makes them curly. Dutch, English and German. On
  SilentPixel's repositories: 11, all straight quotes. `"typography": false` turns it off.
- **One word spelled two ways** in a run, a hint: "e-mail" on one page and "email" on another,
  "back-up" and "backup", and in Dutch "native-app" and "native app". It names each spelling,
  how often it is used and in which files, at the first place of the least used one. Words apart
  beside one written together ("met een", "meteen") and prefixes ("e-bike", "bike") are left
  alone, and in English so are words apart beside a hyphenated one ("sign in", "sign-in").
  `"spellings": false` turns it off.
- **Language files that match**: strings files that differ only by their language
  (`messages/en.json` and `messages/nl.json`, `locales/nl/`, `res/values-nl/`, one `.xcstrings`)
  are compared with English, or with the first language when there is none. A key in one and not
  the other, and placeholders that differ (`{name}` in one, not the other), are errors: the app
  would show a key or a broken string. Inside a plural or select they are compared by name, so
  "{count} over" matches a plural on `count`, and an argument that only chooses a branch (a gender)
  may be left out. A key whose value has no words (`""`, `"{count}"`) or is
  `null` is still there. A string the same in both (three words or more, so
  "Feedback" passes) and a translation over 1.5 times as long are hints. On Nearwell: none of
  the errors, 5 long Dutch strings. `"languageFiles": false` turns it off.
- **Optionally, the passive voice** in Dutch, a hint you turn on ([below](#the-passive-voice-optional)).
- **Optionally, a LiNT score** for Dutch, from a Python helper ([below](#a-lint-score-for-dutch-optional)).

The rule checks are hints for a person to weigh, not errors: the legal pages of a site may need
"termination".

### Ze or haar for a thing

English says "it" for software, a feature or a page; translated word for word, Dutch gets "ze" or
"haar": "de software... de regels die ze volgt", "de nieuwe eigenaar accepteert haar" (de
overdracht). Natural Dutch says "die", "het", "hem" or repeats the noun. leesbaar flags:

- **"ze" with a singular verb** in its clause: "die ze volgt", "Ze bewaart", "hoe makkelijk ze
  is", "dan kan ze wachten". Not with a plural one ("als ze verschillen", "Ze zien"), and not where
  "ze" is an object: after a subject ("als je ze kent", "waar de volgende ontwikkelaar ze vindt")
  or after a verb that has a subject of its own ("het kan ze niet schelen", "wie onderhoudt ze?").
- **"haar" as an object**: at the end of a clause ("accepteert haar."), before "te", an adverb or
  a determiner ("test haar eerst", "berekent haar elke keer"), or before a singular verb that ends
  the clause ("voordat je haar volgt."), and opening a clause before an infinitive that is its
  subject ("Haar opslaan zou..."). Before a noun it is possessive and left alone, and so is "hem
  of haar".
- **"haar" as a possessive for a thing**: a noun phrase opening the clause, its verb, then "haar"
  and a noun ("Een functie verdient haar plek"), where Dutch says "zijn". Not after a noun for a
  person ("De klant verliest haar wachtwoord") or a name.

It cannot tell a thing from a woman: "Ze opent de app" about Anna is right, and is flagged. So
this is a **hint**: it is shown, as a notice under `--github`, but never fails `--strict` or
`"fail": true`. `"pronouns": false` in the config turns it off.

Measured on 2026-11-19 on SilentPixel's own site, whose Dutch articles had been translated with
these mistakes and then fixed by hand. On the articles, dictionary and legal pages from before the
fix, it gave 38 hints, all 38 right (precision 100%), and found 38 of the 40 mistakes the fix
changed (recall 95%); it missed "Haar opslaan zou..." and the possessive "verdient haar plek",
which it has found since 2026-11-20 with no new false hint. On
the fixed build (25 Dutch pages) it gave 1 hint, a mistake the fix had missed ("De e-mail en de app
vermelden haar wel", haar being de oplossing). On 11 other Dutch documents of ours (an app's
strings, privacy statements and processing agreements) it gave none. None of these texts is about
a woman, so expect more hints in text that is.

### The passive voice (optional)

Every Dutch writing tool checks for the passive ("lijdende vorm"), and every plain-language guide
asks to fix it: "Je account wordt verwijderd" hides who deletes it. With `"passive": true` in the
config, leesbaar gives a hint for a form of "worden" with a past participle in its clause ("wordt
nooit bewerkt", "kon niet worden opgeslagen", "werd gekozen"). Not for "worden" as "become" ("na
de release wordt verfijnen een lus"), a perfect tense ("dat je hebt opgeslagen") or a comparison
("duurder dan gedacht"). Dutch only; for English, Vale's write-good does this.

It is off by default because a passive is often the right sentence, where who acts does not
matter, and Dutch prose has many. Measured on 2026-11-19 on SilentPixel's site: 120 hints on its
Dutch pages (about 2,500 sentences), all of them passives. Of the 137 sentences with a form of
"worden", the ones it left alone use it as "become" but one ("ongedaan kan worden"). On Nearwell's
Dutch strings, 23 hints, all passives. Use it when you rewrite a text, not as a gate.

## Options

| Option | What it does |
| --- | --- |
| `--only nl` | Only documents in that language. |
| `--lang nl` | The language for files that do not say (default `en`). A page says it with `<html lang>`, and a part of a page in another language with its own (`<div lang="nl">`), which makes that part a document of its own; a strings file with its name (`nl.json`, `messages.nl.json`) or folder (`locales/nl/common.json`). |
| `--max-words 20` | The sentence limit (default 18). |
| `--config file` | Another config file (default: `leesbaar.config.json` in the current folder, if there is one). |
| `--lint` | Also a LiNT score for Dutch and rare words in Dutch and English, from the optional Python helper. |
| `--json` | The results as JSON. |
| `--strict` | Exit 1 on any finding but a hint. Without it, leesbaar only warns. |
| `--write-baseline` | Write today's findings to `leesbaar.baseline.json`, so later runs show only new ones. |
| `--baseline file` | Another baseline file. |
| `--github` | Findings as GitHub annotations, for a workflow. |

## What it reads

A folder is searched for `.html`, `.md`, `.mdx`, `.json`, `.arb`, `.xcstrings`, `.po` and `.pot`
files, and for Android's `res/values*/*.xml` outside a `build` folder. It skips `node_modules`,
`404.html`, files and folders starting with `.` or `_`, and a `README`, `CHANGELOG` or other
repository file unless you name it. For an Android app, name `app/src/main/res` rather than the
whole project, whose build output holds JSON of its own. A `.ts` or `.js` dictionary is read only
when named, because a build folder is full of script bundles. A path with `*` names every file it
matches, modules too: `'apps/**/*-copy.ts'` (quoted, so the shell leaves it alone; `*` stays
within a folder, `**` crosses folders). A glob that matches nothing is an error.

- **Built pages (HTML):** the text in `<main>`, block by block (paragraphs, headings, list items,
  captions, quotes, table cells), with the text a list item has beside its sublist and text
  straight in a `<div>`, without buttons, form labels, navigation, footer, alt text, scripts, or anything
  `aria-hidden` or `hidden`. Check the build, not the source: that is the text readers get.
- **Markdown and MDX:** block by block, like a page. Code, front matter, comments, images, link
  targets, and MDX's `import` and `export` statements are left out; a component's text is read,
  and its `title`, `caption`, `name`, `label` and `description` props. The language is the front
  matter's `lang`, else the name (`about.nl.md`), else a folder named for it (`content/nl/`, up
  to three folders up), else `--lang`. Where nothing in the path says (`terms.mdx` beside
  `terms.en.mdx`), give the config `paths` per language.
- **JSON messages** (next-intl, i18next and similar) **and `.ts` or `.js` dictionaries:** every
  string with its key. ICU placeholders count as one word, and plurals are read through their
  `other` branch.
- **Copy modules with several languages:** an export keyed by language (`{ en: {...}, nl: {...}
  }`), or a function from a language to its copy (`homeCopy(locale)`), gives one document per
  language. The function is asked for `nl`, `en` and any language the module's exports are keyed
  by. A string made by a function (`` greeting: (name) => `Hallo ${name}` ``) is read with `{x}` for
  each argument; one that needs a real number or date is left out. A module is imported, so it
  must load under Node: TypeScript's types are stripped, and a relative import without an
  extension (`./locale`) is tried as `.ts`, `.mts` and `/index.ts`, as a bundler would.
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

Printf placeholders (`%1$s`) count as one word. A key that is the text itself (iOS, gettext) is
shown on one line, cut at 60 characters.

## Config

`leesbaar.config.json` writes a project's settings down once, so every run, yours and CI's,
checks the same thing. Every field is optional, and an unknown one is an error, so a typo never
turns a check off.

```json
{
  "paths": { "nl": ["messages/nl.json"], "en": ["messages/en.json"] },
  "maxWords": 18,
  "paragraph": { "words": 100 },
  "subheadings": { "words": 300 },
  "fail": false,
  "address": "je",
  "words": { "nl": { "middels": "met", "echter": null } },
  "starterWords": true,
  "glossary": { "nl": { "accu": ["batterij*"] } },
  "errorMessages": true,
  "pronouns": true,
  "passive": false,
  "nominal": true,
  "linkText": true,
  "doubleNegatives": true,
  "lists": true,
  "spellings": true,
  "languageFiles": true,
  "abbreviations": ["API", "UX"],
  "lint": false,
  "ignore": ["out/nl/privacy/**"],
  "ignoreKeys": ["legal.**"]
}
```

- `paths`: what to check when the command names nothing. Given per language, it also sets the
  language of a file that does not say. Paths are relative to the config file.
- `paragraph`: the limits of the long-paragraph hint, `words` (100 by default) and `sentences`
  (none by default; Waalwijk's style guide says five). `false` turns it off.
- `subheadings`: `words`, the longest run of a page's text between headings before a hint (300 by
  default). `false` turns it off.
- `fail`: what `--strict` does. Options on the command line win over the config.
- `address`: `"je"` or `"u"` for all Dutch text.
- `words`: hard words and a plainer word, added to the starter list in `src/lists.js`; `null`
  drops a starter word. `starterWords: false` drops the whole list.
- `glossary`: the term to use, with the terms to avoid.
- `errorMessages`: strings whose key has a part `errors`, `error`, `fout`, `failed` or ending in
  `Error` must say what to do next: start a sentence with a command ("Kies", "Try") or state the
  rule ("hooguit 50 tekens", "up to"). `false` turns this off.
- `pronouns`: `false` turns off the hint for ["ze" or "haar" for a thing](#ze-or-haar-for-a-thing).
- `abbreviations`: abbreviations your readers know without an explanation, added to the
  starter list. `false` turns the hint off.
- `nominal`: `false` turns off the naamwoordstijl hint.
- `linkText`: `false` turns off the vague-link hint.
- `doubleNegatives`: `false` turns off the Dutch double-negative hint.
- `lists`: `false` turns off the hint for a list in running text.
- `questionLists`: `false` turns off the finding for a list of questions where a statement
  belongs.
- `labelEcho`: `false` turns off the finding for a description that repeats its label.
- `contrast`: `false` turns off the hint for "not just X".
- `leftovers`: `false` turns off the finding for placeholder, chat-assistant and unrendered
  Markdown text.
- `titleCase`: `false` turns off the hint for a heading in title case.
- `typography`: `false` turns off the hints for straight quotes, double full stops and the like.
- `spellings`: `false` turns off the hint for one word spelled two ways.
- `languageFiles`: `false` turns off the comparison of strings files across languages.
- `rareWords`: `false` keeps `lint`'s score but drops its [rare-word hints](#a-lint-score-for-dutch-optional).
- `splitVerbs`: `{ "words": 7 }` is the gap over which `lint` reports a
  [split verb group](#a-lint-score-for-dutch-optional); `false` turns that hint off.
- `passive`: `true` turns on the hint for [the passive voice](#the-passive-voice-optional).
- `ignore`, `ignoreKeys`: files and keys to leave out. `*` is any run within one part, `**` across
  parts, and a pattern without a wildcard covers everything below it.

In every list a final `*` matches any ending (`verstrek*` finds "verstrekt" and "verstrekken"),
and several words match as a phrase. Words are matched whole: "doch" is not found in "dochter".

## Only new findings: the baseline

An existing site has long sentences its owners may keep for now. `leesbaar out --write-baseline`
writes them to `leesbaar.baseline.json` (next to the config, or in the current folder). Commit
it, and every later run hides what it lists, so `--strict` fails only on what is new. A finding is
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

Pin the action to a tag or a full commit SHA, never a branch. Each finding becomes an annotation
on its file and line in the pull request: a warning, or an error when the run fails. GitHub shows
the first 10 of each per step; the log has all of them. For a strings file the line is in the
diff; for a built page it is in the build, so the annotation shows in the run's summary. The
run page also gets a table of every finding and hint, counted per rule and per file (the files
with something to look at, the first 100), written to `$GITHUB_STEP_SUMMARY` under `--github`. The
action needs Node 22 or later and installs leesbaar's one dependency from its lockfile; `--lint`
is not set up there. Elsewhere, `--github` alone prints the same workflow commands; in another CI,
use `--strict`, or `--json` for your own report.

## A LiNT score for Dutch (optional)

Flesch-Douma counts syllables. LiNT, the Dutch readability measure validated on readers, also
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

**Rare words**, in Dutch and English, come with `--lint` too: a hint where a document first uses a
word below Zipf 2.0 in `wordfreq` (about once in ten million words), such as "idempotency",
"keystore" or "onregistreerbaar". Words that start with a capital (names, abbreviations) and
addresses are left out. A Dutch compound counts as known when its parts are common
("klantportaal", "inlogmail"), and so does a form of a common word ("navigeert", "gemailde").
On SilentPixel's site and Nearwell: 65 hints in 23 documents. `"rareWords": false` keeps the
LiNT score without them. They come only from the helper because `wordfreq`'s data is CC BY-SA
4.0 with attribution (its README names SUBTLEX, OpenSubtitles and Google Books): leesbaar's own
package stays MIT and holds none of it.

**Split verb groups** (tangconstructies) come from the same parse: a hint when more than 7 words
stand between a verb and the part that completes it, as in "Wij **bellen** u na ontvangst van uw
aanvraag binnen drie werkdagen **op**" or "U **kunt** uw gegevens op elk moment via de instellingen
van uw account **wijzigen**". A verb and its infinitive or participle, and a separable verb and its
particle, count; pairs the small model tags inconsistently are left out. On SilentPixel's site: 25
hints, most in the legal terms, about 22 of them right. `"splitVerbs": { "words": 10 }` moves the
limit, `false` turns it off.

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

## What the numbers mean

The score runs from 0 to 100, higher is easier; around 60 and up reads as plain language (B1).
Its syllable count is an estimate, so read it as a trend between versions of a text, not a grade.
No score shows that a text is understood: only readers can tell you that.

## Privacy

leesbaar reads the files you name and writes to the terminal. It makes no network call, sends no
telemetry and keeps nothing between runs except the baseline file you ask it to write. The only
network use is installing it (and, in the action, its one dependency).

## Security

Report a vulnerability to `security@silentpixel.net`, not in a public issue:
[`SECURITY.md`](SECURITY.md) has the policy. Note that a `.ts` or `.js` dictionary is imported, so
its code runs: check only projects you trust with those.

## Contributing

Issues and pull requests are welcome. Before sending a change:

```bash
pnpm install
pnpm check                          # Prettier, types and the tests
git config core.hooksPath scripts/hooks
```

A change to how text is read or scored comes with a test built from the text it was made for.
`Planning.md` holds the scope and `PROGRESS.md` the decisions behind it; leesbaar reports and
never rewrites text, and it stays free of network calls.

## Credits

Word frequencies for LiNT by `wordfreq` (Robyn Speer, CC BY-SA 4.0 data), which include
SUBTLEX-NL by Keuleers, Brysbaert and New (2010), used with their permission as wordfreq records.
The Dutch model `nl_core_news_sm` is by Explosion, CC BY-SA 4.0. HTML is parsed by
[parse5](https://github.com/inikulin/parse5).

## Licence

[MIT](LICENSE). Copyright (c) 2026 SilentPixel V.O.F.

That covers leesbaar's own code. The optional LiNT helper runs software under its own licences,
installed separately: alletaal-lint (EUPL-1.2), spaCy and its Dutch model, and wordfreq. The
Docker image bundles them, so it carries their licences as well as MIT.
