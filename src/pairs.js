// Language files that match: a project's strings in one language beside the same strings in
// another (messages/en.json and messages/nl.json, locales/nl/common.json, one .xcstrings file).
// Unlike the other rules this compares documents, so it runs once the whole run is read.
//
// Files are a set when their paths are the same but for the language: in the file's name
// (en.json, nl.json, messages.nl.json) or a folder (locales/en/, res/values-nl/), or one file
// holding every language (.xcstrings). Each language is compared with English when the set has
// it, else with the first language read.
//
// Four checks. A key in one language and not the other, and placeholders that differ ("{name}"
// in one, not the other), are errors: the app shows a key or a broken string. A string the same in
// both (three words or more, so "Feedback" and "LinkedIn" pass) and a translation far longer than
// its source (it may not fit where the source does) are hints. Measured on Nearwell's messages,
// 2026-11-20: 494 keys each, no key or placeholder off, 11 strings the same (all a word or a
// name), 5 over 1.5 times as long.

import { basename, dirname, join } from 'node:path';

import { langCode } from './text.js';

/** A string the same in both languages is a hint from this many words, placeholders aside. */
const SAME_WORDS = 3;
/** A translation is a hint when it is more than this many times as long as its source, */
const LONGER = 1.5;
/** and its source is at least this many characters (a short label grows easily). */
const LONGER_FROM = 15;

/**
 * The set a strings file belongs to: its path with the language in its name or a folder made
 * "*". A path without the language is its own set, so an .xcstrings file's languages are one set.
 * @param {string} file @param {string} lang
 */
export function setId(file, lang) {
  if (!lang) return file;
  const name = basename(file)
    .split('.')
    .map((part, i, parts) => (i < parts.length - 1 && langCode(part) === lang ? '*' : part))
    .join('.');
  // Android's default strings are in res/values/, a translation in res/values-nl/.
  const isLang = (/** @type {string} */ f) =>
    f === 'values' ||
    (/^(values-)?[a-z]{2}([-_][a-z]{2,4})?$/i.test(f) &&
      langCode(f.replace(/^values-/, '')) === lang);
  const folders = dirname(file)
    .split(/[\\/]/)
    .map((f) => (isLang(f) ? '*' : f));
  return join(...folders, name);
}

/** The placeholders in a string as leesbaar reads it ({name}, and {x} for %s), sorted. */
const holes = (/** @type {string} */ text) => (text.match(/\{[^{}]*\}/g) ?? []).sort();

/** @typedef {{ text: string, args?: { shown: string[], all: string[] } }} Message */

/**
 * The placeholders of a translation and its source when they differ, else null. Without a plural
 * or select every use counts. With one in either, names are compared: a language may need a plural
 * where another does not ("{count} over"), and may leave out an argument that only chooses a
 * branch (a gender). It may not leave out one the source shows, nor use one the source lacks.
 * @param {Message} source @param {Message} unit @returns {[string[], string[]] | null}
 */
function differ(source, unit) {
  const [a, b] = [holes(source.text), holes(unit.text)];
  if (!source.args && !unit.args) return a.join(' ') === b.join(' ') ? null : [a, b];
  const names = (/** @type {Message} */ m) => {
    const own = [...new Set(holes(m.text).map((h) => h.slice(1, -1)))];
    return m.args ?? { shown: own, all: own };
  };
  const [from, to] = [names(source), names(unit)];
  if (from.shown.every((n) => to.shown.includes(n)) && to.all.every((n) => from.all.includes(n)))
    return null;
  // What differs is named from the side that decides: shown, or for an unknown one, used.
  const braces = (/** @type {string[]} */ list) => list.map((n) => `{${n}}`);
  const extra = to.all.filter((n) => !from.all.includes(n));
  return [braces(from.shown), braces([...new Set([...to.shown, ...extra])].sort())];
}

/** Words with a letter, placeholders aside. */
const wordCount = (/** @type {string} */ text) =>
  text
    .replace(/\{[^{}]*\}/g, ' ')
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w)).length;

/**
 * @typedef {{ file: string, lang: string,
 *   units: { text: string, line: number, key: string | null,
 *     args?: { shown: string[], all: string[] } }[], keys?: string[],
 *   issues: object[] }} StringsDoc
 */

/**
 * Compares each set of strings files across its languages and adds the findings to the
 * documents they are in. A key missing from a file is reported in that file, without a line.
 * @param {StringsDoc[]} docs
 */
export function addPairIssues(docs) {
  /** @type {Map<string, StringsDoc[]>} */
  const sets = new Map();
  for (const doc of docs) {
    const id = setId(doc.file, doc.lang);
    if (!sets.has(id)) sets.set(id, []);
    sets.get(id)?.push(doc);
  }
  for (const set of sets.values()) {
    const langs = new Set(set.map((d) => d.lang));
    if (langs.size < 2 || langs.size !== set.length) continue;
    const source = set.find((d) => d.lang === 'en') ?? set[0];
    const byKey = (/** @type {StringsDoc} */ d) =>
      new Map(d.units.filter((u) => u.key).map((u) => [u.key, u]));
    // Every key a file has, text or not ("{count}" alone has no words to read): the reader's
    // list where it gives one.
    const keys = (/** @type {StringsDoc} */ d) =>
      new Set(d.keys ?? d.units.flatMap((u) => (u.key ? [u.key] : [])));
    const from = byKey(source);
    const fromKeys = keys(source);
    for (const doc of set) {
      if (doc === source) continue;
      const to = byKey(doc);
      const toKeys = keys(doc);
      for (const key of fromKeys)
        if (!toKeys.has(key))
          doc.issues.push({
            rule: 'missing-key',
            message: `"${key}" is in ${source.lang} but not in ${doc.lang}`,
            line: 0,
            key,
            text: from.get(key)?.text ?? '',
          });
      for (const key of toKeys)
        if (!fromKeys.has(key))
          source.issues.push({
            rule: 'missing-key',
            message: `"${key}" is in ${doc.lang} but not in ${source.lang}`,
            line: 0,
            key,
            text: to.get(key)?.text ?? '',
          });
      for (const [key, unit] of to) {
        const original = from.get(key);
        if (!original) continue; // missing, reported above, or there with no text to compare
        const at = { line: unit.line, key, text: unit.text };
        const holesDiffer = differ(original, unit);
        if (holesDiffer) {
          const [a, b] = holesDiffer;
          doc.issues.push({
            rule: 'placeholders',
            message: `placeholders ${b.join(' ') || 'none'} where ${source.lang} has ${a.join(' ') || 'none'}`,
            ...at,
          });
        }
        if (unit.text === original.text && wordCount(unit.text) >= SAME_WORDS)
          doc.issues.push({
            rule: 'untranslated',
            message: `the same as in ${source.lang}: not translated?`,
            hint: true,
            ...at,
          });
        const ratio = unit.text.length / original.text.length;
        if (original.text.length >= LONGER_FROM && ratio > LONGER)
          doc.issues.push({
            rule: 'longer',
            message: `${ratio.toFixed(1)} times as long as in ${source.lang}: check that it fits`,
            hint: true,
            ...at,
          });
      }
    }
  }
}
