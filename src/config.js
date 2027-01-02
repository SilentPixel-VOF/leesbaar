// leesbaar.config.json: a project's own settings, so a team writes them down once and every run
// (on a laptop, in the hook, in CI) checks the same thing.
//
//   {
//     "paths": { "nl": ["messages/nl.json"], "en": ["messages/en.json"] },
//     "maxWords": 18,
//     "paragraph": { "words": 100, "sentences": 5 },
//     "subheadings": { "words": 300 },
//     "fail": false,
//     "address": "je",
//     "words": { "nl": { "middels": "met", "echter": null } },
//     "starterWords": true,
//     "glossary": { "nl": { "accu": ["batterij*"] } },
//     "errorMessages": true,
//     "pronouns": true,
//     "passive": true,
//     "nominal": true,
//     "linkText": true,
//     "doubleNegatives": true,
//     "lists": true,
//     "questionLists": true,
//     "labelEcho": true,
//     "contrast": true,
//     "leftovers": true,
//     "titleCase": true,
//     "typography": true,
//     "spellings": true,
//     "languageFiles": true,
//     "rareWords": true,
//     "splitVerbs": { "words": 7 },
//     "abbreviations": ["ICP", "WCAG"],
//     "lint": false,
//     "ignore": ["out/nl/privacy/**"],
//     "ignoreKeys": ["legal.**"]
//   }
//
// Every field is optional. "paths" is what to check when the command names nothing; given per
// language, it also says the language of a file that does not say so itself. "words" adds hard
// words to the starter list, or drops one with null; "glossary" maps the term to use onto the ones
// to avoid. "paragraph" sets the limits of the long-paragraph hint (100 words by default, no
// sentence limit) and "subheadings" those of the hint for a long run without a subheading (300
// words); false turns either off. "pronouns": false turns off the hint for "ze" or "haar" for a
// thing, and "passive": true turns on the hint for the passive voice. "nominal": false turns off
// the naamwoordstijl hint, "linkText": false the vague-link hint, "doubleNegatives": false the
// Dutch double-negative hint, "lists": false the hint for a list in running text, "questionLists":
// false the check for a list of questions where a statement belongs, "labelEcho": false the
// check for a description that repeats its label, "contrast": false the hint for "not just X",
// "leftovers": false the check for placeholder, chat-assistant and unrendered Markdown text,
// "titleCase": false the hint for a heading in title case,
// "typography": false the hints for straight quotes, double full stops and the like,
// "spellings":
// false the hint for one word spelled two ways in a run, "languageFiles": false the comparison of
// a project's strings across languages. "abbreviations" adds to the abbreviations a reader knows
// unexplained, or false turns that hint off. "lint" is --lint: a LiNT score for Dutch and rare
// words in Dutch and English from the Python helper; "rareWords": false keeps the score and drops
// the rare words. "splitVerbs" sets the gap over which a split verb group is a hint under "lint"
// (7 words), or false turns that hint off. Paths and "ignore" are relative to the config file's folder. An unknown field is an error, so a typo never silently turns a check off.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/**
 * @typedef {{
 *   paths?: string[] | Record<string, string[]>,
 *   maxWords?: number,
 *   paragraph?: false | { words?: number, sentences?: number },
 *   subheadings?: false | { words?: number },
 *   fail?: boolean,
 *   address?: 'je' | 'u',
 *   words?: Record<string, Record<string, string | null>>,
 *   starterWords?: boolean,
 *   glossary?: Record<string, Record<string, string[]>>,
 *   errorMessages?: boolean,
 *   pronouns?: boolean,
 *   passive?: boolean,
 *   nominal?: boolean,
 *   linkText?: boolean,
 *   doubleNegatives?: boolean,
 *   lists?: boolean,
 *   questionLists?: boolean,
 *   labelEcho?: boolean,
 *   contrast?: boolean,
 *   leftovers?: boolean,
 *   titleCase?: boolean,
 *   typography?: boolean,
 *   spellings?: boolean,
 *   languageFiles?: boolean,
 *   rareWords?: boolean,
 *   splitVerbs?: false | { words?: number },
 *   abbreviations?: false | string[],
 *   lint?: boolean,
 *   ignore?: string[],
 *   ignoreKeys?: string[],
 * }} Config
 */

export const CONFIG_FILE = 'leesbaar.config.json';

const isStrings = (/** @type {unknown} */ v) =>
  Array.isArray(v) && v.every((s) => typeof s === 'string');
const isObject = (/** @type {unknown} */ v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
/** An object of objects: { nl: { ... }, en: { ... } }, each value passing `ok`. */
const perLang = (/** @type {any} */ v, /** @type {(x: unknown) => boolean} */ ok) =>
  isObject(v) && Object.values(v).every((m) => isObject(m) && Object.values(m).every(ok));

/** @type {Record<string, [(v: any) => boolean, string]>} */
const FIELDS = {
  paths: [
    (v) => isStrings(v) || (isObject(v) && Object.values(v).every(isStrings)),
    'a list of paths, or lists per language',
  ],
  maxWords: [(v) => Number.isInteger(v) && v > 0, 'a whole number above 0'],
  paragraph: [
    (v) =>
      v === false ||
      (isObject(v) &&
        Object.entries(v).every(
          ([k, n]) => ['words', 'sentences'].includes(k) && Number.isInteger(n) && n > 0,
        )),
    'false, or words and sentences as whole numbers above 0',
  ],
  subheadings: [
    (v) =>
      v === false ||
      (isObject(v) &&
        Object.entries(v).every(([k, n]) => k === 'words' && Number.isInteger(n) && n > 0)),
    'false, or words as a whole number above 0',
  ],
  fail: [(v) => typeof v === 'boolean', 'true or false'],
  address: [(v) => v === 'je' || v === 'u', '"je" or "u"'],
  words: [
    (v) => perLang(v, (p) => typeof p === 'string' || p === null),
    'per language, each word with its plainer word, or null',
  ],
  starterWords: [(v) => typeof v === 'boolean', 'true or false'],
  glossary: [(v) => perLang(v, isStrings), 'per language, each term with the terms to avoid'],
  errorMessages: [(v) => typeof v === 'boolean', 'true or false'],
  pronouns: [(v) => typeof v === 'boolean', 'true or false'],
  passive: [(v) => typeof v === 'boolean', 'true or false'],
  nominal: [(v) => typeof v === 'boolean', 'true or false'],
  linkText: [(v) => typeof v === 'boolean', 'true or false'],
  doubleNegatives: [(v) => typeof v === 'boolean', 'true or false'],
  lists: [(v) => typeof v === 'boolean', 'true or false'],
  questionLists: [(v) => typeof v === 'boolean', 'true or false'],
  labelEcho: [(v) => typeof v === 'boolean', 'true or false'],
  contrast: [(v) => typeof v === 'boolean', 'true or false'],
  leftovers: [(v) => typeof v === 'boolean', 'true or false'],
  titleCase: [(v) => typeof v === 'boolean', 'true or false'],
  typography: [(v) => typeof v === 'boolean', 'true or false'],
  spellings: [(v) => typeof v === 'boolean', 'true or false'],
  languageFiles: [(v) => typeof v === 'boolean', 'true or false'],
  rareWords: [(v) => typeof v === 'boolean', 'true or false'],
  splitVerbs: [
    (v) =>
      v === false ||
      (isObject(v) &&
        Object.entries(v).every(([k, n]) => k === 'words' && Number.isInteger(n) && n > 0)),
    'false, or words as a whole number above 0',
  ],
  abbreviations: [(v) => v === false || isStrings(v), 'false, or a list of abbreviations'],
  lint: [(v) => typeof v === 'boolean', 'true or false'],
  ignore: [isStrings, 'a list of paths or patterns'],
  ignoreKeys: [isStrings, 'a list of keys or patterns'],
};

/**
 * Reads and checks a config file. Throws with the field and what it should be.
 * @returns {{ config: Config, dir: string }}
 */
export function loadConfig(/** @type {string} */ file) {
  let config;
  try {
    config = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`leesbaar: cannot read ${file}: ${/** @type {Error} */ (error).message}`);
  }
  if (!isObject(config)) throw new Error(`leesbaar: ${file} must hold an object`);
  for (const [name, value] of Object.entries(config)) {
    const field = FIELDS[name];
    if (!field) throw new Error(`leesbaar: ${file}: unknown field "${name}"`);
    if (!field[0](value)) throw new Error(`leesbaar: ${file}: "${name}" must be ${field[1]}`);
  }
  return { config, dir: dirname(resolve(file)) };
}

/** The config in this folder, if there is one. */
export function findConfig(/** @type {string} */ cwd) {
  const file = resolve(cwd, CONFIG_FILE);
  return existsSync(file) ? loadConfig(file) : null;
}

/**
 * A pattern as a regular expression: "*" is any run within one part, "**" any run across parts.
 * Parts are split by `sep`: "/" for paths, "." for keys. A pattern without a wildcard also matches
 * everything below it ("out/legal" covers "out/legal/index.html").
 */
export function pattern(/** @type {string} */ glob, /** @type {string} */ sep) {
  const esc = (/** @type {string} */ s) => s.replace(/[.+?^${}()|[\]\\/]/g, '\\$&');
  const sepEsc = esc(sep);
  const normalized = glob
    .replace(/\*{2,}/g, '**')
    .replace(new RegExp(`(?:\\*\\*${sepEsc})+`, 'g'), `**${sep}`);
  const one = (/** @type {string} */ s) => s.split('*').map(esc).join(`[^${sepEsc}]*`);
  // Handle segment-leading "**<sep>" as zero or more segments so "apps/**/*.ts" matches "apps/a.ts".
  let body = '';
  let i = 0;
  while (i < normalized.length) {
    const atSegmentStart = i === 0 || normalized.endsWith(sep, i);
    if (atSegmentStart && normalized.startsWith(`**${sep}`, i)) {
      body += `(?:.*${sepEsc})?`;
      i += 2 + sep.length;
    } else if (normalized.startsWith('**', i)) {
      body += '.*';
      i += 2;
    } else {
      const next = normalized.indexOf('**', i);
      const end = next === -1 ? normalized.length : next;
      body += one(normalized.slice(i, end));
      i = end;
    }
  }
  return new RegExp(`^${body}(${sepEsc}.*)?$`);
}
