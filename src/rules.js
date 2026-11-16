// The rule checks for short text (step 2): hard words, the glossary, the form of address, and error
// messages that say what to do next. Each works on one sentence, or for error messages on one
// string, and returns findings; index.js says where they came from.
//
// Matching is by word, not by substring, so "doch" is not found in "dochter". A term with several
// words matches them in a row; a final "*" matches any ending (lists.js).

import { ADDRESS, ERROR_KEY, HARD_WORDS, NEXT_STEP } from './lists.js';
import { sentences } from './text.js';

/** @typedef {import('./config.js').Config} Config */
/** @typedef {{ rule: string, message: string }} Issue */

/** A sentence's words in lower case, without the punctuation around them. */
export function tokens(/** @type {string} */ text) {
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
    .filter(Boolean);
}

/** @param {string} part @param {string} word */
const fits = (part, word) =>
  part.endsWith('*') ? word.startsWith(part.slice(0, -1)) : part === word;

/**
 * Where each term occurs in the words: the words as they matched, once per term, in the order they
 * appear.
 * @param {string[]} words @param {string[]} terms
 * @returns {{ term: string, found: string }[]}
 */
export function find(words, terms) {
  const hits = [];
  for (const term of terms) {
    const parts = term.toLowerCase().split(/\s+/);
    for (let i = 0; i + parts.length <= words.length; i++) {
      if (parts.every((p, k) => fits(p, words[i + k]))) {
        hits.push({ term, found: words.slice(i, i + parts.length).join(' '), at: i });
        break;
      }
    }
  }
  return hits.sort((a, b) => a.at - b.at).map(({ term, found }) => ({ term, found }));
}

/**
 * The rules for one language, from the starter lists and the project's config.
 * @param {string} lang @param {Config} config
 */
export function rulesFor(lang, config = {}) {
  /** @type {Record<string, string>} */
  const hard = config.starterWords === false ? {} : { ...HARD_WORDS[lang] };
  for (const [word, plain] of Object.entries(config.words?.[lang] ?? {})) {
    if (plain === null) delete hard[word.toLowerCase()];
    else hard[word.toLowerCase()] = plain;
  }
  /** @type {Record<string, string>} avoided term -> the term to use */
  const glossary = {};
  for (const [use, avoid] of Object.entries(config.glossary?.[lang] ?? {}))
    for (const term of avoid) glossary[term] = use;
  const address = lang === 'nl' && config.address ? config.address : null;
  return {
    hard,
    glossary,
    address,
    avoidAddress: address ? ADDRESS[address === 'je' ? 'u' : 'je'] : [],
    nextStep: config.errorMessages === false ? null : (NEXT_STEP[lang] ?? null),
  };
}

/** @typedef {ReturnType<typeof rulesFor>} Rules */

/**
 * Hard words, glossary and address in one sentence.
 * @param {string} sentence @param {Rules} rules @returns {Issue[]}
 */
export function sentenceIssues(sentence, rules) {
  const words = tokens(sentence);
  const issues = [];
  for (const { term, found } of find(words, Object.keys(rules.hard)))
    issues.push({
      rule: 'hard-word',
      message: `"${found}" has a plainer word: ${rules.hard[term]}`,
    });
  for (const { term, found } of find(words, Object.keys(rules.glossary)))
    issues.push({
      rule: 'glossary',
      message: `"${found}": the glossary says "${rules.glossary[term]}"`,
    });
  const other = find(words, rules.avoidAddress);
  if (other.length > 0)
    issues.push({
      rule: 'address',
      message: `"${other.map((h) => h.found).join('", "')}" where the project says "${rules.address}"`,
    });
  return issues;
}

/** Whether a string's key marks it as an error message: one part is "errors", "fout", "...Error". */
export function isErrorKey(/** @type {string | null} */ key) {
  return !!key && key.split('.').some((part) => ERROR_KEY.test(part));
}

/**
 * An error message that names no next step: no verb a reader acts on and no rule to meet.
 * @param {string} text @param {Rules} rules @returns {Issue | null}
 */
export function errorIssue(text, rules) {
  if (!rules.nextStep) return null;
  const { verbs, words } = rules.nextStep;
  if (find(tokens(text), words).length > 0) return null;
  // A command opens its sentence: "Kies een andere." after "Die foto is te groot." counts.
  if (sentences(text).some((s) => find(tokens(s).slice(0, 1), verbs).length > 0)) return null;
  return { rule: 'error-message', message: 'error message does not say what to do next' };
}
