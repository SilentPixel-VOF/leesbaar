// Title Case In Headings: every word capitalised, where Dutch never does it and English house
// style mostly does not. Wikipedia's "Signs of AI writing" lists it among the marks of model text
// (decision log 2026-12-07). A hint: a name is capitalised too, and English title case can be a
// house style.
//
// Like the spellings check this reads across a run: it collects headings and names first and
// reports once the run is read. A name is a word the run capitalises in the middle of an ordinary
// sentence ("the E-Bike Battery Passport keeps..."), so "E-Bike Battery Passport" as a heading is
// a name, not title case: on SilentPixel's site 8 of 10 headings in title case were that name.
//
// A heading is a page's or a Markdown file's h1 to h6, or a string whose key ends in title,
// heading, header or headline. It is in title case when at least two of its words after the first
// count and all of them start with a capital. Small words (of, and, the; de, het, van) are left
// out, as title case leaves them lower case, and so are names, abbreviations and numbers. Dutch
// reports every heading in title case; English only where the run's other English headings are
// mostly in sentence case, so a project with a title-case house style is left alone.

/** Words title case leaves in lower case, in English and Dutch. */
const SMALL = new Set(
  (
    'a an the and or but nor for of to in on at by with from as vs via into onto per up off out ' +
    'over is are be its your our de het een en of van voor in op aan met bij uit naar om tot te ' +
    'door over als je jouw uw'
  ).split(' '),
);

/** A key whose last part says the string is a heading: `settings.title`, `pageTitle`. */
const HEADING_KEY = /(?:title|heading|header|headline)$/i;

/** @param {string | null | undefined} key */
export const isHeadingKey = (key) => !!key && HEADING_KEY.test(key.split(/[._]/).pop() ?? '');

/** A text's words, without the punctuation around them, that start with a letter. */
const wordsOf = (/** @type {string} */ text) =>
  text
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
    .filter((w) => /^\p{L}/u.test(w));

const isCapital = (/** @type {string} */ w) => /^\p{Lu}/u.test(w);
/** An abbreviation ("API", "UI/UX"): no lower-case letter at all. */
const isAbbreviation = (/** @type {string} */ w) => !/\p{Ll}/u.test(w);

/**
 * The words a sentence capitalises after its first: names, as the run writes them.
 * @param {string} sentence @returns {string[]} lower case
 */
export function nameWords(sentence) {
  return wordsOf(sentence)
    .slice(1)
    .filter((w) => isCapital(w) && !isAbbreviation(w))
    .map((w) => w.toLowerCase());
}

/**
 * Whether a heading is in title case, in sentence case, or too short to tell.
 * @param {string} text @param {Set<string>} [names] lower-case words the run writes as names
 * @returns {'title' | 'sentence' | null}
 */
export function caseStyle(text, names = new Set()) {
  const counted = wordsOf(text)
    .slice(1)
    .filter(
      (w) =>
        !SMALL.has(w.toLowerCase()) &&
        !isAbbreviation(w) &&
        !/\d/.test(w) &&
        !names.has(w.toLowerCase()),
    );
  if (counted.length < 2) return null;
  return counted.every(isCapital) ? 'title' : 'sentence';
}

/**
 * @typedef {{ lang: string, text: string, line: number, key: string | null,
 *   issues: object[] }} Heading
 */

/**
 * Adds a hint to each heading in title case, to the issues of the document it came from.
 * @param {Heading[]} headings @param {Map<string, Set<string>>} names per language
 */
export function addTitleCaseIssues(headings, names) {
  /** @type {Map<string, { heading: Heading, style: 'title' | 'sentence' | null }[]>} */
  const byLang = new Map();
  for (const heading of headings) {
    const style = caseStyle(heading.text, names.get(heading.lang));
    const list = byLang.get(heading.lang) ?? [];
    list.push({ heading, style });
    byLang.set(heading.lang, list);
  }
  for (const [lang, list] of byLang) {
    const title = list.filter((h) => h.style === 'title');
    const sentence = list.filter((h) => h.style === 'sentence').length;
    if (title.length === 0) continue;
    // English title case is a house style where most headings use it.
    if (lang !== 'nl' && sentence <= title.length) continue;
    for (const { heading } of title)
      heading.issues.push({
        rule: 'title-case',
        message:
          lang === 'nl'
            ? 'heading in title case: Dutch capitalises only the first word and names'
            : `heading in title case, where ${sentence} other headings use sentence case: capitalise only the first word and names`,
        hint: true,
        line: heading.line,
        key: heading.key,
        text: heading.text,
      });
  }
}
