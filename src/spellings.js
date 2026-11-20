// One word for one idea (HAN 18): the same word spelled two ways in one run, "e-mail" on one page
// and "email" on the next. Unlike the other rules this one reads across documents, so it collects
// every word first and reports once the run is read.
//
// Variants are words that are the same once hyphens go: "e-mail" and "email", "back-up" and
// "backup". In Dutch also two words beside a hyphenated one ("native app" and "native-app"), since a
// Dutch compound is never split by a space; in English the space is often grammar ("sign in" the
// verb, "sign-in" the noun), so it is left alone. Two words beside one written together ("met een"
// and "meteen") are not a variant, and neither is a prefix ("e-bike" and "bike", "qr-code" and
// "code" are different words): measured on SilentPixel's site, 2026-11-20.

/** A key shorter than this is too short to be sure of ("e-v" and "ev"). */
const MIN_KEY = 5;
/** Files named per form in the message before "and N more". */
const MAX_FILES = 3;

/**
 * The forms in a sentence that could be one spelling of a word: each word with its hyphens, and in
 * Dutch each pair of words without one. The key is the form without hyphens and spaces.
 * @param {string} sentence @param {string} lang @returns {{ form: string, key: string }[]}
 */
export function spellingForms(sentence, lang) {
  const words = sentence
    .toLowerCase()
    .replaceAll(String.fromCharCode(0x2011), '-') // non-breaking hyphen
    .replaceAll(String.fromCharCode(0xad), '') // soft hyphen
    .split(/[^\p{L}\d-]+/u)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => /\p{L}/u.test(w));
  /** @type {{ form: string, key: string }[]} */
  const forms = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    forms.push({ form: word, key: word.replace(/-/g, '') });
    const next = words[i + 1];
    if (lang === 'nl' && next && !word.includes('-') && !next.includes('-'))
      forms.push({ form: `${word} ${next}`, key: word + next });
  }
  return forms;
}

/**
 * @typedef {{ lang: string, form: string, key: string, file: string,
 *   place: { line: number, key: string | null, text: string },
 *   issues: object[] }} Occurrence
 */

/**
 * Groups the run's forms by language and key, and for each word spelled two or more ways, with
 * one of them hyphenated, adds one hint at the first place of its least used spelling. The
 * message names every spelling, how often it is used and the files it is in.
 * @param {Occurrence[]} occurrences
 */
export function addSpellingIssues(occurrences) {
  /** @type {Map<string, Map<string, Occurrence[]>>} */
  const groups = new Map();
  for (const o of occurrences) {
    if (o.key.length < MIN_KEY) continue;
    const id = `${o.lang}:${o.key}`;
    if (!groups.has(id)) groups.set(id, new Map());
    const forms = /** @type {Map<string, Occurrence[]>} */ (groups.get(id));
    if (!forms.has(o.form)) forms.set(o.form, []);
    forms.get(o.form)?.push(o);
  }
  for (const forms of groups.values()) {
    if (forms.size < 2 || ![...forms.keys()].some((f) => f.includes('-'))) continue;
    // Most used first; the hint goes where the least used one first appears.
    const sorted = [...forms.entries()].sort((a, b) => b[1].length - a[1].length);
    const named = sorted.map(([form, list]) => {
      const files = [...new Set(list.map((o) => o.file))];
      const more = files.length > MAX_FILES ? ` and ${files.length - MAX_FILES} more` : '';
      const times = list.length === 1 ? 'once' : `${list.length} times`;
      return `"${form}" ${times} (${files.slice(0, MAX_FILES).join(', ')}${more})`;
    });
    const [, rarest] = sorted[sorted.length - 1];
    const first = rarest[0];
    first.issues.push({
      rule: 'spelling',
      message: `one word spelled ${sorted.length} ways: ${named.join(', ')}; pick one`,
      hint: true,
      ...first.place,
    });
  }
}
