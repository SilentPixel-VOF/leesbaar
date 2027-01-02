// Typography slips a reader sees but a spelling check does not: a straight quote among curly ones,
// two full stops, a space before a comma, two spaces, "13.00 uur" beside "13:00". Each is a hint.
// The list is ../roadtrip's own test for its messages (2026-12-27), where one screen had shown
// "13.00" beside "13:00" and straight apostrophes beside curly ones.
//
// A straight quote and a time with a full stop can be a project's choice, so those two are read
// over the whole run: a hint only where most of the run's texts in that language do it the other
// way. The rest is never meant. Dutch, English and German only: French puts a space before "?".

/** @typedef {import('./rules.js').Issue} Issue */
/**
 * @typedef {{ lang: string, text: string, doubleSpace?: boolean, markdown?: boolean, page?: boolean,
 *   place: { line: number, key: string | null }, issues: object[] }} Typeset
 */

const LANGS = new Set(['nl', 'en', 'de']);

/** A straight quote that touches a letter: not 27" or 5'. */
const STRAIGHT = /\p{L}'\p{L}|(?<![^\s([])["']\p{L}|\p{L}[.,!?]?["'](?=[\s.,;:!?)\]]|$)/u;
/** The same, with the whole word around it to show. */
const STRAIGHT_WORD = new RegExp(`\\S*(?:${STRAIGHT.source})\\S*`, 'u');
const CURLY = /[‘’“”„]/;

/** A time by what stands beside it, so a price (12.50) or a version (1.10) is not one. */
const HOUR = '(?:[01]?\\d|2[0-3])';
const time = (/** @type {string} */ mark) =>
  new RegExp(
    `(?<![\\d.:])${HOUR}${mark}[0-5]\\d(?=\\s?(?:uur|u|Uhr|am|pm|a\\.m|p\\.m)(?!\\p{L}))|` +
      `(?<=(?<!\\p{L})(?:[Oo]m|[Vv]anaf|[Tt]ot|[Aa]t|[Ff]rom|[Uu]ntil|[Uu]m|[Aa]b|[Bb]is)\\s)${HOUR}${mark}[0-5]\\d(?=[.,;!?)]?(?:\\s*$|\\s+\\p{Lu}))`,
    'u',
  );
const DOT_TIME = time('\\.');
const COLON_TIME = /(?<![\d:])(?:[01]?\d|2[0-3]):[0-5]\d(?![\d:])/;

/** Never meant, whatever the project's style. A path ("../src") is not two full stops. */
const ALWAYS = [
  {
    re: /\S*[\p{L}\d)]\.\.(?![./\\])/u,
    say: 'ends in two full stops: keep one',
  },
  {
    // Not a mark that is named itself: "letters, digits and . _ -" (Battery Passport).
    re: /(?<!\S)(?!(?:and|or|en|of|und|oder) )\S*\p{L} [.,;:!?](?=\s*$|\s+[\p{L}\d])/u,
    say: 'has a space before the punctuation: remove it',
    // In a page or Markdown an icon or a tag left out of the text leaves such a space ("in <b>,").
    strings: true,
  },
];

const hint = (/** @type {string} */ message) => ({ rule: 'typography', message, hint: true });

/**
 * The slips in one text that need no other text to judge.
 * @param {string} text @param {string} lang @param {boolean} [page] from a page or Markdown
 * @returns {Issue[]}
 */
export function typographyIssues(text, lang, page = false) {
  if (!LANGS.has(lang)) return [];
  return ALWAYS.flatMap(({ re, say, strings }) => {
    const hit = strings && page ? null : text.match(re);
    return hit ? [hint(`"${hit[0]}" ${say}`)] : [];
  });
}

/**
 * Adds the typography hints to the documents the texts are in.
 * Markdown's quotes are left alone: a renderer often makes them curly.
 * @param {Typeset[]} texts
 */
export function addTypographyIssues(texts) {
  for (const lang of new Set(texts.map((t) => t.lang))) {
    if (!LANGS.has(lang)) continue;
    const own = texts.filter((t) => t.lang === lang);
    const most = (/** @type {RegExp} */ a, /** @type {RegExp} */ b, list = own) =>
      list.filter((t) => a.test(t.text)).length > list.filter((t) => b.test(t.text)).length;
    const curly = most(
      CURLY,
      STRAIGHT,
      own.filter((t) => !t.markdown),
    );
    const colons = most(COLON_TIME, DOT_TIME);
    for (const { text, doubleSpace, markdown, page, place, issues } of own) {
      const found = typographyIssues(text, lang, page);
      if (doubleSpace) found.push(hint('two spaces in a row: keep one'));
      const straight = curly && !markdown && text.match(STRAIGHT_WORD);
      if (straight)
        found.push(
          hint(
            `a straight quote (${straight[0].trim()}) where most texts have curly ones: use ’, “ or ”`,
          ),
        );
      const dotted = colons && text.match(DOT_TIME);
      if (dotted)
        found.push(
          hint(`"${dotted[0]}" where most times have a colon: ${dotted[0].replace('.', ':')}`),
        );
      for (const issue of found) issues.push({ ...issue, ...place, text });
    }
  }
}
