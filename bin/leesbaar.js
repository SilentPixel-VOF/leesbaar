#!/usr/bin/env node
// leesbaar: readability checks for websites and apps, in Dutch and English.
//
//   leesbaar out/                          every built page under out/
//   leesbaar messages/nl.json              an app's Dutch strings
//   leesbaar dictionaries/nl.ts            a dictionary module (named directly)
//   leesbaar out/ --only nl                Dutch documents only
//   leesbaar out/ --max-words 20           a different sentence limit (default 18)
//   leesbaar out/ --lang nl                the language for files that do not say (default en)
//   leesbaar out/ --json                   the results as JSON, for scripts
//   leesbaar out/ --strict                 exit 1 when any sentence is over the limit
//
// It warns by default: an existing site has long sentences an owner may choose to keep.

import { check, MAX_WORDS } from '../src/index.js';

const USAGE = `usage: leesbaar <file or folder>... [--only nl|en] [--lang nl|en] [--max-words n]
                [--json] [--strict]`;

/** @param {string[]} argv */
function parseArgs(argv) {
  /** @type {{ paths: string[], maxWords: number, json: boolean, strict: boolean, only?: string, lang?: string }} */
  const options = { paths: [], maxWords: MAX_WORDS, json: false, strict: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${arg} needs a value`);
      return v;
    };
    if (arg === '--json') options.json = true;
    else if (arg === '--strict') options.strict = true;
    else if (arg === '--only') options.only = value();
    else if (arg === '--lang') options.lang = value();
    else if (arg === '--max-words') {
      options.maxWords = Number(value());
      if (!Number.isInteger(options.maxWords) || options.maxWords < 1)
        throw new Error('--max-words needs a whole number above 0');
    } else if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      process.exit(0);
    } else if (arg.startsWith('-')) throw new Error(`unknown option ${arg}`);
    else options.paths.push(arg);
  }
  if (options.paths.length === 0) throw new Error('name at least one file or folder');
  return options;
}

function where(result, finding) {
  const line = finding.line ? `:${finding.line}` : '';
  const key = finding.key ? ` (${finding.key})` : '';
  return `${result.file}${line}${key}`;
}

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`leesbaar: ${/** @type {Error} */ (error).message}\n${USAGE}`);
  process.exit(2);
}

let results;
try {
  results = await check(options.paths, options);
} catch (error) {
  console.error(/** @type {Error} */ (error).message);
  process.exit(2);
}

const longCount = results.reduce((n, r) => n + r.long.length, 0);
if (options.json) {
  console.log(JSON.stringify({ maxWords: options.maxWords, results }, null, 2));
} else {
  for (const r of results) {
    const head = `${r.file} (${r.lang}): ${r.formula} ${r.score ?? 'n/a'}`;
    console.log(r.long.length ? `${head}, ${r.long.length} long sentence(s)` : head);
    for (const f of r.long) console.log(`  ${where(r, f)}: ${f.words} words: ${f.sentence}`);
  }
  console.log(
    `\nleesbaar: ${results.length} document(s), ${longCount} sentence(s) over ${options.maxWords} words.`,
  );
}
if (options.strict && longCount > 0) process.exit(1);
