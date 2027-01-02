// Reads an app's strings: a JSON messages file (next-intl, i18next, react-intl, as in
// ../personal-crm/messages/nl.json) or a JavaScript or TypeScript module whose exports are nested
// objects of strings (as in ../silentpixel-site/dictionaries/nl.ts). Each string keeps its key
// path ("welcome.description") and the line it is on, so a finding points at what to edit.
//
// A module is imported, not parsed, so it must load on its own. Node strips TypeScript types itself
// (Node 22.18 and later), but only for files outside node_modules, which is where a project's own
// dictionaries are. A relative import without an extension ("./locale"), as a bundler allows, is
// tried as ".ts", ".mts" and "/index.ts" (a resolve hook, registered once, for TypeScript only).
//
// A module may hold several languages, as ../battery-passport's copy modules do: an export keyed
// by language ({ en: {...}, nl: {...} }), or a function from a language to its copy
// (homeScreenCopy(locale)), gives one document per language. A string made by a function
// (greeting: (name) => `Hallo ${name}`) is read with "{x}" for each argument.
//
// ICU placeholders are read as one word each and keep their name ("{app} onthoudt" is two words);
// a plural or select is read through its "other" branch, which is the form most readers see.

import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

const CHOICE = /\{\s*[\w.]+\s*,\s*(plural|select|selectordinal)\s*,/;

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
    // A # in a plural's branch is the count; elsewhere it is a # ("## Welcome" stays as typed).
    if (match[1] !== 'select') chosen = chosen.replace(/#/g, '2');
    text = text.slice(0, match.index) + chosen + text.slice(end + 1);
  }
  // {app} stays {app}, {when, date, short} becomes {when}: one word each, still readable.
  return text.replace(/\{([^{},]*)(?:,[^{}]*)?\}/g, (_, name) => `{${name.trim()}}`);
}

/**
 * The arguments of a message with a plural or select, which plainIcu() drops or reads through one
 * branch: `shown` are those a reader sees in some branch ("{name}", or "#" for a plural's count),
 * `all` also those that only choose a branch. Null for a message without a choice.
 * @returns {{ shown: string[], all: string[] } | null}
 */
export function choiceArgs(/** @type {string} */ message) {
  if (!CHOICE.test(message)) return null;
  const shown = new Set();
  const all = new Set();
  const see = (/** @type {string} */ name) => {
    shown.add(name);
    all.add(name);
  };
  /** Reads text; `count` is the plural argument a "#" in it stands for. */
  const walk = (/** @type {string} */ text, /** @type {string | null} */ count) => {
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '#' && count) see(count);
      if (text[i] !== '{') continue;
      const end = closing(text, i);
      if (end < 0) return;
      const inner = text.slice(i + 1, end);
      const choice = CHOICE.exec(text.slice(i, end + 1));
      if (choice?.index === 0) {
        const name = inner.slice(0, inner.indexOf(',')).trim();
        all.add(name);
        const body = text.slice(i + choice[0].length, end);
        for (let at = body.indexOf('{'); at >= 0;) {
          const close = closing(body, at);
          if (close < 0) break;
          walk(body.slice(at + 1, close), choice[1] === 'select' ? count : name);
          at = body.indexOf('{', close);
        }
      } else see(inner.split(',')[0].trim());
      i = end;
    }
  };
  walk(message, null);
  return { shown: [...shown].sort(), all: [...all].sort() };
}

/**
 * printf-style placeholders, as Android, iOS and gettext strings use them: %s, %d, %1$s, %@, with
 * a length (%lld, %lu); an iOS substitution (%#@items@); Python's named %(name)s.
 */
const PRINTF = /%(?:#@\w+@|\(\w+\)[sdif]|(?:\d+\$)?(?:ll|l|h|hh|q|z)?[sdiuf@])/g;

/** What a reader sees of a string made by a function: called with "{x}" for each argument. */
function made(/** @type {Function} */ fn) {
  try {
    const value = fn(...Array(fn.length).fill('{x}'));
    return typeof value === 'string' ? value : null;
  } catch {
    return null; // a function that needs a real number or date: not text to read
  }
}

function flatten(value, path, out) {
  if (typeof value === 'string') out.push({ key: path.join('.'), value });
  else if (typeof value === 'function') {
    // Its key is there even when no text can be made, so the other language's is not "missing".
    out.push({ key: path.join('.'), value: made(value), made: true });
  } else if (value === null && path.length) {
    // null is a key written down with nothing to show in this language, on purpose: not missing.
    out.push({ key: path.join('.'), value: null });
  } else if (Array.isArray(value)) value.forEach((v, i) => flatten(v, [...path, String(i)], out));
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

/**
 * Language codes a folder may be named for. A list, not any two letters: folders called "ui",
 * "js" or "db" are common, and "id" and "it" are left out for the same reason.
 */
const FOLDER_LANGS = new Set(
  'nl en de fr es pt pl sv da fi nb no cs sk hu ro bg el hr sl et lv lt ja zh ko ru uk tr ar he'.split(
    ' ',
  ),
);

/**
 * The language a file is in by its path: its name (nl.json, about.nl.md), else the nearest of
 * its three parent folders named for a language (locales/nl/common.json, content/nl/blog/x.md,
 * nl-NL/). Else "".
 */
export function langFromPath(/** @type {string} */ file) {
  const named = langFromName(file);
  if (named) return named;
  const folders = file.split(/[\\/]/).slice(0, -1).reverse().slice(0, 3);
  for (const folder of folders) {
    if (!/^[a-z]{2}([-_][a-z]{2,4})?$/i.test(folder)) continue;
    const code = langCode(folder);
    if (FOLDER_LANGS.has(code)) return code;
  }
  return '';
}

const FILE_LANGS = new Set([...FOLDER_LANGS, 'it', 'id']);

/** The language a file is in by its name: nl.json, messages.nl.json, nl-NL.ts. Else "". */
export function langFromName(file) {
  const stem = basename(file).toLowerCase().split('.').slice(0, -1).at(-1) ?? '';
  if (!/^[a-z]{2}(?:[-_][a-z0-9]+)?$/i.test(stem)) return '';
  const code = langCode(stem);
  return FILE_LANGS.has(code) ? code : '';
}

/** A string as a reader sees it, or null when it is only placeholders ("%s", "{count}"). */
export function readable(/** @type {string} */ value) {
  if (!/\p{L}/u.test(value.replace(PRINTF, '').replace(/\{[^{}]*\}/g, ''))) return null;
  return plainIcu(value.replace(PRINTF, '{x}')).replace(/\s+/g, ' ').trim();
}

/** Every string in nested data, with its key path and line in the source. */
export function toStrings(/** @type {string} */ source, /** @type {unknown} */ data) {
  return flatten(data, [], []).flatMap((s) => {
    if (s.value === null) return [];
    const text = readable(s.value);
    // A made string is not in the source as a whole: its longest fixed part is.
    const probe = s.made
      ? s.value.split('{x}').reduce((a, b) => (b.trim().length > a.trim().length ? b : a), '')
      : s.value;
    if (text === null) return [];
    const args = choiceArgs(s.value);
    return [
      {
        key: s.key,
        text,
        line: lineOf(source, probe),
        // Collapsed in `text`, so noted here. Indentation after a line break is not one.
        ...(/\S {2,}\S/.test(s.value) ? { doubleSpace: true } : {}),
        ...(args ? { args } : {}),
      },
    ];
  });
}

/**
 * Every key in nested data, with text or without: a string of only placeholders ("{count}") or a
 * function that makes none is still the key's translation, so another language's is not missing.
 */
export const keysOf = (/** @type {unknown} */ data) => flatten(data, [], []).map((s) => s.key);

/** @returns {{ lang: string, strings: { key: string, text: string, line: number }[], keys: string[] }} */
export function readJson(file) {
  const source = readFileSync(file, 'utf8');
  const data = JSON.parse(source);
  return { lang: langFromPath(file), strings: toStrings(source, data), keys: keysOf(data) };
}

let hooked = false;
/** Lets a TypeScript module import "./locale" as a bundler would: ".ts", ".mts", "/index.ts". */
function resolveTypeScript() {
  if (hooked) return;
  hooked = true;
  registerHooks({
    resolve(specifier, context, next) {
      try {
        return next(specifier, context);
      } catch (error) {
        const code = /** @type {{ code?: string }} */ (error).code;
        const parent = context.parentURL ?? '';
        if (
          !/\.m?ts$/.test(parent) ||
          !/^\.{1,2}\//.test(specifier) ||
          (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'ERR_UNSUPPORTED_DIR_IMPORT')
        )
          throw error;
        for (const end of ['.ts', '.mts', '/index.ts']) {
          const url = new URL(specifier + end, parent);
          if (existsSync(fileURLToPath(url))) return next(url.href, context);
        }
        throw error;
      }
    },
  });
}

const isObject = (/** @type {unknown} */ v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
/** An object keyed by language codes only: { en: {...}, nl: {...} }. */
const isLangMap = (/** @type {unknown} */ v) =>
  isObject(v) &&
  Object.keys(/** @type {object} */ (v)).length > 0 &&
  Object.entries(/** @type {object} */ (v)).every(([k, x]) => FOLDER_LANGS.has(k) && isObject(x));

/**
 * A module's strings, one entry per language it holds. A module of one language reads as before,
 * its language from its path; one export ("export const nl = {...}") reads as that object, so keys
 * do not all start with "nl.".
 * @returns {Promise<{ lang: string, strings: { key: string, text: string, line: number }[], keys: string[] }[]>}
 */
export async function readModule(/** @type {string} */ file) {
  const source = readFileSync(file, 'utf8');
  if (/\.m?ts$/.test(file)) resolveTypeScript();
  const mod = await import(pathToFileURL(file).href);
  const data = { ...mod };

  // Languages the module holds: each export keyed by language, then each export that is a
  // function from a language to an object. A function is asked only for the languages the module
  // shows, or nl and en, so one that falls back to English is not read as German.
  /** @type {{ name: string, lang: string, value: object }[]} */
  const parts = [];
  for (const [name, value] of Object.entries(data))
    if (isLangMap(value))
      for (const [lang, v] of Object.entries(value)) parts.push({ name, lang, value: v });
  const langs = new Set(['nl', 'en', ...parts.map((p) => p.lang)]);
  for (const [name, value] of Object.entries(data)) {
    if (typeof value !== 'function' || value.length !== 1) continue;
    for (const lang of langs) {
      let out;
      try {
        out = value(lang);
      } catch {
        continue;
      }
      if (isObject(out)) parts.push({ name, lang, value: out });
    }
  }
  // A module of languages has each language's copy once: the catalogue and the function that
  // returns its entry are the same object, and one copy given for two languages is a fallback.
  /** @type {Map<string, { name: string, value: object }[]>} */
  const byLang = new Map();
  const seen = new Set();
  for (const { name, lang, value } of parts) {
    if (seen.has(value)) continue;
    seen.add(value);
    byLang.set(lang, [...(byLang.get(lang) ?? []), { name, value }]);
  }
  if (byLang.size > 0)
    return [...byLang].map(([lang, list]) => ({
      lang,
      ...((data) => ({ strings: toStrings(source, data), keys: keysOf(data) }))(
        list.length === 1 ? list[0].value : Object.fromEntries(list.map((p) => [p.name, p.value])),
      ),
    }));

  const keys = Object.keys(data);
  const root = keys.length === 1 ? data[keys[0]] : data;
  return [{ lang: langFromPath(file), strings: toStrings(source, root), keys: keysOf(root) }];
}
