// The check itself: files in, findings out. bin/leesbaar.js is the command line around it.
//
// Every file becomes a "document": a built page, a messages file or a dictionary module. Each
// document gets a reading ease score over all its sentences, and a finding for every sentence over
// the word limit, with where it came from (file, line, and for strings the key). The rule checks
// of rules.js (hard words, glossary, address, error messages) add their findings as `issues`.

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';

import { pattern } from './config.js';

import { readAndroid, readArb, readPo, readXcstrings } from './apps.js';
import { echoIssues } from './echo.js';
import { leftoverIssues } from './leftovers.js';
import { readHtml } from './html.js';
import { readMarkdown } from './markdown.js';
import { lintScores } from './lint.js';
import {
  abbreviationIssues,
  errorIssue,
  isErrorKey,
  linkIssue,
  rulesFor,
  sentenceIssues,
} from './rules.js';
import { addPairIssues } from './pairs.js';
import { addSpellingIssues, spellingForms } from './spellings.js';
import { addTypographyIssues } from './typography.js';
import { addTitleCaseIssues, isHeadingKey, nameWords } from './titlecase.js';
import { readJson, readModule } from './strings.js';
import { formulaName, langCode, readingEase, sentences, words } from './text.js';

export { readHtml } from './html.js';
export { readJson, readModule, plainIcu } from './strings.js';
export { readMarkdown, plainInline } from './markdown.js';
export { readAndroid, readArb, readPo, readXcstrings, plainAndroid } from './apps.js';
export { findConfig, loadConfig } from './config.js';
export * from './text.js';

/** The default sentence limit: the one Dutch B1 guidance and the online scans use. */
export const MAX_WORDS = 18;

/**
 * The default paragraph limit: 100 words, a hint. A sentence limit is the config's choice
 * ("paragraph": { "sentences": 5 }, Waalwijk's style guide): Dutch written in short sentences
 * reaches five quickly, and on silentpixel-site it flagged 51 paragraphs where 100 words flagged 11.
 */
export const PARAGRAPH = { words: 100 };

/**
 * The default run of text without a subheading: 300 words, a hint (HAN's checklist, item 9). On
 * silentpixel-site the longest runs were 529 words (the terms) and about 300 on the longest
 * articles, so it points at 6 of 48 pages.
 */
export const SUBHEADINGS = { words: 300 };

/**
 * The default gap in a split verb group (tangconstructie, HAN's checklist, item 19), under --lint:
 * a hint when more than this many words stand between the verb and the part that completes it.
 */
export const SPLIT_VERBS = { words: 7 };

/**
 * The hint for a sentence's widest split verb group over the limit, if any.
 * @param {[string, string, number][] | undefined} splits from the helper: first, last, gap
 * @param {number} limit
 */
export function splitVerbIssue(splits, limit) {
  const widest = (splits ?? []).reduce(
    (/** @type {[string, string, number] | null} */ w, s) => (!w || s[2] > w[2] ? s : w),
    null,
  );
  if (!widest || widest[2] <= limit) return null;
  const [first, last, gap] = widest;
  return {
    rule: 'split-verb',
    message: `"${first}" and "${last}" are ${gap} words apart: bring them closer, or split the sentence`,
    hint: true,
  };
}

/**
 * The longest run of a page's text without a heading between, when it is over the limit: one hint
 * per page, where the run starts. Headings do not count as words. A page whose only heading is
 * its title is one run.
 * @param {{ text: string, line: number, heading?: number }[]} units
 * @param {number} limit
 */
export function subheadingIssue(units, limit) {
  let best = { words: 0, start: -1 };
  let run = { words: 0, start: -1 };
  for (const [k, unit] of units.entries()) {
    if (unit.heading) {
      run = { words: 0, start: -1 };
      continue;
    }
    if (run.start < 0) run.start = k;
    run.words += words(unit.text).length;
    if (run.words > best.words) best = { ...run };
  }
  if (best.words <= limit) return null;
  const first = units[best.start];
  return {
    rule: 'subheadings',
    message: `${best.words} words without a subheading (limit ${limit}): add one where the topic changes`,
    hint: true,
    line: first.line,
    text: sentences(first.text)[0] ?? first.text,
  };
}

const WALKED = new Set(['.html', '.json', '.arb', '.xcstrings', '.po', '.pot', '.md', '.mdx']);
/** A repository's own Markdown, not a product's text: read only when named directly. */
const REPO_FILES =
  /^(readme|changelog|license|licence|contributing|code_of_conduct|security|claude|agents)(\.|$)/i;
const MODULES = new Set(['.ts', '.mts', '.js', '.mjs']);

/**
 * The files to read under the given paths. A directory is walked for .html, .md, .mdx, .json, .arb, .xcstrings and .po files (not a README
 * or other repository file),
 * skipping node_modules, 404.html, and files and folders that start with "." or "_" (Next's
 * _next, for one), and for Android's values files (res/values-nl/strings.xml) outside a build folder (whose merged
 * values hold every library's strings). A module (.ts, .js) is read only when named directly,
 * since a build folder is full of script bundles. A path with "*" names the files it matches ("*"
 * within a folder, "**" across folders: apps/**\/*-copy.ts), so modules too, and must match one.
 */
export function collect(paths) {
  const out = [];
  const seenFiles = new Set();
  const addFile = (/** @type {string} */ file) => {
    const key = safeReal(file);
    if (seenFiles.has(key)) return;
    seenFiles.add(key);
    out.push(file);
  };
  const safeStat = (/** @type {string} */ p) => {
    try {
      return statSync(p);
    } catch {
      return null;
    }
  };
  const safeReal = (/** @type {string} */ p) => {
    try {
      return realpathSync(p);
    } catch {
      return resolve(p);
    }
  };
  const visitedDirs = new Set();
  /** The files a glob matches, under the folder before its first "*". */
  const expand = (/** @type {string} */ glob) => {
    const full = resolve(glob).split(sep).join('/');
    const re = pattern(full, '/');
    let base = full.slice(0, full.lastIndexOf('/', full.indexOf('*')));
    if (/^[A-Za-z]:$/.test(base)) base += '/';
    /** @type {string[]} */
    const found = [];
    const seenDirs = new Set();
    const each = (/** @type {string} */ dir) => {
      if (!existsSync(dir)) return;
      const real = safeReal(dir);
      if (seenDirs.has(real)) return;
      seenDirs.add(real);
      for (const name of readdirSync(dir).sort()) {
        const file = join(dir, name);
        const st = safeStat(file);
        if (!st) continue;
        if (st.isDirectory()) {
          if (name !== 'node_modules' && !name.startsWith('.')) each(file);
        } else if (
          [...WALKED, ...MODULES, '.xml'].includes(extname(name).toLowerCase()) &&
          re.test(file.split(sep).join('/'))
        )
          found.push(file);
      }
    };
    each(base || '/');
    if (found.length === 0) throw new Error(`leesbaar: ${glob} matches no file`);
    return found;
  };
  const walk = (dir) => {
    const real = safeReal(dir);
    if (visitedDirs.has(real)) return;
    visitedDirs.add(real);
    for (const name of readdirSync(dir).sort()) {
      const file = join(dir, name);
      const st = safeStat(file);
      if (!st) continue;
      if (st.isDirectory()) {
        if (name === 'node_modules' || name.startsWith('.') || name.startsWith('_')) continue;
        walk(file);
      } else if (
        WALKED.has(extname(name).toLowerCase()) &&
        name !== '404.html' &&
        !name.startsWith('_') &&
        !REPO_FILES.test(name)
      ) {
        // A framework's own pages (Next's _not-found.html) are skipped as its folders are.
        addFile(file);
      } else if (isAndroidValues(file)) addFile(file);
    }
  };
  for (const path of paths) {
    if (path.includes('*')) {
      for (const f of expand(path)) addFile(f);
    } else {
      const st = safeStat(path);
      if (!st) throw new Error(`leesbaar: cannot read ${path} (no such file or folder)`);
      if (st.isDirectory()) walk(path);
      else if ([...WALKED, ...MODULES, '.xml'].includes(extname(path).toLowerCase())) addFile(path);
      else
        throw new Error(
          `leesbaar: cannot read ${path} (expected .html, .md, .mdx, .json, .arb, .xcstrings, .po, Android .xml, .ts or .js)`,
        );
    }
  }
  return out;
}

/** An Android values file in a project's own res folder: res/values-nl/strings.xml. */
function isAndroidValues(/** @type {string} */ file) {
  const parts = resolve(file).split(sep);
  return (
    extname(file).toLowerCase() === '.xml' &&
    /^values(-|$)/.test(parts.at(-2) ?? '') &&
    parts.at(-3) === 'res' &&
    !parts.includes('build')
  );
}

/**
 * A paragraph over the limit in words or sentences (HAN's checklist, item 7: short paragraphs).
 * A hint: a long paragraph can be the clearest way to make one point. Only paragraphs count: a
 * list item, a heading, a table cell or a string is never one.
 * @param {string} text @param {{ words?: number, sentences?: number }} limit
 * @param {string} [lang]
 */
export function paragraphIssue(text, limit, lang) {
  const counts = [];
  const n = words(text).length;
  if (limit.words && n > limit.words) counts.push(`${n} words (limit ${limit.words})`);
  const s = sentences(text, lang).length;
  if (limit.sentences && s > limit.sentences)
    counts.push(`${s} sentences (limit ${limit.sentences})`);
  if (counts.length === 0) return null;
  return {
    rule: 'long-paragraph',
    message: `paragraph of ${counts.join(' and ')}: split it where the point changes`,
    hint: true,
  };
}

/**
 * @typedef {{ kind: 'page' | 'strings', lang: string,
 *   units: { text: string, line: number, key: string | null, paragraph?: boolean,
 *     heading?: number, doubleSpace?: boolean }[],
 *   links?: { text: string, line: number }[], keys?: string[] }} Doc
 */

/**
 * A file's documents: one, except for a file that holds every language (iOS .xcstrings), which
 * gives one per language.
 * @returns {Promise<Doc[]>}
 */
async function read(/** @type {string} */ file) {
  const ext = extname(file).toLowerCase();
  if (ext === '.md' || ext === '.mdx') {
    const { lang, blocks, links } = readMarkdown(file);
    return [{ kind: 'page', lang, units: blocks.map((b) => ({ ...b, key: null })), links }];
  }
  if (ext === '.html') {
    const { lang, blocks, links } = readHtml(readFileSync(file, 'utf8'));
    // A part in another language (<div lang="nl"> on an English page) is a document of its own,
    // read with that language's formula and rules, as an .xcstrings file gives one per language.
    // The page's own language comes first; a part with no blocks (a "NL" switch link) is not one.
    // Parts are keyed by language code, so "en-GB" on an "en" page is the same document.
    /** @type {Map<string, Doc>} */
    const parts = new Map();
    const key = (/** @type {string | undefined} */ l) => langCode(l ?? lang) || lang;
    const part = (/** @type {string} */ k) => {
      if (!parts.has(k)) parts.set(k, { kind: 'page', lang: k, units: [], links: [] });
      return /** @type {Doc} */ (parts.get(k));
    };
    part(key(lang)).lang = lang;
    for (const { lang: l, ...b } of blocks) part(key(l)).units.push({ ...b, key: null });
    for (const { lang: l, ...link } of links)
      (parts.get(key(l))?.units.length ? part(key(l)) : part(key(lang))).links?.push(link);
    return [...parts.values()].filter((d, i) => i === 0 || d.units.length > 0);
  }
  if (ext === '.xcstrings')
    return readXcstrings(file).map(({ lang, strings }) => ({
      kind: 'strings',
      lang,
      units: strings,
    }));
  // A module may hold several languages (a catalogue keyed by language): one document each.
  const read =
    ext === '.json'
      ? [readJson(file)]
      : ext === '.arb'
        ? [readArb(file)]
        : ext === '.xml'
          ? [readAndroid(file)]
          : ext === '.po' || ext === '.pot'
            ? [readPo(file)]
            : await readModule(file);
  return read.map((/** @type {import('./apps.js').Strings} */ r) => ({
    kind: /** @type {const} */ ('strings'),
    lang: r.lang,
    units: r.strings,
    ...(r.keys ? { keys: r.keys } : {}),
  }));
}

/**
 * The paths a config names, with the language each stands for ("" for a plain list), resolved
 * against the config's folder.
 * @param {import('./config.js').Config} config @param {string} dir
 */
function configPaths(config, dir) {
  const paths = config.paths ?? [];
  const entries = Array.isArray(paths) ? [['', paths]] : Object.entries(paths);
  return entries.flatMap(([lang, list]) =>
    /** @type {string[]} */ (list).map((p) => ({ lang: String(lang), path: resolve(dir, p) })),
  );
}

/**
 * The words in a sentence a frequency list can judge, for the rare-word hint under --lint: those
 * that start in lower case. A capital starts a name, a sentence or an abbreviation, which the list
 * would call rare or the abbreviation hint already reads.
 */
export const rareCandidates = (/** @type {string} */ sentence) =>
  // Not in an address ("hello@silentpixel.net"), and not the first half of a compound cut short
  // ("opzeggings- en opschortingsrechten"): neither is a word as a reader meets it.
  [
    ...sentence
      .replace(/\S+@\S+|\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:nl|com|net|org|io|eu)\b\S*/g, ' ')
      .matchAll(/\p{L}+(?:-\p{L}+)*-?/gu),
  ]
    .map((m) => m[0])
    .filter((w) => w.length >= 3 && /^\p{Ll}/u.test(w) && !w.endsWith('-'))
    .map((w) => w.toLowerCase());

/** A sentence as LiNT expects one: three words or more, ending in a full stop, ! or ?. */
export const isProse = (/** @type {string} */ sentence) =>
  words(sentence).length >= 3 && /[.!?…]["'”’)]*$/u.test(sentence);

/**
 * Checks files and returns one result per document.
 * @param {string[]} paths files or directories; none means the config's paths
 * @param {{ maxWords?: number, lang?: string, only?: string, cwd?: string,
 *   config?: import('./config.js').Config, configDir?: string, lint?: boolean,
 *   lintWith?: { command?: string, helper?: string }, warn?: (message: string) => void }} options
 *   lang: the language for files that do not say (default "en"); only: keep one language.
 *   lint: also score Dutch documents with the LiNT helper (lint.js); when it cannot run, `warn`
 *   is told and the results keep Flesch-Douma only. lintWith: another Python or helper (tests).
 */
export async function check(paths, options = {}) {
  const config = options.config ?? {};
  const cwd = options.cwd ?? process.cwd();
  const dir = options.configDir ?? cwd;
  const maxWords = options.maxWords ?? config.maxWords ?? MAX_WORDS;
  const named = configPaths(config, dir);
  if (paths.length === 0) paths = named.map((n) => n.path);
  if (paths.length === 0)
    throw new Error('leesbaar: name a file or folder, or "paths" in the config');
  /** @type {{ words?: number, sentences?: number } | null} */
  const paragraph = config.paragraph === false ? null : { ...PARAGRAPH, ...config.paragraph };
  const subheadings =
    config.subheadings === false ? null : { ...SUBHEADINGS, ...config.subheadings };
  const splitVerbs = config.splitVerbs === false ? null : { ...SPLIT_VERBS, ...config.splitVerbs };
  const ignore = (config.ignore ?? []).map((g) => pattern(g, '/'));
  const ignoreKey = (config.ignoreKeys ?? []).map((g) => pattern(g, '.'));
  /** @type {Map<string, ReturnType<typeof rulesFor>>} */
  const rules = new Map();

  const results = [];
  /** Each Dutch result's sentences with where they came from, for the LiNT helper. */
  const dutch = new Map();
  /** Every word's spelling in the run, for the hint for one word spelled two ways. */
  /** @type {import('./spellings.js').Occurrence[]} */
  const spellings = [];
  /** Every strings file, to compare its languages. */
  /** @type {import('./pairs.js').StringsDoc[]} */
  const stringsDocs = [];
  /** Under --lint, each document's words with where each is first used, for the rare-word hint. */
  /** @type {{ lang: string, first: Map<string, { line: number, key: string | null, text: string }>, issues: object[] }[]} */
  const wordDocs = [];
  const rareWords = !!options.lint && config.rareWords !== false;
  /** Headings, and the words the run writes as names, for the title-case hint. */
  const titleCase = config.titleCase !== false;
  /** @type {import('./titlecase.js').Heading[]} */
  const headings = [];
  /** Every text, for the typography hints: some compare it with the rest of the run. */
  /** @type {import('./typography.js').Typeset[]} */
  const typeset = [];
  /** @type {Map<string, Set<string>>} */
  const names = new Map();
  /** @type {{ file: string, doc: Doc }[]} */
  const docs = [];
  for (const file of collect(paths)) {
    const fromDir = relative(dir, file).split(sep).join('/');
    if (ignore.some((re) => re.test(fromDir))) continue;
    for (const doc of await read(file)) docs.push({ file, doc });
  }
  for (const { file, doc } of docs) {
    // An Android values file of colours or themes has no text: not a document to report.
    if (extname(file).toLowerCase() === '.xml' && doc.units.length === 0) continue;
    // The file's own language, else the config's for the path it is under, else --lang.
    const under = named.find(
      (n) => n.lang && (resolve(file) === n.path || resolve(file).startsWith(n.path + sep)),
    );
    const lang = langCode(doc.lang) || langCode(under?.lang) || langCode(options.lang) || 'en';
    if (options.only && lang !== langCode(options.only)) continue;
    if (!rules.has(lang)) rules.set(lang, rulesFor(lang, config));
    const rule = /** @type {ReturnType<typeof rulesFor>} */ (rules.get(lang));

    const seen = new Set();
    /** @type {Set<string>} */
    const abbrs = new Set();
    const all = [];
    /** @type {{ sentence: string, line: number, key: string | null }[]} */
    const places = [];
    const long = [];
    const issues = [];
    const shown = relative(cwd, file).split(sep).join('/');
    /** @type {Map<string, { line: number, key: string | null, text: string }>} */
    const first = new Map();
    const judgeWords = rareWords && (lang === 'nl' || lang === 'en');
    // Markdown marks are the syntax of a Markdown source, not leftovers in it.
    const markdown = ['.md', '.mdx'].includes(extname(file).toLowerCase());
    const leftovers = config.leftovers === false ? null : { markdown: !markdown };
    for (const unit of doc.units) {
      const key = unit.key;
      if (key && ignoreKey.some((re) => re.test(key))) continue;
      const at = { line: unit.line, key: unit.key };
      const isHeading = !!unit.heading || (doc.kind === 'strings' && isHeadingKey(unit.key));
      // German capitalises every noun, so a heading of nouns looks like title case: no check.
      const caseCheck = titleCase && (lang === 'nl' || lang === 'en');
      if (caseCheck && isHeading) headings.push({ lang, text: unit.text, ...at, issues });
      if (caseCheck && !names.has(lang)) names.set(lang, new Set());
      if (config.typography !== false)
        typeset.push({
          lang,
          text: unit.text,
          doubleSpace: unit.doubleSpace,
          markdown,
          page: doc.kind === 'page',
          place: at,
          issues,
        });
      for (const sentence of sentences(unit.text, lang)) {
        if (caseCheck && !isHeading)
          for (const name of nameWords(sentence)) names.get(lang)?.add(name);
        // A sentence shown twice (a step in a list and again in its detail) counts once.
        if (seen.has(sentence)) continue;
        seen.add(sentence);
        all.push(sentence);
        // LiNT is a formula for running text: a label ("Naam", "Opslaan") is no sentence, and the
        // tagger reads a capitalised lone word as a name, which scores 0 (Nearwell, 2026-11-16).
        if (lang === 'nl' && isProse(sentence)) places.push({ sentence, ...at });
        const count = words(sentence).length;
        if (count > maxWords) long.push({ sentence, words: count, ...at });
        for (const issue of [
          ...sentenceIssues(sentence, rule),
          ...abbreviationIssues(sentence, rule, abbrs),
        ])
          issues.push({ ...issue, ...at, text: sentence });
        if (config.spellings !== false)
          for (const { form, key } of spellingForms(sentence, lang))
            spellings.push({
              lang,
              form,
              key,
              file: shown,
              place: { ...at, text: sentence },
              issues,
            });
        if (judgeWords)
          for (const word of rareCandidates(sentence))
            if (!first.has(word)) first.set(word, { ...at, text: sentence });
      }
      if (unit.paragraph && paragraph) {
        const issue = paragraphIssue(unit.text, paragraph, lang);
        if (issue)
          issues.push({ ...issue, ...at, text: sentences(unit.text, lang)[0] ?? unit.text });
      }
      if (isErrorKey(unit.key)) {
        const issue = errorIssue(unit.text, rule);
        if (issue) issues.push({ ...issue, ...at, text: unit.text });
      }
      if (leftovers)
        for (const issue of leftoverIssues(unit.text, lang, leftovers)) {
          // "TODO" is a leftover, not an abbreviation to explain: one finding, not two.
          const word = issue.message.match(/^"([A-Z]+)"/)?.[1];
          if (word)
            for (let i = issues.length - 1; i >= 0; i--)
              if (
                issues[i].rule === 'abbreviation' &&
                issues[i].line === at.line &&
                issues[i].key === at.key &&
                issues[i].message.startsWith(`"${word}"`)
              )
                issues.splice(i, 1);
          issues.push({ ...issue, ...at, text: unit.text });
        }
    }
    if (doc.kind === 'strings' && config.labelEcho !== false)
      issues.push(
        ...echoIssues(
          doc.units.filter((u) => !(u.key && ignoreKey.some((re) => re.test(u.key ?? '')))),
        ),
      );
    if (doc.kind === 'page' && subheadings) {
      const units = doc.units.filter(
        (u) => !(u.key && ignoreKey.some((re) => re.test(u.key ?? ''))),
      );
      const issue = subheadingIssue(units, subheadings.words);
      if (issue) issues.push({ ...issue, key: null });
    }
    for (const link of doc.links ?? []) {
      const issue = linkIssue(link.text, rule);
      if (issue) issues.push({ ...issue, line: link.line, key: null, text: link.text });
    }
    /** @type {Record<string, any>} */
    const result = {
      file: shown,
      kind: doc.kind,
      lang,
      formula: formulaName(lang),
      score: readingEase(all, lang),
      sentences: all.length,
      long,
      issues,
    };
    results.push(result);
    if (lang === 'nl' && places.length > 0) dutch.set(result, places);
    if (first.size > 0) wordDocs.push({ lang, first, issues });
    if (doc.kind === 'strings')
      stringsDocs.push({
        file,
        lang,
        units: doc.units.filter((u) => !(u.key && ignoreKey.some((re) => re.test(u.key ?? '')))),
        keys: doc.keys?.filter((k) => !ignoreKey.some((re) => re.test(k))),
        issues,
      });
  }
  addSpellingIssues(spellings);
  if (titleCase) addTitleCaseIssues(headings, names);
  addTypographyIssues(typeset);
  if (config.languageFiles !== false) addPairIssues(stringsDocs);

  if (options.lint && (dutch.size > 0 || wordDocs.length > 0)) {
    const entries = [...dutch.entries()];
    /** @type {Record<string, Set<string>>} */
    const asked = {};
    for (const { lang, first } of wordDocs)
      for (const word of first.keys()) (asked[lang] ??= new Set()).add(word);
    try {
      const reply = await lintScores(
        entries.map(([r, ps]) => ({ id: r.file, sentences: ps.map((p) => p.sentence) })),
        options.lintWith,
        wordDocs.length > 0
          ? Object.fromEntries(Object.entries(asked).map(([l, s]) => [l, [...s]]))
          : undefined,
      );
      // A rare word is a hint where a document first uses it: a reader may not know it.
      for (const { lang, first, issues } of wordDocs)
        for (const [word, place] of first) {
          const zipf = reply.rare?.[lang]?.[word];
          if (zipf !== undefined)
            issues.push({
              rule: 'rare-word',
              message: `"${word}" is a rare word (Zipf ${zipf}): explain it, or use a more common one`,
              hint: true,
              ...place,
            });
        }
      entries.forEach(([result, ps], i) => {
        const scored = reply.documents[i];
        // A split verb group is a hint where it is: the parse that finds it is the helper's.
        if (splitVerbs)
          scored.sentences.forEach(({ splits }, k) => {
            const issue = splitVerbIssue(splits, splitVerbs.words);
            const { sentence, line, key } = ps[k];
            if (issue) result.issues.push({ ...issue, line, key, text: sentence });
          });
        // Per sentence only in the JSON: the approximation's sentence scores are rough (the small
        // model mistags, every list counts as one dense clause), so no finding is made of them.
        result.lint = {
          engine: reply.engine,
          score: scored.score,
          level: scored.level,
          sentences: scored.sentences.map(({ score, level }, k) => ({ ...ps[k], score, level })),
        };
      });
    } catch (error) {
      options.warn?.(`leesbaar: ${/** @type {Error} */ (error).message} Flesch-Douma only.`);
    }
  }
  return results;
}
