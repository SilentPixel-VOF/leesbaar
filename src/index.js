// The check itself: files in, findings out. bin/leesbaar.js is the command line around it.
//
// Every file becomes a "document": a built page, a messages file or a dictionary module. Each
// document gets a reading ease score over all its sentences, and a finding for every sentence over
// the word limit, with where it came from (file, line, and for strings the key).

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

import { readHtml } from './html.js';
import { readJson, readModule } from './strings.js';
import { formulaName, langCode, readingEase, sentences, words } from './text.js';

export { readHtml } from './html.js';
export { readJson, readModule, plainIcu } from './strings.js';
export * from './text.js';

/** The default sentence limit: the one Dutch B1 guidance and the online scans use. */
export const MAX_WORDS = 18;

const WALKED = new Set(['.html', '.json']);
const MODULES = new Set(['.ts', '.mts', '.js', '.mjs']);

/**
 * The files to read under the given paths. A directory is walked for .html and .json files,
 * skipping node_modules, 404.html, and files and folders that start with "." or "_" (Next's
 * _next, for one). A module
 * (.ts, .js) is read only when named directly, since a build folder is full of script bundles.
 */
export function collect(paths) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const file = join(dir, name);
      if (statSync(file).isDirectory()) {
        if (name === 'node_modules' || name.startsWith('.') || name.startsWith('_')) continue;
        walk(file);
      } else if (WALKED.has(extname(name)) && name !== '404.html' && !name.startsWith('_')) {
        // A framework's own pages (Next's _not-found.html) are skipped as its folders are.
        out.push(file);
      }
    }
  };
  for (const path of paths) {
    if (statSync(path).isDirectory()) walk(path);
    else if (WALKED.has(extname(path)) || MODULES.has(extname(path))) out.push(path);
    else throw new Error(`leesbaar: cannot read ${path} (expected .html, .json, .ts or .js)`);
  }
  return out;
}

async function read(file) {
  const ext = extname(file);
  if (ext === '.html') {
    const { lang, blocks } = readHtml(readFileSync(file, 'utf8'));
    return { kind: 'page', lang, units: blocks.map((b) => ({ ...b, key: null })) };
  }
  const { lang, strings } = ext === '.json' ? readJson(file) : await readModule(file);
  return { kind: 'strings', lang, units: strings };
}

/**
 * Checks files and returns one result per document.
 * @param {string[]} paths files or directories
 * @param {{ maxWords?: number, lang?: string, only?: string, cwd?: string }} options
 *   lang: the language for files that do not say (default "en"); only: keep one language.
 */
export async function check(paths, options = {}) {
  const maxWords = options.maxWords ?? MAX_WORDS;
  const cwd = options.cwd ?? process.cwd();
  const results = [];
  for (const file of collect(paths)) {
    const doc = await read(file);
    const lang = langCode(doc.lang) || langCode(options.lang) || 'en';
    if (options.only && lang !== options.only) continue;

    const seen = new Set();
    const all = [];
    const long = [];
    for (const unit of doc.units) {
      for (const sentence of sentences(unit.text)) {
        // A sentence shown twice (a step in a list and again in its detail) counts once.
        if (seen.has(sentence)) continue;
        seen.add(sentence);
        all.push(sentence);
        const count = words(sentence).length;
        if (count > maxWords) long.push({ sentence, words: count, line: unit.line, key: unit.key });
      }
    }
    results.push({
      file: relative(cwd, file).split(sep).join('/'),
      kind: doc.kind,
      lang,
      formula: formulaName(lang),
      score: readingEase(all, lang),
      sentences: all.length,
      long,
    });
  }
  return results;
}
