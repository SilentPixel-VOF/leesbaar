// Reads an app's strings: a JSON messages file (next-intl, i18next, react-intl, as in
// ../personal-crm/messages/nl.json) or a JavaScript or TypeScript module whose exports are nested
// objects of strings (as in ../silentpixel-site/dictionaries/nl.ts). Each string keeps its key
// path ("welcome.description") and the line it is on, so a finding points at what to edit.
//
// A module is imported, not parsed, so it must load on its own. Node strips TypeScript types itself
// (Node 22.18 and later), but only for files outside node_modules, which is where a project's own
// dictionaries are.
//
// ICU placeholders are read as one word each and keep their name ("{app} onthoudt" is two words);
// a plural or select is read through its "other" branch, which is the form most readers see.

import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

import { langCode } from './text.js';

/** The index of the brace that closes the one at `open`, or -1. */
function closing(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i;
  }
  return -1;
}

const CHOICE = /\{\s*[\w.]+\s*,\s*(?:plural|select|selectordinal)\s*,/;

/** Replaces ICU syntax with what a reader would see, as near as text alone can say. */
export function plainIcu(message) {
  let text = message;
  // {count, plural, one {# item} other {# items}} -> "# items". Branches nest, so braces are
  // matched by counting; the loop takes the outermost choice first, then what is left inside.
  for (let i = 0; i < 20; i++) {
    const match = CHOICE.exec(text);
    if (!match) break;
    const end = closing(text, match.index);
    if (end < 0) break;
    const body = text.slice(match.index + match[0].length, end);
    // The "other" branch of this choice, not one nested inside another branch.
    let chosen = '';
    for (let at = 0, depth = 0; at < body.length; at++) {
      if (body[at] === '{') depth++;
      else if (body[at] === '}') depth--;
      else if (
        depth === 0 &&
        /^other\s*\{/.test(body.slice(at)) &&
        !/\w/.test(body[at - 1] ?? '')
      ) {
        const open = body.indexOf('{', at);
        chosen = body.slice(open + 1, closing(body, open));
        break;
      }
    }
    text = text.slice(0, match.index) + chosen + text.slice(end + 1);
  }
  // {app} stays {app}, {when, date, short} becomes {when}: one word each, still readable.
  return text
    .replace(/\{([^{},]*)(?:,[^{}]*)?\}/g, (_, name) => `{${name.trim()}}`)
    .replace(/#/g, '2');
}

/**
 * printf-style placeholders, as Android, iOS and gettext strings use them: %s, %d, %1$s, %@, with
 * a length (%lld, %lu); an iOS substitution (%#@items@); Python's named %(name)s.
 */
const PRINTF = /%(?:#@\w+@|\(\w+\)[sdif]|(?:\d+\$)?(?:ll|l|h|hh|q|z)?[sdiuf@])/g;

function flatten(value, path, out) {
  if (typeof value === 'string') out.push({ key: path.join('.'), value });
  else if (Array.isArray(value)) value.forEach((v, i) => flatten(v, [...path, String(i)], out));
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) flatten(v, [...path, k], out);
  return out;
}

/** The line a string is on: the first line holding its opening words, or 0 when not found. */
function lineOf(source, value) {
  const probe = value.trim().slice(0, 40);
  const quoted = JSON.stringify(probe).slice(1, -1);
  for (const needle of [probe, quoted, probe.replace(/'/g, "\\'")]) {
    const at = source.indexOf(needle);
    if (at >= 0) return source.slice(0, at).split('\n').length;
  }
  return 0;
}

/** The language a file is in by its name: nl.json, messages.nl.json, nl-NL.ts. Else "". */
export function langFromName(file) {
  const parts = basename(file).toLowerCase().split('.').slice(0, -1);
  const code = langCode(parts.at(-1));
  return /^[a-z]{2}$/.test(code) ? code : '';
}

/** A string as a reader sees it, or null when it is only placeholders ("%s", "{count}"). */
export function readable(/** @type {string} */ value) {
  if (!/\p{L}/u.test(value.replace(PRINTF, '').replace(/\{[^{}]*\}/g, ''))) return null;
  return plainIcu(value.replace(PRINTF, '{x}')).replace(/\s+/g, ' ').trim();
}

/** Every string in nested data, with its key path and line in the source. */
export function toStrings(/** @type {string} */ source, /** @type {unknown} */ data) {
  return flatten(data, [], []).flatMap((s) => {
    const text = readable(s.value);
    return text === null ? [] : [{ key: s.key, text, line: lineOf(source, s.value) }];
  });
}

/** @returns {{ lang: string, strings: { key: string, text: string, line: number }[] }} */
export function readJson(file) {
  const source = readFileSync(file, 'utf8');
  return { lang: langFromName(file), strings: toStrings(source, JSON.parse(source)) };
}

/** @returns {Promise<{ lang: string, strings: { key: string, text: string, line: number }[] }>} */
export async function readModule(file) {
  const source = readFileSync(file, 'utf8');
  const mod = await import(pathToFileURL(file).href);
  const data = { ...mod };
  // A module with one export ("export const nl = {...}") reads as that object, so keys do not
  // all start with "nl.".
  const keys = Object.keys(data);
  const root = keys.length === 1 ? data[keys[0]] : data;
  return { lang: langFromName(file), strings: toStrings(source, root) };
}
