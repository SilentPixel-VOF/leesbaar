// Sentences, words, syllables and the three reading ease formulas. Everything here works on plain
// text; the readers in html.js and strings.js turn files into that text.
//
// All three run 0 to 100, higher is easier. Flesch (English), Flesch-Douma (its Dutch adaptation)
// and Flesch-Amstad (its German one) only differ in their weights, which is why Dutch and German
// are never scored with the English one: their words are longer, so the English weights call
// ordinary compounds ("medicijnen", "Mautgebühren") hard.
// The syllable count is an estimate (vowel groups), as every automated scan's is, so a score is a
// trend between versions of a text, not a grade.

/**
 * German full stops that end no sentence: an abbreviation ("z. B. Paris", "ca. Mittag", "Nr. 5")
 * or an ordinal ("am 1. Januar"), which German writes with a full stop and before a noun, so a
 * capital follows. "usw." and "etc." are left out: they often do end a sentence.
 */
const GERMAN_NO_END =
  /(?:^|[\s(])(?:[\p{L}]|bzw|ca|Nr|vgl|ggf|inkl|evtl|sog|Str|Tel|Dr|Hr|Fr|Mio|Mrd|Std|Min|Abs|Bd)\.$|\d\.$/u;

/**
 * Splits a block into sentences: first on line breaks (so `<br>` or multi-line blocks without
 * ending punctuation do not merge into one sentence), then at . ! ? … (and any closing quotes
 * after it, as in „Klaar?”) followed by a space and a capital, digit, opening quote (the Dutch „
 * too) or a placeholder ("{app} remembers"). German: not after an abbreviation or ordinal
 * (GERMAN_NO_END).
 * @param {string} block @param {string} [lang]
 */
export function sentences(block, lang) {
  /** @type {string[]} */
  const out = [];
  for (const line of String(block ?? '').split(/\r?\n+/)) {
    const parts = line
      .split(/(?<=[.!?…][”’"'\)\]]*)\s+(?=[\p{Lu}\d‘“„"'({])/u)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lang !== 'de') {
      out.push(...parts);
      continue;
    }
    /** @type {string[]} */
    const joined = [];
    for (const part of parts) {
      const last = joined.length - 1;
      if (last >= 0 && GERMAN_NO_END.test(joined[last])) joined[last] += ` ${part}`;
      else joined.push(part);
    }
    out.push(...joined);
  }
  return out;
}

/** The words of a sentence: whitespace-separated tokens with at least one letter or digit. */
export function words(sentence) {
  return sentence.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));
}

const VOWELS = 'aeiouyáéíóúàèâêîôûëïöüä';

/**
 * Syllables by vowel groups. Dutch: a trema starts a new syllable ("ideeën", "geïnteresseerd").
 * German: an umlaut is a vowel of its own ("Gebühren"), and a final "e" is spoken ("Seite").
 * English: a final silent "e" does not count ("make"), though "-le" does ("table").
 */
export function syllables(word, lang) {
  let w = word.toLowerCase().replace(/[^\p{L}]/gu, '');
  if (!w) return 0;
  if (lang === 'nl') w = w.replace(/([aeiouyáéíóúàèâêîôû])([ëïöü])/g, '$1-$2');
  else if (lang === 'de') {
    // Spoken as written: no silent letters to drop.
  } else if (w.length > 2 && /[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w)) w = w.slice(0, -1);
  const groups = w.match(new RegExp(`[${VOWELS}]+`, 'g'));
  return Math.max(1, groups ? groups.length : 0);
}

/**
 * The formula used for a language: Flesch-Douma for Dutch, Flesch-Amstad for German, Flesch for
 * English, or null for any other language so unsupported languages are never mis-scored as English.
 * @param {string} lang
 * @returns {'Flesch-Douma' | 'Flesch-Amstad' | 'Flesch' | null}
 */
export function formulaName(lang) {
  const code = langCode(lang);
  if (code === 'nl') return 'Flesch-Douma';
  if (code === 'de') return 'Flesch-Amstad';
  if (code === 'en') return 'Flesch';
  return null;
}

/**
 * Reading ease of a list of sentences, clamped to 0..100, or null when there are no words or when
 * the language has no formula here (only nl, en and de are scored).
 *   Flesch:        206.835 - 1.015 * words per sentence - 84.6 * syllables per word
 *   Flesch-Douma:  206.835 - 0.93  * words per sentence - 77   * syllables per word
 *   Flesch-Amstad: 180     - 1     * words per sentence - 58.5 * syllables per word
 */
export function readingEase(allSentences, lang) {
  const code = langCode(lang);
  if (code !== 'nl' && code !== 'de' && code !== 'en') return null;
  const allWords = allSentences.flatMap(words);
  if (allWords.length === 0) return null;
  const perSentence = allWords.length / allSentences.length;
  const perWord = allWords.reduce((n, w) => n + syllables(w, code), 0) / allWords.length;
  const score =
    code === 'nl'
      ? 206.835 - 0.93 * perSentence - 77 * perWord
      : code === 'de'
        ? 180 - perSentence - 58.5 * perWord
        : 206.835 - 1.015 * perSentence - 84.6 * perWord;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** The language code a lang attribute or file name stands for: "nl-NL" and "nl" both give "nl". */
export function langCode(value) {
  return (value || '').toLowerCase().split(/[-_]/)[0];
}
