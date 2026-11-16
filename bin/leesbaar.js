#!/usr/bin/env node
// leesbaar: readability checks for websites and apps, in Dutch and English.
//
//   leesbaar out/                          every built page under out/
//   leesbaar messages/nl.json              an app's Dutch strings
//   leesbaar dictionaries/nl.ts            a dictionary module (named directly)
//   leesbaar                               the paths in leesbaar.config.json
//   leesbaar out/ --config other.json      another config file
//   leesbaar out/ --only nl                Dutch documents only
//   leesbaar out/ --max-words 20           a different sentence limit (default 18)
//   leesbaar out/ --lang nl                the language for files that do not say (default en)
//   leesbaar out/ --json                   the results as JSON, for scripts
//   leesbaar out/ --strict                 exit 1 on any finding
//   leesbaar out/ --lint                   also a LiNT score for Dutch (the Python helper)
//
// It warns by default: an existing site has long sentences an owner may choose to keep. The
// config's "fail": true does what --strict does. Options on the command line win over the config.

import { check, findConfig, loadConfig, MAX_WORDS } from '../src/index.js';

const USAGE = `usage: leesbaar [file or folder]... [--only nl|en] [--lang nl|en] [--max-words n]
                [--config file] [--lint] [--json] [--strict]`;

/** @param {string[]} argv */
function parseArgs(argv) {
  /** @type {{ paths: string[], maxWords?: number, json: boolean, strict: boolean, lint?: boolean, only?: string, lang?: string, config?: string }} */
  const options = { paths: [], json: false, strict: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${arg} needs a value`);
      return v;
    };
    if (arg === '--json') options.json = true;
    else if (arg === '--strict') options.strict = true;
    else if (arg === '--lint') options.lint = true;
    else if (arg === '--only') options.only = value();
    else if (arg === '--lang') options.lang = value();
    else if (arg === '--config') options.config = value();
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

let results, loaded, maxWords;
try {
  loaded = options.config ? loadConfig(options.config) : findConfig(process.cwd());
  const config = loaded?.config ?? {};
  maxWords = options.maxWords ?? config.maxWords ?? MAX_WORDS;
  results = await check(options.paths, {
    ...options,
    maxWords,
    config,
    configDir: loaded?.dir,
    lint: options.lint ?? config.lint,
    warn: (message) => console.error(message),
  });
} catch (error) {
  console.error(/** @type {Error} */ (error).message);
  if (options.paths.length === 0 && !loaded) console.error(USAGE);
  process.exit(2);
}

const longCount = results.reduce((n, r) => n + r.long.length, 0);
const issueCount = results.reduce((n, r) => n + r.issues.length, 0);
if (options.json) {
  console.log(JSON.stringify({ maxWords, results }, null, 2));
} else {
  for (const r of results) {
    const counts = [];
    if (r.long.length) counts.push(`${r.long.length} long sentence(s)`);
    if (r.issues.length) counts.push(`${r.issues.length} other finding(s)`);
    const lint = r.lint ? `, LiNT ${r.lint.score ?? 'n/a'} (level ${r.lint.level ?? 'n/a'})` : '';
    const head = `${r.file} (${r.lang}): ${r.formula} ${r.score ?? 'n/a'}${lint}`;
    console.log(counts.length ? `${head}, ${counts.join(', ')}` : head);
    for (const f of r.long) console.log(`  ${where(r, f)}: ${f.words} words: ${f.sentence}`);
    for (const f of r.issues) console.log(`  ${where(r, f)}: ${f.message}: ${f.text}`);
  }
  console.log(
    `\nleesbaar: ${results.length} document(s), ${longCount} sentence(s) over ${maxWords} words, ` +
      `${issueCount} other finding(s).`,
  );
}
if ((options.strict || loaded?.config.fail) && longCount + issueCount > 0) process.exit(1);
