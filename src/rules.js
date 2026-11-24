// The rule checks for short text (step 2): hard words, the glossary, the form of address, and error
// messages that say what to do next. Each works on one sentence, or for error messages on one
// string, and returns findings; index.js says where they came from.
//
// Matching is by word, not by substring, so "doch" is not found in "dochter". A term with several
// words matches them in a row; a final "*" matches any ending (lists.js).

import {
  ADDRESS,
  CONTRAST,
  DOUBLE_NEGATIVE,
  ERROR_KEY,
  HARD_WORDS,
  KNOWN_ABBREVIATIONS,
  LIST_WORDS,
  NEXT_STEP,
  NOMINAL,
  VAGUE_LINKS,
  PASSIVE,
  PRONOUN,
  QUESTION_WORDS,
} from './lists.js';
import { sentences } from './text.js';

/** @typedef {import('./config.js').Config} Config */
/** @typedef {{ rule: string, message: string, hint?: boolean }} Issue */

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
    pronouns: lang === 'nl' && config.pronouns !== false,
    passive: lang === 'nl' && config.passive === true,
    nominal: lang === 'nl' && config.nominal !== false,
    linkText: config.linkText !== false,
    doubleNegatives: lang === 'nl' && config.doubleNegatives !== false,
    lists: config.lists === false ? null : (LIST_WORDS[lang] ?? null),
    questionLists: config.questionLists === false ? null : (QUESTION_WORDS[lang] ?? null),
    contrast: config.contrast === false ? null : (CONTRAST[lang] ?? null),
    abbreviations:
      config.abbreviations === false
        ? null
        : new Set([...KNOWN_ABBREVIATIONS, ...(config.abbreviations ?? [])]),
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
  if (rules.pronouns) issues.push(...pronounIssues(sentence));
  if (rules.passive) issues.push(...passiveIssues(sentence));
  if (rules.nominal) issues.push(...nominalIssues(sentence));
  if (rules.doubleNegatives) issues.push(...doubleNegativeIssues(sentence));
  const list = listIssue(sentence, rules);
  if (list) issues.push(list);
  const questions = questionListIssue(sentence, rules);
  if (questions) issues.push(questions);
  const contrast = contrastIssue(sentence, rules);
  if (contrast) issues.push(contrast);
  return issues;
}

/**
 * "Not just X, but Y", "more than just", "niet alleen X, maar Y": a contrast set up against
 * something nobody claimed, a habit of text a language model wrote. A hint: "Write down why, not
 * just what" can be the point of a sentence. "contrast": false turns it off.
 * @param {string} sentence @param {Rules} rules @returns {Issue | null}
 */
export function contrastIssue(sentence, rules) {
  const patterns = rules.contrast;
  if (!patterns) return null;
  const hit = patterns.map((re) => sentence.match(re)).find(Boolean);
  if (!hit) return null;
  return {
    rule: 'contrast',
    message: `"${hit[0].trim()}" sets up a contrast nobody asked for: say the point directly`,
    hint: true,
  };
}

const bare = (/** @type {string} */ w) =>
  w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '').toLowerCase();

/**
 * A list of questions where a statement belongs: "How invoices are numbered and what they say.",
 * "What you charged, what you can reclaim, what you owe.", "Privacy lessons: who sees what, what
 * leaves the system, and where data lives." The sentence, or the part after its first colon,
 * opens with a question word, and a second one opens a clause after a comma or "and". It names
 * what a page covers instead of saying anything about it, and readers now take it as text a
 * language model wrote. A real question (ending in "?") passes. A finding, not a hint: write the
 * fact itself, or drop the line. A list of the data a privacy statement covers can be such a list
 * on purpose; the baseline keeps it. "questionLists": false turns it off.
 * @param {string} sentence @param {Rules} rules @returns {Issue | null}
 */
export function questionListIssue(sentence, rules) {
  const words = rules.questionLists;
  if (!words || /\?\s*["'’”)]*\s*$/.test(sentence)) return null;
  // The parts before and after a colon count apart: "What stays is a record: the address and
  // whether it arrived" opens with a question word but lists nothing.
  for (const part of sentence.split(/:\s+/)) {
    const raw = part.split(/\s+/).filter(Boolean);
    const first = bare(raw[0] ?? '');
    if (!words.start.includes(first)) continue;
    // "Hoe lager, hoe meer": a comparison, not two questions.
    if (words.comparative && /er$/.test(bare(raw[1] ?? ''))) continue;
    // A clause after the first comma that opens with no question word makes the first one a
    // subordinate clause, not an item: "When you join, it receives...", "Wie erop tikt, opent...".
    const comma = raw.findIndex((w) => /,$/.test(w));
    if (comma >= 0) {
      let next = bare(raw[comma + 1] ?? '');
      if (words.joiners.includes(next)) next = bare(raw[comma + 2] ?? '');
      if (!words.start.includes(next) && !words.joined.includes(next)) continue;
    }
    const found = [first];
    for (let i = 1; i < raw.length; i++) {
      const w = bare(raw[i]);
      if (!words.joined.includes(w)) continue;
      const before = raw[i - 1];
      if (/,$/.test(before) || words.joiners.includes(bare(before))) found.push(w);
    }
    if (found.length >= 2)
      return {
        rule: 'question-list',
        message: `a list of questions ("${found[0]} ..., ${found[1]} ...") where a statement belongs: say the fact itself`,
      };
  }
  return null;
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

const SET = Object.fromEntries(
  Object.entries(PRONOUN).map(([k, v]) => [k, Array.isArray(v) ? new Set(v) : v]),
);
const has = (/** @type {string} */ list, /** @type {string} */ w) =>
  /** @type {Set<string>} */ (SET[list]).has(w);

/** A finite singular verb: one on the list, or a word ending in -t that is not a known non-verb. */
function singular(/** @type {string} */ w) {
  if (has('singular', w)) return true;
  if (has('notVerb', w) || w.length < 4 || !w.endsWith('t')) return false;
  if (w.endsWith('dt')) return true;
  return has('verbAfterAll', w) || !PRONOUN.notVerbEnding.test(w);
}
/** A plural verb or an infinitive: "zijn", "werken", "vergelijken". */
const plural = (/** @type {string} */ w) => has('plural', w) || (w.length >= 4 && w.endsWith('en'));

/** Punctuation that ends a clause, before any closing quote: , ; : . ! ? ) ] the dashes, an ellipsis. */
const CLAUSE_END = /[,;:.!?)\]\u2013\u2014\u2026]["'”’)]*$/u;

/**
 * A sentence's words with where a clause ends: after a comma, colon, full stop, dash or bracket.
 * @returns {{ word: string, raw: string, end: boolean }[]}
 */
function clauseWords(/** @type {string} */ sentence) {
  /** @type {{ word: string, raw: string, end: boolean }[]} */
  const out = [];
  for (const raw of sentence.split(/\s+/)) {
    const word = raw.toLowerCase().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '');
    // A lone dash, or a word opening a bracket, ends the clause before it.
    const last = out.at(-1);
    if (last && (!word || /^[([]/.test(raw))) last.end = true;
    if (word) out.push({ word, raw, end: CLAUSE_END.test(raw) });
  }
  const last = out.at(-1);
  if (last) last.end = true;
  return out;
}

/**
 * "ze" or "haar" for a thing: English "it" translated word for word. Natural Dutch says "die",
 * "het", "hem" or the noun. A hint, not an error: "ze" for one woman is right, and the check cannot
 * tell her from a thing (README, "Ze or haar for a thing").
 *
 * "ze" is flagged with a finite singular verb in its clause ("de regels die ze volgt", "dan kan ze
 * wachten"), never with a plural one ("als ze verschillen"). It is left alone as an object: after
 * a subject ("als je ze kent", "als de gebruiker ze ziet") or after a verb that has a subject of its
 * own ("het kan ze niet schelen", "wie onderhoudt ze?"). "haar" is flagged as an object: at the end
 * of a clause ("accepteert haar."), before "te", a determiner, an adverb or a preposition, or
 * before a verb; before a noun it is possessive and left alone.
 * @param {string} sentence @returns {Issue[]}
 */
export function pronounIssues(sentence) {
  const ws = clauseWords(sentence);
  const issues = [];
  const startsClause = (/** @type {number} */ i) => i === 0 || ws[i - 1].end;
  for (let i = 0; i < ws.length; i++) {
    const { word } = ws[i];
    if (word === 'ze') {
      const verb = zeVerb(ws, i, startsClause);
      if (verb)
        issues.push({
          rule: 'thing-pronoun',
          message: `"${verb}": if "ze" stands for a thing, write "die", "het" or the noun`,
          hint: true,
        });
    } else if (word === 'haar' && haarPossessive(ws, i, startsClause)) {
      issues.push({
        rule: 'thing-pronoun',
        message: `"haar ${ws[i + 1].word}": if "haar" stands for a thing, write "zijn"`,
        hint: true,
      });
    } else if (
      word === 'haar' &&
      (haarIsObject(ws, i) || haarBeforeInfinitive(ws, i, startsClause))
    ) {
      const next = ws[i].end ? '' : ` ${ws[i + 1].word}`;
      issues.push({
        rule: 'thing-pronoun',
        message: `"haar${next}": if "haar" stands for a thing, write "hem", "die", "het" or the noun`,
        hint: true,
      });
    }
  }
  return issues;
}

/**
 * The words of "ze" with its singular verb ("ze volgt", "kan ze"), or null.
 * @param {{ word: string, raw: string, end: boolean }[]} ws @param {number} i
 * @param {(i: number) => boolean} startsClause
 */
function zeVerb(ws, i, startsClause) {
  if (!startsClause(i)) {
    const prev = ws[i - 1].word;
    if (has('subjects', prev)) return null;
    // A verb before "ze": "ze" is its subject only where the clause starts with the verb or an
    // inverting word ("dan kan ze", "waarom legt ze"); otherwise the verb has its own subject.
    if (plural(prev)) return null;
    if (singular(prev)) {
      const opens = startsClause(i - 1) || has('inverters', ws[i - 2].word);
      return opens ? `${prev} ze` : null;
    }
    // A noun phrase or a name before "ze" is the subject: "als de gebruiker ze ziet", "waar de
    // volgende ontwikkelaar ze vindt". A joining word before "ze" opens a clause instead ("de
    // regels die ze volgt", "waarom ze nodig was").
    if (!has('joiners', prev) && !/^(waar|daar)/.test(prev))
      for (let k = i - 2; k >= Math.max(0, i - 3) && !ws[k].end; k--)
        if (has('determiners', ws[k].word)) return null;
    if (/^\p{Lu}/u.test(ws[i - 1].raw) && !startsClause(i - 1)) return null;
    // After a singular noun "die" may be the subject and "ze" the object ("de zorg die ze
    // betrouwbaar houdt"); after a plural one it cannot be ("de regels die ze volgt").
    if (prev === 'die' && i >= 2 && !/(en|s)$/.test(ws[i - 2].word)) return null;
  }
  // The first verb after "ze" in its clause, within a few words.
  for (let k = i + 1; k < ws.length && k <= i + 7 && !ws[k - 1].end; k++) {
    const w = ws[k].word;
    if (plural(w)) return null;
    if (singular(w)) return k === i + 1 ? `ze ${w}` : `ze ... ${w}`;
    // After a determiner comes a noun ("het product"), unless the clause ends there ("het doet.").
    if (has('determiners', w) && !ws[k].end && k + 1 < ws.length) {
      const next = ws[k + 1];
      if (!next.end && !has('singular', next.word)) k++;
    }
  }
  return null;
}

/**
 * Whether "haar" is an object (a pronoun) rather than a possessive before a noun.
 * @param {{ word: string, raw: string, end: boolean }[]} ws @param {number} i
 */
function haarIsObject(ws, i) {
  // "hem of haar", "hij of haar": a person, whoever it is.
  if (i >= 2 && ws[i - 1].word === 'of' && ['hem', 'hij', 'zijn'].includes(ws[i - 2].word))
    return false;
  if (ws[i].end) return true;
  const next = ws[i + 1];
  const w = next.word;
  if (w === 'te' || has('adverbs', w) || has('singular', w)) return true;
  if (has('determiners', w) || ['die', 'dit', 'dat', 'elke', 'er'].includes(w)) return true;
  // A singular verb that ends the clause: "voordat je haar volgt.", "de ondernemer haar kiest."
  // Not a word in -en: "in haar logboeken," is as likely a plural noun as a verb.
  return next.end && (singular(w) || /^ge\p{L}+[dt]$/u.test(w));
}

/**
 * "Haar" opening a clause before an infinitive that is the subject: "Haar opslaan zou een
 * tweede kopie maken." An infinitive as subject takes a singular verb, a plural noun a plural
 * one ("Haar boeken zijn"), and a singular noun in -en is on a list ("Haar keuken is").
 * @param {{ word: string, raw: string, end: boolean }[]} ws @param {number} i
 * @param {(i: number) => boolean} startsClause
 */
function haarBeforeInfinitive(ws, i, startsClause) {
  if (!startsClause(i) || i + 2 >= ws.length || ws[i].end || ws[i + 1].end) return false;
  const inf = ws[i + 1].word;
  return (
    // "opslaan", "afdoen", "inzien" too, but not "kraan" or "trein".
    ((inf.length >= 5 && inf.endsWith('en')) || (inf.length >= 6 && /(aan|oen|ien)$/.test(inf))) &&
    !has('nounsInEn', inf) &&
    singular(ws[i + 2].word)
  );
}

/**
 * A possessive "haar" whose owner is a thing: the noun phrase opening its clause, then the verb,
 * then "haar" and a noun ("Een functie verdient haar plek"), where Dutch says "zijn". Not after a
 * noun for a person ("De klant verliest haar wachtwoord") or a name.
 * @param {{ word: string, raw: string, end: boolean }[]} ws @param {number} i
 * @param {(i: number) => boolean} startsClause
 */
function haarPossessive(ws, i, startsClause) {
  if (i < 3 || ws[i].end || ws[i - 1].end || ws[i - 2].end || ws[i - 3].end) return false;
  const [det, noun, verb] = [ws[i - 3], ws[i - 2], ws[i - 1]];
  const opens = startsClause(i - 3) || has('joiners', ws[i - 4]?.word ?? '');
  return (
    opens &&
    has('determiners', det.word) &&
    !/^\p{Lu}/u.test(noun.raw) &&
    !has('persons', noun.word) &&
    !has('determiners', noun.word) &&
    // Right after the clause's noun phrase a word in -t is the verb, "-nt" too ("verdient").
    (singular(verb.word) ||
      (verb.word.length >= 4 && verb.word.endsWith('t') && !has('notVerb', verb.word))) &&
    !haarIsObject(ws, i)
  );
}

const WORDEN = new Set(PASSIVE.worden);
const HEBBEN = new Set(PASSIVE.hebben);
/** Determiners that cannot be an object too ("naar ons gemaild", "aan hun gevraagd"). */
const DETERMINERS = new Set(PRONOUN.determiners.filter((w) => !['ons', 'hun', 'zijn'].includes(w)));
const NOT_PARTICIPLE = new Set(PASSIVE.notParticiple);
/** A participle after one of these is a comparison, not a passive: "duurder dan gedacht". */
const COMPARING = new Set(['dan', 'zoals']);
const STRONG = new Set(PASSIVE.strong);
const PARTICLE = `(${PASSIVE.particles.join('|')})?`;
const PARTICIPLE_GE = new RegExp(`^${PARTICLE}ge\\p{L}{2,}(d|t|n)$`, 'u');
const PARTICIPLE_BE = new RegExp(`^${PARTICLE}(be|ver|ont|her|er)\\p{L}{2,}[dt]$`, 'u');

/**
 * A past participle: ge-, also after a separable particle ("opgeslagen", "teruggestuurd", "gedaan")
 * but not inside another word ("eigenaardigheden", "ongemerkt"); or be-, ver-, ont-, her-, er-
 * with -d or -t ("bewaard", "verwijderd", "voorbereid"). Those with -en only from a list
 * ("vergeleken", "ontworpen"): such a word is as often a plural noun ("verenigingen").
 */
function participle(/** @type {string} */ w) {
  if (NOT_PARTICIPLE.has(w) || w.length < 5) return false;
  return STRONG.has(w) || PARTICIPLE_GE.test(w) || PARTICIPLE_BE.test(w);
}

/** A participle at k that belongs to a passive: not after "hebben" or a comparison. */
const passiveAt = (/** @type {{ word: string }[]} */ ws, /** @type {number} */ k) =>
  participle(ws[k].word) &&
  !(k > 0 && (HEBBEN.has(ws[k - 1].word) || COMPARING.has(ws[k - 1].word)));

/**
 * The passive voice in Dutch: a form of "worden" with a past participle in its clause ("Je
 * account wordt verwijderd", "dat het bestand bewaard werd", "kan worden opgeslagen"). It hides
 * who acts, the first thing Dutch plain-language guides ask to fix. A hint, not an error: where
 * the actor does not matter, a passive is the clearer sentence, and Dutch prose has many (one
 * sentence in about twenty on silentpixel-site), so it is opt-in: "passive": true in the config.
 * "Worden" without a participle
 * ("het wordt laat", "je wordt lid") is no passive, and a participle after a form of "hebben" is
 * a perfect tense ("dat je hebt opgeslagen wordt groter").
 * @param {string} sentence @returns {Issue[]}
 */
export function passiveIssues(sentence) {
  const ws = clauseWords(sentence);
  const issues = [];
  for (let i = 0; i < ws.length; i++) {
    if (!WORDEN.has(ws[i].word)) continue;
    let found = null;
    // After "worden" first ("wordt ... verwijderd"), then before it ("verwijderd wordt"). After
    // it, the first participle up to the next "worden" ("wordt geïmporteerd voordat er iets
    // wordt opgeslagen"), but not one right after a determiner: that is an adjective ("wordt een
    // gepubliceerd paspoort nooit bewerkt", "het wordt een opgeslagen bestand").
    for (let k = i + 1; k < ws.length && k <= i + 8 && !ws[k - 1].end && !found; k++) {
      if (WORDEN.has(ws[k].word)) break;
      if (passiveAt(ws, k) && !DETERMINERS.has(ws[k - 1].word))
        found = k === i + 1 ? `${ws[i].word} ${ws[k].word}` : `${ws[i].word} ... ${ws[k].word}`;
    }
    for (let k = i - 1; k >= 0 && k >= i - 4 && !ws[k].end && !found; k--) {
      if (HEBBEN.has(ws[k].word)) break;
      if (passiveAt(ws, k))
        found = k === i - 1 ? `${ws[k].word} ${ws[i].word}` : `${ws[k].word} ... ${ws[i].word}`;
    }
    if (found)
      issues.push({
        rule: 'passive',
        message: `"${found}" is passive: say who does it, if that helps the reader`,
        hint: true,
      });
  }
  return issues;
}

/** A word in capitals: two or more, perhaps a digit, perhaps a plural s ("APIs", "MP3"). */
const CAPITALS = /(?<![\p{L}\d])(\p{Lu}{2,}\d?)s?(?![\p{L}\d]|-\d)/gu;

/**
 * The abbreviations in a sentence, each with whether it is explained right there: "Algemene
 * verordening gegevensbescherming (AVG)" or "AVG (Algemene verordening ...)". Left out: Roman
 * numerals, a Dutch postcode's letters ("3842 LS"), a code ("WW-0148"), and a sentence in
 * capitals for emphasis (half its words or more).
 * @param {string} sentence @returns {{ abbr: string, explained: boolean }[]}
 */
export function abbreviations(sentence) {
  const found = [...sentence.matchAll(CAPITALS)];
  const total = sentence.split(/\s+/).filter(Boolean).length;
  if (found.length >= 3 && found.length * 2 >= total) return [];
  return found
    .filter((m) => !/^[IVXLCDM]+$/.test(m[1]))
    .filter((m) => !/\d{4}\s?$/.test(sentence.slice(0, m.index)))
    .map((m) => ({
      abbr: m[1],
      explained:
        sentence[(m.index ?? 0) - 1] === '(' ||
        /^\s*\(/.test(sentence.slice((m.index ?? 0) + m[0].length)),
    }));
}

/**
 * An abbreviation at its first use in a document with no explanation (HAN's checklist item 16,
 * WCAG 3.1.4). A hint: the reader may know it, and the project can say so in its config. `seen`
 * holds the document's abbreviations so far: only the first use counts.
 * @param {string} sentence @param {Rules} rules @param {Set<string>} seen @returns {Issue[]}
 */
export function abbreviationIssues(sentence, rules, seen) {
  if (!rules.abbreviations) return [];
  const issues = [];
  for (const { abbr, explained } of abbreviations(sentence)) {
    if (seen.has(abbr) || rules.abbreviations.has(abbr)) continue;
    seen.add(abbr);
    if (!explained)
      issues.push({
        rule: 'abbreviation',
        message: `"${abbr}" is not spelled out at its first use: explain it, or list it under "abbreviations" in the config`,
        hint: true,
      });
  }
  return issues;
}

/** The longest item, in words, that still counts as one item of a list. */
const LIST_ITEM_WORDS = 5;
/**
 * The fewest items that make a hint. Four, as HAN 20 has it, gave 208 hints on SilentPixel's
 * site and terms, most of them short lists that read fine ("snel, helder, toegankelijk en
 * betrouwbaar"); five gives the long ones.
 */
const LIST_ITEMS = 5;

/**
 * A list in running text (HAN 20): five or more items joined by commas and a last "en" or "of"
 * ("and", "or") that could be bullets. Items are short parts between commas; a part that opens
 * with a word that starts a clause ("die", "omdat", "which") is a clause, not an item, so commas
 * around a clause do not make a list. A hint: a list of short words often reads fine in a
 * sentence. "lists": false turns it off.
 * @param {string} sentence @param {Rules} rules @returns {Issue | null}
 */
export function listIssue(sentence, rules) {
  const words = rules.lists;
  if (!words) return null;
  const parts = sentence.split(/,\s+/).map((p) => tokens(p));
  const isItem = (/** @type {string[]} */ p) =>
    p.length >= 1 && p.length <= LIST_ITEM_WORDS && !words.clause.includes(p[0]);
  for (let k = 1; k < parts.length; k++) {
    const at = parts[k].findIndex((w) => words.joiners.includes(w));
    if (at < 0 || at > LIST_ITEM_WORDS) continue;
    if (at > 0 && !isItem(parts[k].slice(0, at))) continue;
    let j = k - 1;
    while (j >= 0 && isItem(parts[j])) j--;
    const middle = k - 1 - j;
    if (middle === 0) continue;
    // The part before the run ends in the first item ("Wij bouwen websites, apps, ..."), unless
    // it is a clause ("Als we dat afspreken, ...").
    const lead = j >= 0 && !words.clause.includes(parts[j][0]) ? 1 : 0;
    const items = middle + (at > 0 ? 2 : 1) + lead;
    if (items >= LIST_ITEMS)
      return {
        rule: 'list',
        message: `${items} items in one sentence: a bulleted list may read easier`,
        hint: true,
      };
  }
  return null;
}

const NOMINAL_DET = new Set(NOMINAL.determiners);
const NOMINAL_HET_NOUNS = new Set([...NOMINAL.hetNouns, ...PRONOUN.nounsInEn]);

/**
 * Naamwoordstijl: a verb made into a noun and tied on with "van" ("het terugsturen van de
 * bestelling", "de uitvoering van de opdracht"), the second most common check in Dutch writing
 * tools. The verb itself reads easier ("de bestelling terugsturen"). A hint: some of these are
 * the clearest way to say it, and an -ing word is often a plain noun ("de woning van"), so nouns
 * for things are on a list (lists.js). On by default for Dutch; "nominal": false turns it off.
 * @param {string} sentence @returns {Issue[]}
 */
export function nominalIssues(sentence) {
  const w = tokens(sentence);
  const issues = [];
  for (let i = 0; i + 2 < w.length; i++) {
    if (w[i + 2] !== 'van' || !NOMINAL_DET.has(w[i])) continue;
    const word = w[i + 1];
    let verb = null;
    if (w[i] === 'het' && word.length >= 5 && word.endsWith('en') && !NOMINAL_HET_NOUNS.has(word))
      verb = word;
    else if (
      w[i] !== 'het' &&
      word.length >= 6 &&
      word.endsWith('ing') &&
      !NOMINAL.things.some((t) => word.endsWith(t))
    )
      verb = `${word.slice(0, -3)}en`;
    if (verb)
      issues.push({
        rule: 'nominal',
        message: `"${w[i]} ${word} van" is naamwoordstijl: the verb ("${verb}") often reads easier`,
        hint: true,
      });
  }
  return issues;
}

const NEGATORS = new Set(DOUBLE_NEGATIVE.negators);
const NEGATION_BETWEEN = new Set(DOUBLE_NEGATIVE.between);

/** Whether a word in on- negates another word: "onmogelijk" does, "onderzoek" and "onmiddellijk" do not. */
function negatedWord(/** @type {string} */ word) {
  if (word.length < 6 || !word.startsWith('on')) return false;
  if (DOUBLE_NEGATIVE.notPrefixes.some((p) => word.startsWith(p))) return false;
  return !DOUBLE_NEGATIVE.notNegations.some((n) =>
    n.endsWith('*') ? word.startsWith(n.slice(0, -1)) : word === n,
  );
}

/**
 * A double negative: "niet onmogelijk", "geen ongewone vraag", "niet zonder reden". The reader
 * undoes two negations to find what is meant; saying it positively is shorter ("mogelijk", "kan").
 * In Klinkende Taal's extra package. A hint: sometimes the nuance is meant ("niet onaardig"), and
 * words in on- are recognised by their shape, with a list of those that negate nothing (lists.js).
 * On by default for Dutch; "doubleNegatives": false turns it off.
 * @param {string} sentence @returns {Issue[]}
 */
export function doubleNegativeIssues(sentence) {
  const w = tokens(sentence);
  const issues = [];
  for (let i = 0; i + 1 < w.length; i++) {
    if (!NEGATORS.has(w[i])) continue;
    let k = i + 1;
    if (NEGATION_BETWEEN.has(w[k]) && k + 1 < w.length) k++;
    const word = w[k];
    // "Niet zonder meer" is "not automatically", one idiom, not two negations.
    const zonder = word === 'zonder' && w[i] !== 'geen' && w[k + 1] !== 'meer';
    if (negatedWord(word) || zonder)
      issues.push({
        rule: 'double-negative',
        message: `"${w.slice(i, k + 1).join(' ')}" is a double negative: say it positively`,
        hint: true,
      });
  }
  return issues;
}

const VAGUE = new Set(VAGUE_LINKS);

/**
 * A link whose whole text says nothing about where it goes ("Lees meer", "klik hier", "Read
 * more"), WCAG 2.4.4. Someone moving from link to link with a screen reader hears only that text.
 * A hint, not an error: 2.4.4 lets the sentence around a link say where it goes, which this does
 * not read. The text is the link's accessible name, so "Lees meer" with an aria-label or hidden
 * text naming the article passes. Arrows and punctuation around it do not count ("Read more →").
 * @param {string} text @param {Rules} rules @returns {Issue | null}
 */
export function linkIssue(text, rules) {
  if (!rules.linkText) return null;
  const plain = text
    .toLowerCase()
    .replace(/[^\p{L}\d\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!VAGUE.has(plain)) return null;
  return {
    rule: 'link-text',
    message: `link text "${text}" does not say where it goes: name the page or the action`,
    hint: true,
  };
}
