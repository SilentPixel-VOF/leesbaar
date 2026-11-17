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

import { readable, toStrings } from './strings.js';
import { langCode } from './text.js';

/** @typedef {{ lang: string, strings: { key: string, text: string, line: number }[] }} Strings */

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
  return { lang: langCode(locale), strings: toStrings(source, messages) };
}

/** @type {Record<string, string>} */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** One XML entity: a named one, or a number (&#233; &#xE9;). */
function entity(/** @type {string} */ all, /** @type {string} */ name) {
  if (name[0] !== '#') return ENTITIES[name] ?? all;
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  return Number.isFinite(code) ? String.fromCodePoint(code) : all;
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
  const add = (/** @type {string} */ key, /** @type {string} */ raw, /** @type {number} */ at) => {
    const text = readable(plainAndroid(raw));
    if (text !== null) strings.push({ key, text, line: lineAt(at) });
  };
  const element = /<(string|plurals|string-array)(\s[^>]*)?>([\s\S]*?)<\/\1\s*>/g;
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
    [...body.matchAll(/<item(\s[^>]*)?>([\s\S]*?)<\/item\s*>/g)].forEach((item, i) => {
      const at = bodyAt + /** @type {number} */ (item.index);
      if (kind === 'string-array') add(`${name}.${i}`, item[2], at);
      else if (attr(item[1] ?? '', 'quantity') === 'other') add(name, item[2], at);
    });
  }
  const folder = /^values-(?:b\+)?([a-z]{2,3})(?:$|[-+])/i.exec(basename(dirname(file)))?.[1];
  return { lang: langCode(folder), strings };
}
