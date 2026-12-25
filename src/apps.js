// Readers for apps' own string formats (step 5). Each returns what strings.js's readers return: the
// language, and every string with its key and line, so the rest of leesbaar treats them alike.
//
// - Flutter .arb (gen_l10n, intl): ICU messages in JSON, with an "@key" entry of metadata beside
//   each message and "@@locale" for the language.
// - Android res/values*/strings.xml: <string>, <plurals> and <string-array>, with Android's own
//   escapes (\' \" \n \uXXXX), XML entities, inline markup (<b>, <xliff:g>) and CDATA. Read with
//   regular expressions rather than an XML parser: the format is flat, and a parser would be a
//   second dependency for it. Unhook's 313 strings were the check (2026-11-17).

import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

import { keysOf, readable, toStrings } from './strings.js';
import { langCode } from './text.js';

/** @typedef {{ lang: string, strings: { key: string, text: string, line: number }[], keys?: string[] }} Strings */

/**
 * A Flutter .arb file: every message, leaving out the "@" entries. The language is "@@locale",
 * else the end of the name: app_nl.arb, intl_pt_BR.arb.
 * @returns {Strings}
 */
export function readArb(/** @type {string} */ file) {
  const source = readFileSync(file, 'utf8');
  const data = JSON.parse(source);
  const messages = Object.fromEntries(Object.entries(data).filter(([k]) => !k.startsWith('@')));
  const named = /[_-]([a-z]{2,3})(?:[_-][a-z]+)?\.arb$/i.exec(basename(file))?.[1];
  const locale = typeof data['@@locale'] === 'string' ? data['@@locale'] : named;
  return { lang: langCode(locale), strings: toStrings(source, messages), keys: keysOf(messages) };
}

/** @type {Record<string, string>} */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** One XML entity: a named one, or a number (&#233; &#xE9;). */
function entity(/** @type {string} */ all, /** @type {string} */ name) {
  if (name[0] !== '#') return ENTITIES[name] ?? all;
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
}

/** Android's escapes: \' \" \@ \? and \\ are the character, \n and \t a space, \uXXXX the letter. */
function unescape(/** @type {string} */ text) {
  return text.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, c) => {
    if (c.length === 5) return String.fromCharCode(parseInt(c.slice(1), 16));
    return c === 'n' || c === 't' ? ' ' : c;
  });
}

/** An Android string's text as the app shows it: markup, entities and escapes resolved. */
export function plainAndroid(/** @type {string} */ raw) {
  let text = raw
    // A CDATA section is literal text; its "&" must survive the entity step below.
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, inner) => inner.replace(/&/g, '&amp;'))
    // Inline markup (<b>, <xliff:g id="n">%1$d</xliff:g>) keeps its text.
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, entity)
    // HTML written with entities (&lt;b&gt;) is markup for Html.fromHtml, not text.
    .replace(/<\/?[a-z][^<>]*>/gi, '')
    .trim();
  // A value in double quotes keeps its spaces and needs no escaping; the quotes are not shown.
  if (/^"[\s\S]*[^\\]"$/.test(text)) text = text.slice(1, -1);
  return unescape(text);
}

/** The value of one attribute in an opening tag's attributes. */
const attr = (/** @type {string} */ attrs, /** @type {string} */ name) =>
  new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`).exec(attrs)?.[1];

/**
 * Android's res/values*\/strings.xml: each <string>, the "other" item of each <plurals> (the form
 * most readers see, as with ICU), and each item of a <string-array> as "name.0". A string marked
 * translatable="false" (a name, a URL) is left out. The language comes from the folder:
 * values-nl, values-nl-rBE, values-b+nl; plain "values" says nothing.
 * @returns {Strings}
 */
export function readAndroid(/** @type {string} */ file) {
  // Comments become spaces of the same length, so offsets and lines stay true.
  const source = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, (c) =>
    c.replace(/[^\n]/g, ' '),
  );
  const lineAt = (/** @type {number} */ at) => source.slice(0, at).split('\n').length;
  /** @type {Strings['strings']} */
  const strings = [];
  /** @type {Set<string>} */
  const keys = new Set();
  const add = (/** @type {string} */ key, /** @type {string} */ raw, /** @type {number} */ at) => {
    keys.add(key);
    const text = readable(plainAndroid(raw));
    if (text !== null) strings.push({ key, text, line: lineAt(at) });
  };
  const element = /<(string|plurals|string-array)(\s[^>]*)?(?<!\/)>([\s\S]*?)<\/\1\s*>/g;
  for (const m of source.matchAll(element)) {
    const [whole, kind, attrs = '', body] = m;
    const name = attr(attrs, 'name');
    if (!name || attr(attrs, 'translatable') === 'false') continue;
    const bodyAt = /** @type {number} */ (m.index) + whole.indexOf('>') + 1;
    if (kind === 'string') {
      // The line of the text itself, past any line break after the opening tag.
      add(name, body, bodyAt + (body.length - body.trimStart().length));
      continue;
    }
    [...body.matchAll(/<item(\s[^>]*)?(?<!\/)>([\s\S]*?)<\/item\s*>/g)].forEach((item, i) => {
      const at = bodyAt + /** @type {number} */ (item.index);
      if (kind === 'string-array') add(`${name}.${i}`, item[2], at);
      else if (attr(item[1] ?? '', 'quantity') === 'other') add(name, item[2], at);
    });
  }
  const folder = /^values-(?:b\+)?([a-z]{2,3})(?:$|[-+])/i.exec(basename(dirname(file)))?.[1];
  return { lang: langCode(folder), strings, keys: [...keys] };
}

/**
 * The text of one iOS localization: its stringUnit's value, or through its variations the
 * "other" plural (as with ICU) or the "other" device, else the first variation given.
 * @param {any} loc @returns {string | undefined}
 */
function xcValue(loc) {
  if (typeof loc?.stringUnit?.value === 'string') return loc.stringUnit.value;
  for (const kind of Object.values(loc?.variations ?? {})) {
    const value = xcValue(kind.other ?? Object.values(kind)[0]);
    if (value !== undefined) return value;
  }
  return undefined;
}

/**
 * A key that is the source text itself (iOS catalogs, gettext msgids) as one line of at most 60
 * characters, so a finding's place stays readable; mintty's help text is a 100-word msgid.
 */
export function textKey(/** @type {string} */ key) {
  const line = key.replace(/\s+/g, ' ').trim();
  return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line;
}

/**
 * An iOS string catalog (.xcstrings): every language in one file, so one result per language.
 * A key without a localization in the source language is shown as the key itself, as Xcode does;
 * a key marked shouldTranslate: false is left out. Substitutions (%#@items@) count as one word.
 * @returns {Strings[]}
 */
export function readXcstrings(/** @type {string} */ file) {
  const source = readFileSync(file, 'utf8');
  const data = JSON.parse(source);
  const sourceLang = typeof data.sourceLanguage === 'string' ? data.sourceLanguage : '';
  /** @type {Map<string, Record<string, string>>} */
  const byLang = new Map();
  const add = (
    /** @type {string} */ lang,
    /** @type {string} */ key,
    /** @type {string} */ value,
  ) => {
    if (!byLang.has(lang)) byLang.set(lang, {});
    /** @type {Record<string, string>} */ (byLang.get(lang))[key] = value;
  };
  for (const [key, entry] of Object.entries(data.strings ?? {})) {
    if (entry?.shouldTranslate === false) continue;
    const locs = entry?.localizations ?? {};
    for (const [lang, loc] of Object.entries(locs)) {
      const value = xcValue(loc);
      if (value) add(lang, key, value);
    }
    if (sourceLang && !(sourceLang in locs)) add(sourceLang, key, key);
  }
  return [...byLang.keys()].sort().map((lang) => ({
    lang: langCode(lang),
    strings: toStrings(source, byLang.get(lang)).map((s) => ({ ...s, key: textKey(s.key) })),
  }));
}

/**
 * A PO string's text: \" and \\ are the character, \n a line break (which the header's fields
 * need; readable() makes it a space), \t a space.
 */
const unquotePo = (/** @type {string} */ s) =>
  s.replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c === 't' ? ' ' : c));

/**
 * A gettext .po file: each translated msgstr, with the msgid as its key (msgctxt before it, as
 * "ctxt.msgid"); for a plural the last form, the "other" one in Dutch and English. A .pot
 * template has no translations, so its msgid is the text. A fuzzy entry (#, fuzzy) is not shown
 * by gettext and is left out, as is an obsolete one (#~). The language is the header's
 * "Language:", else the folder (locale/nl/LC_MESSAGES/app.po), else the name (nl.po, nl_NL.po).
 * @returns {Strings}
 */
export function readPo(/** @type {string} */ file) {
  const template = file.endsWith('.pot');
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  /** @type {Strings['strings']} */
  const strings = [];
  let header = '';
  /** @typedef {{ ctxt?: string, id?: string, plural?: string, strs: string[], idLine: number,
   *   strLine: number, fuzzy: boolean }} Entry */
  /** @type {Entry} */
  let entry = { strs: [], idLine: 0, strLine: 0, fuzzy: false };
  /** @type {{ set: (s: string) => void } | null} */
  let field = null;
  const flush = () => {
    if (entry.id === '') header = entry.strs[0] ?? '';
    else if (entry.id !== undefined && !entry.fuzzy) {
      const translated = entry.strs.filter((s) => s !== '').at(-1);
      const value = template ? (entry.plural ?? entry.id) : translated;
      const text = value === undefined ? null : readable(value);
      if (text !== null) {
        const key = textKey(entry.ctxt ? `${entry.ctxt}.${entry.id}` : entry.id);
        strings.push({ key, text, line: template ? entry.idLine : entry.strLine });
      }
    }
    entry = { strs: [], idLine: 0, strLine: 0, fuzzy: false };
    field = null;
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (line === '') return flush();
    if (line.startsWith('#~')) return; // obsolete: gettext no longer uses it
    if (line.startsWith('#,') && /\bfuzzy\b/.test(line)) entry.fuzzy = true;
    if (line.startsWith('#')) return;
    const start = /^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+"(.*)"$/.exec(line);
    if (start) {
      const [, word, body] = start;
      // A new entry may follow the last without a blank line.
      if ((word === 'msgctxt' || word === 'msgid') && entry.strs.length > 0) flush();
      const text = unquotePo(body);
      if (word === 'msgctxt') field = { set: (s) => (entry.ctxt = (entry.ctxt ?? '') + s) };
      else if (word === 'msgid') {
        entry.idLine = i + 1;
        field = { set: (s) => (entry.id = (entry.id ?? '') + s) };
      } else if (word === 'msgid_plural')
        field = { set: (s) => (entry.plural = (entry.plural ?? '') + s) };
      else {
        if (!entry.strLine) entry.strLine = i + 1;
        const n = entry.strs.push('') - 1;
        field = { set: (s) => (entry.strs[n] += s) };
      }
      field.set(text);
      return;
    }
    const more = /^"(.*)"$/.exec(line);
    if (more && field) field.set(unquotePo(more[1]));
  });
  flush();
  const parts = file.split(/[\\/]/);
  const fromFolder = parts.at(-2) === 'LC_MESSAGES' ? parts.at(-3) : undefined;
  const fromName = /(?:^|[._-])([a-z]{2,3})(?:[_-][a-z]{2,4})?\.pot?$/i.exec(basename(file))?.[1];
  // One field per line; an empty "Language: " (a fresh template) says nothing.
  const fromHeader = /^Language:[ \t]*([A-Za-z]{2,3})(?![A-Za-z])/m.exec(header)?.[1];
  const lang = fromHeader ?? fromFolder ?? fromName;
  return { lang: langCode(lang), strings };
}
