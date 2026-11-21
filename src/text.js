// Sentences, words, syllables and the two reading ease formulas. Everything here works on plain
// text; the readers in html.js and strings.js turn files into that text.
//
// Both formulas run 0 to 100, higher is easier. Flesch (English) and Flesch-Douma (its Dutch
// adaptation) only differ in their weights, which is why Dutch is never scored with the English
// one: Dutch words are longer, so the English weights call ordinary compounds ("medicijnen") hard.
// The syllable count is an estimate (vowel groups), as every automated scan's is, so a score is a
// trend between versions of a text, not a grade.

/**
 * Splits a block into sentences: at . ! ? … (and any closing quotes after it, as in „Klaar?”)
 * followed by a space and a capital, digit, opening quote (the Dutch „ too) or a placeholder
 * ("{app} remembers").
 */
export function sentences(block) {
  return block
    .split(/(?<=[.!?…][”’"']*)\s+(?=[\p{Lu}\d‘“„"'({])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The words of a sentence: whitespace-separated tokens with at least one letter or digit. */
export function words(sentence) {
  return sentence.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));
}

const VOWELS = 'aeiouyáéíóúàèâêîôûëïöü';

/**
 * Syllables by vowel groups. Dutch: a trema starts a new syllable ("ideeën", "geïnteresseerd").
 * English: a final silent "e" does not count ("make"), though "-le" does ("table").
 */
export function syllables(word, lang) {
  let w = word.toLowerCase().replace(/[^\p{L}]/gu, '');
  if (!w) return 0;
  if (lang === 'nl') w = w.replace(/([aeiouyáéíóúàèâêîôû])([ëïöü])/g, '$1-$2');
  else if (w.length > 2 && /[^aeiouy]e$/.test(w) && !/le$/.test(w)) w = w.slice(0, -1);
  const groups = w.match(new RegExp(`[${VOWELS}]+`, 'g'));
  return Math.max(1, groups ? groups.length : 0);
}

/** The formula used for a language: Flesch-Douma for Dutch, Flesch for everything else. */
export function formulaName(lang) {
  return lang === 'nl' ? 'Flesch-Douma' : 'Flesch';
}

/**
 * Reading ease of a list of sentences, clamped to 0..100, or null when there are no words.
 *   Flesch:       206.835 - 1.015 * words per sentence - 84.6 * syllables per word
 *   Flesch-Douma: 206.835 - 0.93  * words per sentence - 77   * syllables per word
 */
export function readingEase(allSentences, lang) {
  const allWords = allSentences.flatMap(words);
  if (allWords.length === 0) return null;
  const perSentence = allWords.length / allSentences.length;
  const perWord = allWords.reduce((n, w) => n + syllables(w, lang), 0) / allWords.length;
  const score =
    lang === 'nl'
      ? 206.835 - 0.93 * perSentence - 77 * perWord
      : 206.835 - 1.015 * perSentence - 84.6 * perWord;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** The language code a lang attribute or file name stands for: "nl-NL" and "nl" both give "nl". */
export function langCode(value) {
  return (value || '').toLowerCase().split(/[-_]/)[0];
}
