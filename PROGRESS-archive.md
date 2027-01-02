# leesbaar: board archive

The record behind `PROGRESS.md`: full decision write-ups and finished history. It only grows. The
board carries a one-line summary of each; `node scripts/check-board.mjs` fails if a decision dated
on the board has no write-up here.

## 📝 Decisions

- **2027-01-02 · Three things the siblings' recent fixes showed: plurals, unread text, typography.**
  - Asked for by the owner after a look through the other repositories' commits since 2026-12-18.
  - Placeholders in a plural or select. `plainIcu()` drops the argument a choice is made on, so
    English `{count, plural, one {# day} other {# days}}` beside Dutch "Nog {count} dagen" was an
    error, and Dutch that lost the count passed. Nearwell's `check-messages.mjs` compares names and
    had it right. `choiceArgs()` now reads every branch: a name the source shows (`{name}`, or `#`)
    must be shown, a name the source does not have is an error, and one that only chooses a branch
    may be left out, since Dutch may need no gender where English does. Strings without a choice
    are compared as before, each use counted.
  - Text that was never read in HTML. A list item holding a sublist was read through the sublist
    only, and text straight in a `<div>` not at all. a11y-scan's fix against double counting
    (2026-12-30) pointed at it. Each run of a node's own text is now a block, in order; buttons,
    form labels and a lone `<span>` stay out, being interface more than text. On the site's build:
    three new hints, all in the SaaS terms, whose numbered clauses open with text before a list. The
    long sentences and every score stayed the same.
  - Typography, a hint. Daganza's test of its messages (2026-12-27) looks for straight quotes, two
    spaces, a space before punctuation, two full stops and "13.00" times. The quote and the time
    can be a house style, so they count only against the run's majority, as title case does. The
    first version flagged "At 2.50 m wide" and "letters, digits and . _ -"; both are in the tests. A space before
    punctuation is read in strings files only: a tag or icon left out of a page's text leaves one.
    Measured on seven projects: 10 in Battery Passport and 1 in Nearwell, all straight quotes.
  - Left out: Dutch and English abbreviations that split a sentence ("art. 5", "dr. Jansen"): 2
    in Nearwell, Daganza and the site, and no long sentence hidden by either.

- **2026-12-08 · German: the core checks and Flesch-Amstad, not the word and style checks.**
  - Why now: the roadtrip planner idea in the handbook launches in English, Dutch and German, and
    its spec says German must be checked before its first German string ships. Until now a German
    file was read as English.
  - Three things were wrong for German. The score used English Flesch with the English
    silent-e rule, so "Seite" counted one syllable; German now counts every vowel group, umlauts
    included, and is scored with Flesch-Amstad (180 - words per sentence - 58.5 * syllables per
    word, Amstad 1978), the usual German adaptation. The splitter ended a sentence after "z. B.",
    "ca." or the ordinal in "am 1. Januar", hiding long sentences; for German it now joins after
    a single letter, a common abbreviation or a number with a full stop. "usw." and "etc." still
    end one. And the title-case hint read German headings by the English rule: "Planen Sie Ihre
    Reise" is correct German, every noun and "Sie" capitalised, so German headings are not checked.
  - Left Dutch and English only: hard words, the style hints, rare words and the Python helper.
    A German sentence that ends in a number ("Es kostet 5. Danach ...") is joined to the next;
    rare in interface text, accepted.

- **2026-12-07 · Contrast framing widened, without "rather than".**
  - The negative parallelisms on Wikipedia's "Signs of AI writing" beyond "not just X": "It's not
    X, it's Y" (and "isn't X, it's Y"), "not a X but a Y", "No X, no Y, just Z"; in Dutch "Het is
    geen X, het is Y" and "Geen X, geen Y, alleen Z". Still a hint, under `"contrast"`.
  - "Y rather than X" and "in plaats van" were tried and dropped: 54 hits across the site,
    personal-crm, Battery Passport and Fino, nearly all a plain instruction ("Workshops will scan a
    code rather than type a serial number", "in plaats van een wachtwoord"). Dutch "geen X maar Y"
    is ordinary Dutch and was never in.
  - With the new shapes: 1 new hint in six repositories, the site's "Most of the work is not the
    screens but the rules behind them", the shape exactly; nothing else changed.

- **2026-12-07 · Title case in a heading: a hint, Dutch always, English against sentence case.**
  - The last style sign from Wikipedia's "Signs of AI writing" that fits leesbaar. Dutch never
    writes headings in title case, so each one is a hint; English can have it as a house style
    (AP, Chicago), so only where the run's other English headings are mostly in sentence case.
  - A hint, not a finding: names are capitalised too. Measured on the site's build first, without
    names: 10 of about 520 counted headings in title case, 8 of them "E-Bike Battery Passport" and
    2 "UI/UX & Product Design". So a word the run capitalises in the middle of an ordinary
    sentence counts as a name and is left out; with that, none on the site.
  - A heading is h1 to h6 in a page or Markdown file, or a string whose key ends in title,
    heading, header or headline (subtitle included). Two counted words at least: small words,
    abbreviations and numbers do not count. None in personal-crm, Battery Passport, unhook,
    amplify and Fino; their output is unchanged. `"titleCase": false` turns it off.

- **2026-12-07 · Inflated words and phrases for "is" join the hard-word starter lists.**
  - The next candidates from Wikipedia's "Signs of AI writing" after the leftovers: "pivotal",
    "seamless", "showcase", "leverage", "delve", "tapestry", "testament to", "meticulous",
    "garner", "realm", "embark on", the phrases "serves as", "stands as", "boasts" for "is" or
    "has", and "it is important to note that". In Dutch "naadloos", "baanbrekend", "ontzorgen",
    "fungeert als", "cruciale rol", "getuigt van", "naar een hoger niveau".
  - Starter-list entries, not a new rule: a hard word is already a finding with a plainer word,
    and the list's bar holds (rarely the right choice in an interface). Left out: "crucial",
    "essential", "robust", "valuable" (often right) and "underscore" (also the `_` character).
  - Measured on the site's build, personal-crm, Battery Passport, unhook, amplify and Fino: 2, both
    on the site and both right ("a seamless user experience" on the about page, "serve as
    explanation" in the terms). The site fixes or baselines them when it takes this version.

- **2026-12-07 · Leftovers: placeholder text, chatbot text and unrendered Markdown.**
  - From Wikipedia's "Signs of AI writing" (read 2026-12-07), compared with what leesbaar already
    checks: label echo and contrast framing were built from it in all but name. Of the rest, these
    are text that should never ship, so the owners chose them first.
  - A finding, not a hint: no reader is helped by "[Describe the feature]", "TODO", "Lorem ipsum",
    "2025-XX-XX", "I hope this helps" or "As an AI language model", nor by `**bold**`, `## ` or
    `[text](url)` shown as typed. Read per block (a string, a paragraph), not per sentence, so a
    heading mark at the start of a block is seen.
  - Markdown marks are not looked for in Markdown and MDX sources, where they are the syntax.
    "TODO" counts only in capitals ("To do" is a label in Fino). "Sure!" alone is a button; only
    "Certainly! Here is" and the like count. Dutch "als AI" is ordinary ("als AI je helpt"), so
    only "als taalmodel" and "als AI-model" or "AI-assistent" count.
  - Before it was built: none in the strings files of personal-crm, Battery Passport, unhook,
    amplify and Fino (a grep, 2026-12-07), nor after it in a run on those and the site's build.
    `"leftovers": false` turns it off.
  - Found on the way: the JSON reader turned every `#` into `2`, ICU's count, so `## Welcome`
    read as "22 Welcome". Now only inside a plural's branch. One string changed in six repos:
    Battery Passport's `refusedByDatabase` ("`. _ / # -`"), whose baseline entry holds the `2`
    reading, so that repo refreshes its baseline when it takes this version.
  - Not taken from the page: the rule of three (common in good copy), curly quotes (right in
    Dutch), title case and inflated words (later candidates), detection of AI as such (the page
    itself says it is unreliable, and the output must not claim more than it shows).

- **2026-11-24 · A description that repeats its label, and contrast framing.**
  - Both from the same post as the question lists: Cider's "Select audio output device" over
    "Select the audio output device for playback.", and the "not just X" habit of model text.
  - Label echo is a finding: a description that only repeats its label never helps a reader. It
    needs the keys that tie the two, so it runs on strings files, not pages. Every content word of
    the label in the description, and at most two new ones, fewer than the label has. A table
    `caption` is left out: it names the table for a screen reader beside its own title (Marnu's
    VAT boxes). None found in six repositories, where the hand sweep had found none either.
  - Contrast framing is a hint: "Write down why, not just what" can be the point of a heading.
    "is simply" is no contrast (2 false hits on the site before it was narrowed), and Dutch
    "niet alleen" counts only with a "maar" after it.

- **2026-11-24 · A list of questions where a statement belongs: a finding.**
  - A post about another app's settings ("How one track blends into the next, and whether the gap
    between them is removed.") named the pattern as the mark of copy a language model wrote. A
    sweep found it in Marnu, Battery Passport and the site, rewritten by hand the same day.
  - A finding, so `--strict` fails on a new one: unlike a long list, it never reads better as it
    is. Where it is the content (what a privacy statement holds, a placeholder that prompts what to
    write), the project's baseline keeps it.
  - Text before and after a colon counts apart; ", which" and "welk(e)" after a comma do not count
    (relative clauses); "hoe meer, hoe beter" passes, and so does a first clause the next one
    does not continue ("When you join, it receives..."). Not caught: a statement with a question
    clause as its subject ("What we keep, and why, is in the policy"), left to the baseline.

- **2026-11-20 · A key set to `null` is there, not missing.**
  - Battery Passport's English `inABrowser.languageNote` is `null` on purpose: the note says the
    screens are in English, which an English reader needs no telling. The Dutch has the text, so
    v0.2.1 reported the key as missing in English, its last missing-key finding.
  - A `null` value is a key written down with nothing to show in that language, as `''` is; a
    key absent from the file is the defect the rule is for. So `null` counts as present, in JSON
    files and copy modules alike. Numbers and booleans are not strings and stay out.
  - Checked: a test with `{ note: null }` against Dutch text, seen red with the rule removed;
    Battery Passport's run drops that one finding (761 to 760).

- **2026-11-20 · Copy modules with several languages, for Battery Passport; paths may be globs.**
  - Battery Passport keeps its copy in 74 TypeScript modules: 52 export a catalogue keyed by
    language (`{ en: EN, nl: NL }`), the rest only a function from a language to its copy
    (`homeScreenCopy(locale)`), and values may be functions (`greeting: (name) => ...`). leesbaar
    read a module as one language, so a catalogue came out as one document with `en.` and `nl.`
    keys, and the files did not load: they import `./locale` without an extension.
  - A module now gives one document per language: each export keyed by language codes, and each
    exported function of one argument asked for `nl`, `en` and the languages those exports
    show, kept when it returns an object. Not every language: a function that falls back to
    English with a new object would be read as German too. The same object for two languages, or
    from both a catalogue and its function, is read once. A function value is called with `{x}`
    per argument; one that throws or returns no string (it needs a number) is left out, and its
    line is found by its longest fixed part. A module of one language reads as before.
  - A relative import without an extension, from a `.ts` or `.mts` file, is tried as `.ts`,
    `.mts` and `/index.ts`, through Node's own `module.registerHooks` (in Node 22.15 and
    later; leesbaar already needs 22.18 to strip types). No new dependency. It is registered once,
    for the process, when the first TypeScript module is read.
  - A path with `*` names the files it matches (the config's `pattern`: `*` within a folder,
    `**` across), modules too, and must match one: 71 files cannot be listed one by one in a
    config or a CI step, where the action turns the shell's globbing off.
  - Checked: `test/modules.test.js`, each rule broken once and seen red (the dedup, the languages
    asked, the hook). On Battery Passport all 74 files read, 72 as English and Dutch, 2 as English
    only (they are); the site's dictionaries give the same findings as before. Node warns once per
    package without `"type": "module"` (Battery Passport's apps), on stderr only.

- **2026-11-20 · Tangconstructies: a hint under `--lint` over 7 words, from the helper's parse.**
  - Asked for by an owner, the last Dutch step 6 candidate. No new dependency: the helper already
    parses every Dutch sentence with spaCy's small model for the LiNT score, so it now also
    returns each sentence's split verb groups: an auxiliary and the infinitive or participle it
    belongs with (`aux`, `aux:pass`), and a separable verb and its particle (`compound:prt`), with
    the words between, punctuation not counted. leesbaar makes a hint of the widest one when the
    gap is over 7 words; `"splitVerbs": { "words": n }` moves the limit, `false` turns it off.
  - The small model mistags, so a pair counts only when the tags agree: the verb is an infinitive
    or past participle (dropped "kan ... merkt", "worden ... houdend"), "hebben" with a
    te-infinitive is a main verb (dropped "heeft het recht ... te herroepen"), and a particle is on
    a list of separable particles on a VERB (dropped "werkt ... buiten", "Neem ... weg").
  - Measured on the site's build and Nearwell's `nl.json`: 33 hints before the filters, 25 after
    in 10 documents, most in the terms ("zal ... verzorgen", 28 words apart). About 22 are right;
    the rest are pairs the parse made across a coordination ("moet ... veranderen", "gaat ...
    op"). None in Nearwell. 7 words, as 8 to 9 is where the site's sentences start to read badly
    and most hints sit at 8 to 12; no published threshold was found, so it is ours.

- **2026-11-20 · Rare words only under `--lint`, from the helper's wordfreq; nothing bundled.**
  - The owners chose rare words next, and only under `--lint`. wordfreq's code is Apache-2.0, but
    its data is CC BY-SA 4.0 with attribution (SUBTLEX, OpenSubtitles, Google Books, Wikipedia,
    ParaCrawl, Leeds; read in the installed package's METADATA). Bundling a list from it would put
    share-alike data in leesbaar's MIT package, so the Python helper, which already installs
    wordfreq for alletaal-lint, answers which words are rare, and leesbaar holds none of the data.
  - A word is rare below Zipf 2.0. Only lower-case words of three letters or more, at their first
    use in a document; addresses, URLs and words ending in a hyphen are left out. A Dutch word is
    known when a form of it is common (endings, a ge- participle) or it splits into parts of Zipf
    3.0 or more, with a linking s or e, and a verb stem as the first part ("inlogmail").
  - Measured on the site's build and Nearwell: 1482 hints at first, most of them from Dutch legal
    text read as English (see the next entry), 132 after the language split, 80 after addresses,
    cut-off compounds and Dutch stems, 67 with verb-stem compounds, in about 50 documents. What
    is left is mostly jargon worth explaining ("idempotency", "keystore", "onregistreerbaar"). A
    hint, never failing `--strict`; `"rareWords": false` keeps the score without them.
  - No new dependency: wordfreq was already in the helper's requirements, so the Docker image is
    unchanged.

- **2026-11-20 · A part of a page with its own `lang` is a document of its own.**
  - Found while measuring rare words: the site's terms page is `<html lang="en">` with the Dutch
    text in `<div lang="nl">`, so the Dutch was scored with Flesch and English word lists. That
    is the cause of the old note that the Dutch legal pages needed `paths` per language.
  - The HTML reader now passes `lang` down; a block or link in another language is split into a
    document of that language for the same file. terms.html gives English (Flesch) and Dutch
    (Flesch-Douma, hard words) parts. On silentpixel-site this adds 33 Dutch hard words in its
    terms, so its baseline needs `--write-baseline` when it moves its pinned leesbaar commit.
  - Also: `<br>` is a space between words (it glued them), and the starter word `verstrek*`
    became `verstrek`, `verstrekk*`, `verstrekt*`, as it matched "verstreken".

- **2026-11-20 · Language files that match: keys and placeholders are errors, the rest hints.**
  - The owners chose it as the next step 6 item, with this scope. Files are a set when their paths
    differ only by the language (name, folder, Android's `values`/`values-nl`, or one
    `.xcstrings`); each language is compared with English, else the first language read.
  - A missing key or different placeholders break what the app shows, so they are errors and fail
    `--strict`. A missing key is reported in the file that lacks it, without a line.
  - Measured on Nearwell's `messages/`: 494 keys in each, no key or placeholder off. 11 strings
    the same in both, all a word or a name ("Feedback", "LinkedIn", "Open {app}: {url}"), so the
    same string is a hint only from three words, placeholders aside. Over 1.5 times as long: 5
    Dutch strings (1.3 would give 33 of 292), from a source of 15 characters.
  - A copy with one key deleted, a placeholder dropped and an English string pasted into `nl.json`
    showed each, and `--strict` exited 1. `"languageFiles": false` turns it off. No dependency.

- **2026-11-20 · SARIF moved to after publishing; two spellings of one word built instead.**
  - GitHub's code-scanning API on SilentPixel-VOF/leesbaar (private) answers 403, "Advanced
    Security must be enabled for this repository to use code scanning". A `--sarif` file would
    have nowhere to go, and `--github` already gives annotations and a step summary. It is free on
    public repositories, so it waits for the first publish. The owners agreed.
  - Two spellings (HAN 18) reads across the whole run, unlike the other rules, and reports once
    per word: at the first place of its least used spelling, naming each spelling, its count and
    up to three files.
  - Measured on the site's build, Nearwell and the old Dutch terms. Hyphen against written
    together: every group real ("email"/"e-mail", "backup"/"back-up", "knowhow"/"know-how",
    "e-bike-accu"/"e-bikeaccu’s"). Words apart against one written together: mostly not a word
    ("met een"/"meteen", "waar de"/"waarde"), so a space counts only beside a hyphenated form.
    In English that is often grammar ("sign in"/"sign-in", "third party"/"third-party"), so only
    Dutch, where a compound is never split ("native app"/"native-app"). Prefixes ("e-bike"/"bike",
    "qr-code"/"code") were different words every time and are left out, amending Planning.md.
  - Nearwell: "email" 4 times beside "e-mail" 3 times in its Dutch strings. A hint;
    `"spellings": false` turns it off. No dependency.

- **2026-11-20 · A list in running text: a hint from five items, not four; amends Planning.md.**
  - Items are the short parts (at most five words) between commas, ending in a part with "en" or
    "of" ("and", "or"). A part that opens with a word that starts a clause ("die", "omdat",
    "zoals", "which") is not an item, so commas around a clause make no list.
  - At four items, as HAN 20 and the spec had it: 208 hints on the site's build, its old Dutch
    terms and Nearwell, most of them short lists that read fine ("snel, helder, toegankelijk en
    betrouwbaar"). Four items with phrases of two words or more on average still gave 124, and
    the average was skewed when a sentence's opening words fell into the run.
  - At five: 60 on the site's build (both languages, legal pages included), 2 in Nearwell, 17 in
    the old Dutch terms, all real enumerations ("De pilot is gepland met één importeur, één
    fietsmerk, drie dealers, ...").
  - A hint, on for Dutch and English; `"lists": false` turns it off. No dependency.

- **2026-11-20 · Dutch double negatives as a hint, on by default.**
  - "niet", "geen" or "nooit", at most one word such as "helemaal" or "zo" between, then a word in
    on- that negates another word, or "niet/nooit zonder". Words in on- are recognised by shape;
    "onder-", "ont-" and a list (onmiddellijk, ongedaan, ongeveer, ...) negate nothing.
  - "niet zonder meer" ("not automatically") is one idiom, not two negations: it gave 4 of 9
    first hits in the terms, and is left out.
  - Measured on the site's Dutch pages, its old legal pages and Nearwell: 5 hints, all double
    negatives ("niet ongemerkt", "niet onontworpen", "nooit ongeldig", 2x "niet zonder").
  - A hint, as sometimes the nuance is meant ("niet onaardig"). `"doubleNegatives": false` turns
    it off. No dependency.

- **2026-11-20 · Subheadings, double negatives, lists as bullets and SARIF chosen; subheadings as a hint.**
  - The owners chose these four next, in this order.
  - Subheadings (HAN 9): measured as the longest run of a page's text between two headings, which
    also covers a page with none. On silentpixel-site's build the longest runs were 529 words (the
    terms) and about 300 on the longest articles, so the default is 300 words: 5 of 48 pages.
    Any heading breaks a run, the title too, so a label above the title does not join the text
    below it. A hint, once per page; "subheadings" sets the limit or turns it off.

- **2026-11-20 · Vague link text: chosen next by the owners, built as a hint.**
  - WCAG 2.4.4 (level A) passes a link whose purpose follows from its sentence or paragraph, so
    "Lees meer" after an article summary can be fine; leesbaar does not read that context. So it is
    a hint and never fails `--strict`. "linkText": false turns it off.
  - The text judged is the link's accessible name: aria-label, else its text with
    screen-reader-only text and image alt (aria-hidden text left out), else title. A link named by
    aria-labelledby is not judged. Arrows and punctuation are ignored ("Read more →").
  - Measured: none on silentpixel-site's build or content, none in Nearwell's strings (which hold
    no links); the readers were checked on the site's real pages (28 and 13 links, all named).

- **2026-11-20 · Step 6: the owners chose four candidates; long paragraphs is a hint over 100 words.**
  - Chosen, in this order: long paragraphs, unexplained abbreviations, a step summary in the
    action, and the naamwoordstijl hint. The other candidates stay undecided.
  - Long paragraphs: measured on silentpixel-site's build (about 1,300 paragraphs), a five-sentence
    limit (Waalwijk's style guide) flagged 51, nearly all Dutch, where short sentences make five
    quickly; 100 words flagged 11, all article paragraphs of 106 to 145 words. So the default is
    100 words and a sentence limit is the project's choice (`"paragraph": { "sentences": 5 }`).
    A hint, so it never fails `--strict`. Only an HTML `<p>` read whole and Markdown running text
    count; the readers now mark those blocks `paragraph: true`, and a setext heading is not one.

- **2026-11-19 · Research: what else leesbaar could check (Planning.md, step 6).** Not a decision:
  the candidates wait for the owners. Sources, read on 2026-11-19, some only as search summaries:
  - Dutch tools and what they check: didactieknederlands.nl/2021/10/hoe-werkt-de-tool/ (a
    comparison; only Klinkende Taal checks tangconstructies), deschrijftrainers.nl/tools/b1-checker/
    (sentence and word length, jargon, naamwoordstijl, passive), b1teksten.nl (B1 tips).
  - HAN and Utrecht University, "Checklist begrijpelijke teksten", January 2024 (han.nl, read in
    the browser): 23 checks; 16 (hard words, abbreviations), 18 (one word per idea), 19 (clear
    sentences) and 20 (bullet lists) are the text checks a tool can approach. Waalwijk's style guide
    on directduidelijk.gebruikercentraal.nl: at most five sentences a paragraph.
  - WCAG: 2.4.4 Link Purpose (level A); axe-core, Lighthouse and IBM's checker flag English
    phrases like "click here" (accessibility.chat). 3.1.3 and 3.1.4 (AAA) are mostly manual.
  - Translation linters: github.com/ulrichheringer/i18n-check, github.com/x18n-dev/x18n and
    lingual.dev's i18n-check (missing keys, placeholder mismatches), JSON only.
  - English style: Vale's write-good package (passive, weasel words), vale.sh/explorer/write-good.

- **2026-11-19 · The passive voice: an opt-in hint.**
  - Why this one first: a search of Dutch plain-language tools (Klinkende Taal, Textmetrics, De
    Schrijfassistent, Texamen, De Schrijftrainers' B1-checker) found the passive checked by all of
    them, and the B1 guides ask to fix it because it hides who acts. HAN's "Checklist begrijpelijke
    teksten" (January 2024) does not name it; its machine-checkable items are hard words and
    abbreviations (16), one word per idea (18), clear sentences (19) and bullet lists (20).
  - Opt-in, not on by default: 120 hints on silentpixel-site's Dutch pages (about 2,500 sentences),
    nearly all fine where they are. On by default it would bury the rare "ze"/"haar" hints and
    fill a pull request with notices. `"passive": true` turns it on.
  - Rule (`passiveIssues` in `src/rules.js`, words in `src/lists.js`): a form of "worden" with a
    past participle within its clause (eight words after, four before). A participle: ge-, also
    after a separable particle, with -d, -t or -n; be-, ver-, ont-, her-, er- with -d or -t; and a
    list of strong ones in -en ("vergeleken", "ontworpen"), since such a word is as often a plural
    noun. Not after a form of "hebben" (a perfect tense) or "dan"/"zoals" ("duurder dan gedacht").
  - Measured: on the site, 120 hints, all passives (one names the adjective "gepubliceerd" where
    the participle is "bewerkt"). Of 137 sentences with a form of "worden", the 25 left alone use
    it as "become" but "ongedaan kan worden". On Nearwell's `nl.json`, 23 hints, all passives.
    Tuning removed "ge" inside a word ("eigenaardigheden", "ongemerkt") and the comparison, and
    added particles before be- ("voorbereid"), "gedaan" and the strong list. Breaking the "hebben"
    guard and the opt-in each turned a test red.

- **2026-11-19 · "Ze" or "haar" for a thing: a hint, a new severity.**
  - Why: silentpixel-site's Dutch articles, translated from English, called software, a feature
    and a page "ze" or "haar". An owner found it odd; the site fixed them by hand (its commits
    01fc847 and 67bbd0b) and asked for the check here, since the site runs leesbaar in CI with
    `--strict` and a baseline.
  - Severity: every other finding fails `--strict`, and `address` is opt-in. This one is on by
    default for Dutch but cannot tell a thing from a woman ("Ze opent de app" about Anna), so it
    must never block CI. Findings now carry `hint: true`: the CLI prints them as `hint:`, counts
    them apart, `--github` makes them `::notice`, and neither `--strict` nor `"fail": true` counts
    them. The baseline treats them like any finding. `"pronouns": false` turns the rule off.
  - Rule (`pronounIssues` in `src/rules.js`, words in `src/lists.js`): "ze" with a finite singular
    verb in its clause (a listed verb, or a word in -t that is not a known non-verb), never with a
    plural; left alone as an object after a subject pronoun, a noun phrase (a determiner within
    two words) or a name, after a verb whose clause did not open with it or an inverting word, and
    after "die" following a singular noun. "en", "maar" and "want" do not invert ("... en biedt ze
    aan"). "haar" as an object: at a clause end, before "te", an adverb, a determiner or a singular
    verb ending the clause; not before a word in -en (a plural noun as often as a verb), and not
    in "hem of haar".
  - Measured: on the site's articles, dictionary and legal pages from before 01fc847, 38 hints,
    all right, 38 of the 40 changed mistakes (missed "Haar opslaan zou..." and the possessive
    "verdient haar plek"); on the fixed build, 1 hint, a mistake the fix missed ("De e-mail en de
    app vermelden haar wel"); on Nearwell's strings and the privacy statements and processing
    agreements of Nearwell and Marnu, none. Tuning on these removed five false positives (a noun
    phrase three words back, "die ze" after a singular noun, "en" + verb, "haar logboeken,", "hem
    of haar"). Breaking the subject guard and the `--strict` exemption each turned a test red.

- **2026-11-17 · Licence: MIT.**
  - The owners weighed MIT against EUPL-1.2. MIT, because leesbaar spreads by being added to other
    teams' CI, and a permissive licence needs no legal review there. EUPL would have kept improved
    forks open and matched alletaal-lint, at the cost of some companies hesitating.
  - alletaal-lint does not constrain the choice: leesbaar runs it as a separate Python program the
    user installs, and the npm package does not include it. The Docker image bundles it with spaCy,
    its Dutch model and wordfreq (CC BY-SA data), so the README says the image carries their
    licences too. Copyright holder: SilentPixel V.O.F. `private` stays until the owners publish.
- **2026-11-17 · Step 5 done: Markdown and MDX, no new dependency.**
  - `src/markdown.js` reads line by line: blocks (headings, paragraphs, list items, quotes,
    table cells) with the line each starts on, and inline syntax resolved (link text kept, images
    and their alt text dropped, code as one word, emphasis and tags removed). A Markdown parser
    with MDX support would be several dependencies for one format; the site's MDX needs none.
  - Left out, as the HTML reader leaves them out: code (fenced and indented), front matter (its
    `lang` gives the language), HTML and MDX comments, reference definitions, and MDX's import
    and export statements up to the next blank line (the site's `export const article = {...}`).
  - A component's text is read, and string props named `title`, `caption`, `name`, `label`
    or `description`, since `<Callout title>` and `<Screen name caption>` show them on the
    page; ids such as `product` and `alt` are not. A tag over several lines is gathered first.
  - Walking a folder skips a repository's own Markdown (README, CHANGELOG, LICENSE, CONTRIBUTING,
    CLAUDE and the like); named directly, it is read.
  - Checked against the built site: for each of the nine insight articles, every long sentence
    found in the MDX is also found on its page in `out/insights/`; the page has 16 more, all text
    the template adds (the article's summary from its export, related articles' summaries). The
    Dutch and English terms together give the 226 long sentences of `out/terms.html` exactly;
    `saas-terms` gives 55 of the page's 56, the other the page's own intro line. A bug found that
    way: `(\*)` lost its asterisks, because emphasis was resolved before escapes; escapes are now
    set aside first. Intraword underscores (`snake_case`) are no longer read as emphasis.
  - A Markdown file with no lang in front matter or name is read as `--lang` (default English):
    the site's `terms.mdx` is Dutch and says neither, so a project names it in its config
    `paths`. Guessing the language from the words was left out: not asked for, and wrong guesses
    would pick the wrong formula silently.
  - Dropping the escape set-aside, the text props, the export skip or the README skip each turned
    tests red. The site's, personal-crm's and Unhook's results are unchanged.

- **2026-11-17 · Step 5, second part: `.xcstrings` and `.po`, no new dependency.**
  - An iOS string catalog holds every language in one file, so `read()` in `src/index.js` now
    returns a list of documents, one per language here and one for every other format. Results
    for the same file differ by language, which `--only` and the baseline already handle.
  - `.xcstrings`: a key with no localization in `sourceLanguage` is shown as the key, as Xcode
    does; a variation takes `other` (plural, and device), else the first given; empty values
    (state "new") and `shouldTranslate: false` are left out.
  - `.po`: a small line parser (msgctxt, msgid, msgid_plural, msgstr[n], continued strings,
    entries without a blank line between). Fuzzy and obsolete (`#~`) entries are left out, as
    gettext leaves them out at run time. The key is the msgid, `ctxt.msgid` with a context. The
    language is the header's `Language:`, else `LC_MESSAGES`' parent folder, else the name. Two
    bugs were found on the way: an empty `Language:` read the next header field ("MIM") as the
    language, and `nl_BE` did not match because `_` is a word character.
  - Placeholders: printf with a length (`%lld`), iOS substitutions (`%#@items@`) and Python's
    `%(name)s` now count as one word.
  - A key that is the source text (iOS keys, msgids) is one line, cut at 60 characters: mintty's
    help text is a 100-word msgid, which broke the output across lines.
  - Checked on mintty's 13 translations shipped with Git for Windows: `de.po` has 273 entries,
    42 untranslated, and all 231 others are read; languages come from the names, since the
    headers are empty. No `.xcstrings` or `.po` exists in our projects, so the catalog is
    checked on a fixture in Apple's format. Dropping the fuzzy skip, the source-language key, the
    `%lld` placeholder or the key shortening each turned tests red. The site's, personal-crm's
    and Unhook's results are unchanged.

- **2026-11-17 · Step 5, first part: `.arb` and Android `strings.xml`, no new dependency.**
  - In `src/apps.js`, beside `src/strings.js`, whose ICU and printf handling both reuse. An
    `.arb` is JSON with an `@key` metadata entry beside each message; those and `@@locale` are
    left out of the text, and `@@locale` (else the name's end) gives the language.
  - `strings.xml` is read with regular expressions rather than an XML parser: the format is flat
    (`<string>`, `<plurals>`, `<string-array>`), and a parser would be a second dependency for
    one format. Comments are blanked to spaces first so lines stay true. Escapes (a backslash
    before a quote, n or uXXXX), entities, inline markup (`<b>`, `<xliff:g>`), CDATA and a value in double quotes
    are resolved as the app shows them. `translatable="false"` is left out; plurals read their
    `other` item, as ICU does.
  - Walking a folder takes `.xml` only in `res/values*` and never under `build`, whose merged
    values hold every library's strings; a values file without text (colours, themes) is no
    document.
  - Checked on `../unhook/app/src/main/res`: 309 of 313 strings read, the other 4 only
    placeholders (`"%1$s: %2$s"`); lines checked by hand; 13 long sentences. And `../amplify`.
    No real `.arb` exists in our projects (shapecut uses Flutter without one), so it is checked
    on fixtures in the gen_l10n format. Dropping the `@` filter, the comment blanking or the
    `build` skip each turned tests red. The site's and personal-crm's results are unchanged.

- **2026-11-17 · Step 4: a baseline and GitHub annotations, no new dependency.**
  - `--write-baseline` writes `leesbaar.baseline.json` (next to the config, else in the current
    folder; `--baseline file` for another), and a run that finds it hides the findings it lists,
    so `--strict` and `"fail"` fail on new ones only. A finding is matched by file, key, rule and
    text (for a rule finding also its message), never by line or word count: a sentence that
    moves or a new `--max-words` changes nothing, an edited sentence is checked again. Each entry
    absorbs one finding. Entries that match nothing are counted as "not seen in this run (fixed,
    or not checked)", since `--only` also leaves them unseen. Sorted, so a rewrite diffs by line.
  - `--github` prints each finding as a workflow command (`::warning`, or `::error` when the run
    fails), with file, line and a title, escaped as the runner expects. It replaces the finding
    lines, since GitHub shows the commands in the log too. GitHub keeps only 10 warnings and 10
    errors per step as annotations; the baseline is what keeps that number small.
  - `action.yml` is a composite action: it checks for Node 22 or later, installs the one
    production dependency with `pnpm@11.13.1 install --prod --frozen-lockfile`, and runs the
    command with `--github`. Its arguments go through the environment, not into the script, so
    they cannot run as code. `--lint` is not set up there (the Docker image has it).
  - Checked on a copy of `../silentpixel-site/out`: 674 findings written, then 0 shown, then one
    new Dutch sentence reported on its line and failing `--strict`; the action's two steps run by
    hand on a clean copy of the repository did the same. Not yet run by GitHub itself: the
    repository is private, so another repository can use the action only once the organization
    allows access, an owner's setting. Output without a baseline is byte for byte the same as
    before on the site and on `../personal-crm/messages/nl.json`. Matching by file and rule only,
    and dropping the `%` escape, each turned tests red.
  - Then run by GitHub: `.github/workflows/action.yml` uses `./` on a page made in the job, on
    pushes that change the action and by hand. Run 44085756242 installed with pnpm 11.13.1 and
    left a warning and, under `--strict`, an error annotation on `sample/nl/index.html:3`, and
    the strict step failed as it must. The first run failed earlier: `actions/setup-node@v5`
    turns on a pnpm cache by itself when `package.json` names pnpm, and the job has none, so
    `package-manager-cache: false`. A repository that uses the action and names pnpm without
    installing it would meet the same, in its own setup step.

- **2026-11-16 · Step 3 built: alletaal-lint, unreversed.** The owners chose to unreverse it. The
  helper returns 100 minus alletaal-lint's clamped score, which is the LiNT formula itself clamped
  to 0..100, so its coefficients and feature code stay untouched; its engine name says
  "unreversed". Levels use alletaal-lint's thresholds (above 61.5 is level 1).
  - Windows Python read the JSON on stdin in the console's code page and broke on "ë"; the helper
    now reads and writes UTF-8 bytes.
  - On Nearwell's `nl.json`, single labels ("Naam", "Opslaan", "Bewerken") scored 0: the small
    model tags a lone capitalised word as a proper noun, which alletaal-lint leaves out of the
    word frequency. LiNT is a formula for running text, so only sentences of three words or more
    ending in `.`, `!` or `?` are sent. Then Nearwell scores 61.84 (level 1) and the site's
    `dictionaries/nl.ts` 50.93 (level 3).
  - Per-sentence level-4 findings were tried and dropped: 73 on those two files, many fair (long
    lists, dense sentences), but also "Scheid labels met komma's" (tagged a noun) and every
    enumeration (alletaal-lint counts a sentence as one clause). The sentence scores are in
    `--json` only; long sentences already flag the worst.
  - Speed: the helper scored all 3,435 sentences of `../silentpixel-site/out` (33 pages) in 6.5 s,
    about 2 s of it loading the model; the site's 12 Dutch pages take 3 s end to end.
  - Docker: `node:24-trixie-slim` pinned by digest (Debian 13's Python 3.13), the helper's venv,
    production Node dependencies; 1.22 GB. Run with `--network none` it gave the same scores as
    the local helper on the site's Dutch pages and Nearwell. Docker's data lives on G:, so the
    build put nothing on C:. CI does not build it, to save minutes.
  - Tests: a stand-in helper under Node tests the bridge without Python (CI has none); the real
    helper's test runs where it is installed and is skipped, saying so, elsewhere. `node --test`
    now runs `test/*.test.js` only, because it took the stand-in under `test/` for a test and
    hung on its stdin. Putting the reversal back, sending labels to LiNT and letting a helper
    failure through each turned a test red.

- **2026-11-16 · alletaal-lint chosen, and found to score backwards.** The owners chose
  alletaal-lint over asking for LiNT-II permission. Pinned at commit `1d934f37a949` (v1.1.0,
  2026-03-24), installed with `--no-deps` next to spaCy 3.8.18 (2026-10-26), wordfreq 3.1.1 and
  `nl_core_news_sm` 3.8.0 (the small model, which alletaal-lint loads itself), in `.venv` on X:
  (331 MB). Its REST and CLI dependencies stay out: the helper imports only `alletaal_lint.core`.
  `python/leesbaar_lint.py` takes leesbaar's own sentences, parses them in one batch and scores
  them with alletaal-lint's `Sentence` methods; its numbers equal alletaal-lint's own (30.44 and
  49.77 on its README's example).

  Those numbers were wrong way round. The LiNT formula, `3.204 + 15.845 freq - 1.331 dep -
  3.829 content (+ 13.096 concrete)`, already gives higher for easier text: frequent words raise
  it, long dependencies and dense content lower it. alletaal-lint's commit `5eea40d2d16c`
  ("Reversed scoring", 2025-07-01) returns `100 - score`, so "Ik ga naar huis." scores 14.74
  (level 4, very difficult) and "Teneinde de vigerende beleidsregels ... te overleggen." 95.50
  (level 1, easy). Unreversed, ten test sentences rank as a reader would: "Het is koud buiten."
  91.1, "Vul een naam in." 68.1, the Oudegracht sentence 69.6, the middeleeuwen one 50.2, the two
  bureaucratic ones 16.4 and 4.5. Upstream issue #5 (open since 2025-06-23) reports the level
  labels the wrong way round; nothing reports the inverted score. Paused for the owners: use
  alletaal-lint's feature extraction with the formula unreversed in the helper (and say so), or
  another way.

- **2026-11-16 · Step 3 paused on LiNT-II's data licence.** Checked before installing anything,
  on PyPI (`lint-ii`, Jenia Kim; 0.1.4 of 2026-11-09, 0.1.3 of 2026-05-22; Python 3.11 to 3.13)
  and the repository's README (`vanboefer/lint_ii`, "Data and Licensing"). The code is EUPL-1.2,
  as the first research said, but the package bundles data under other terms: word frequencies
  from SUBTLEX-NL (CC BY-NC-SA 4.0; commercial use needs permission from Marc Brysbaert, Ghent
  University) and a noun list partly from the INT's Referentiebestand Nederlands (non-commercial;
  the INT is to be asked). The README says the score was fitted on exactly these files, so
  LiNT-II cannot currently be used commercially without permission from both rights holders.
  Running it on SilentPixel's own or clients' sites is commercial use, and a Docker image with it
  inside would redistribute the data. The first research (below) read only the code licence.

  The alternatives, checked the same day:
  - alletaal-lint (City of Amsterdam, EUPL-1.2, last push 2026-05-01, not on PyPI): an
    approximation that takes word frequency from `wordfreq` and leaves out the concrete-noun
    feature, so its scores are not comparable to LiNT's. `wordfreq` (Robyn Speer; Apache-2.0
    code, data CC BY-SA 4.0; frozen since 2024) carries SUBTLEX-NL with Brysbaert's written
    permission for any purpose, on condition of credit, per its README.
  - spaCy's `nl_core_news_lg`, which either one needs: CC BY-SA 4.0 (its 3.8.0 model metadata).
  - Asking both rights holders for permission, then building on LiNT-II as planned.
  - Leaving step 3 out: Flesch-Douma stays the Dutch score.

- **2026-11-16 · Step 2: rule checks and the config file.** Built without a new dependency.
  - The starter lists (`src/lists.js`) were written here from the advice Dutch B1 guidance and the
    US plainlanguage.gov word list share, in our own words: about 40 Dutch and 25 English words
    that are rarely right in an interface. No list was copied, so none has a licence to follow.
  - Matching is by whole word, with phrases and a final `*` for verb forms and compounds, because
    substring matching would find "doch" in "dochter". Explicit forms where a prefix would
    overreach ("assist", not `assist*`, which would take "assistant").
  - Error messages are strings under an error key (`errors`, `error`, `fout`, `failed`,
    `...Error`). One passes when a sentence opens with a command, or a rule word ("hooguit",
    "up to", "opnieuw") appears anywhere. The first version took commands anywhere, and on
    Nearwell's `nl.json` let "er staat een aanhalingsteken open" pass as if "open" were a command;
    with commands only at a sentence's start, Dutch and English flag the same eight keys, each a
    message that really gives no next step ("Dit is te lang.", "There is nobody in this file.").
  - All rule findings warn, like long sentences: the site's terms pages need "terminate", and a
    project drops a starter word with `null` in `words`.
  - The config is validated field by field and an unknown field is an error, so a typo
    ("maxWord") cannot silently turn a check off. Command line options win over it.

  Checked on 2026-11-16: on `../silentpixel-site/out` still 638 long sentences (unchanged), plus
  36 hard-word findings, mostly in `terms.html` and `saas-terms.html`; on Nearwell, eight error
  messages per language, and with a trial config (`address: "u"`, a glossary, `ignoreKeys`) the
  address, glossary and ignore findings as expected. Breaking the `*` match, the address list, the
  start-of-sentence rule, the unknown-field check and `ignoreKeys` each turned a test red.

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

## ✅ Done history

Finished work rolled off the board, oldest first.

- Step 1: HTML, JSON and module readers, sentence length, Flesch-Douma and Flesch, 22 tests (2026-11-16).
- Types checked with `tsc` over the JavaScript (2026-11-16).
- Step 2: config file, hard words, glossary, je or u, error messages, 32 tests (2026-11-16).
- Step 3: `--lint`, a Dutch LiNT score via alletaal-lint, unreversed; Docker image (2026-11-16).
- Step 4: `--write-baseline`, `--github` annotations and `action.yml`, 41 tests (2026-11-17).
- Step 5, first part: Flutter `.arb` and Android `strings.xml` readers, 47 tests (2026-11-17).
- Step 5, second part: iOS `.xcstrings` and gettext `.po` readers, 52 tests (2026-11-17).
- Step 5 done: Markdown and MDX, matching the built site sentence for sentence, 57 tests (2026-11-17).
- The action run by GitHub on a sample page, `action.yml` workflow (2026-11-17).
- The action reachable from the organization's repositories: Actions access set by an owner (2026-11-17).
- silentpixel-site's CI runs the action on `out/` with a 674-finding baseline; `check:reading` gone (2026-11-17).
- README rewritten for strangers: why, install from a clone, real sample output, privacy (2026-11-17).
- MIT licence: `LICENSE`, `package.json`, README (2026-11-17).
- Hint for Dutch "ze"/"haar" for a thing: 38 of 38 right on the site's old text, 59 tests (2026-11-19).
- Opt-in hint for the Dutch passive: 120 of 120 right on the site, 60 tests (2026-11-19).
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
- Language files that match: keys, placeholders, untranslated, too long; 83 tests (2026-11-20).
- A part of a page with its own `lang` is read as that language; `<br>` is a space (2026-11-20).
- Rare words under `--lint`, from the helper's wordfreq: 67 on the site and Nearwell, 88 tests (2026-11-20).
- v0.1.0 released (tag on `main`); in CI on the site, Nearwell, unhook and amplify (2026-11-20).
- Copy modules with several languages and glob paths: Battery Passport's 74 files, 95 tests (2026-11-20).
