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
//   leesbaar out/ --sarif                  SARIF 2.1.0 output for GitHub code scanning
//   leesbaar out/ --strict                 exit 1 on any finding but a hint
//   leesbaar out/ --lint                   also a LiNT score for Dutch (the Python helper)
//   leesbaar out/ --write-baseline         write today's findings to leesbaar.baseline.json
//   leesbaar out/ --baseline file          another baseline file
//   leesbaar out/ --github                 findings as GitHub annotations, in a workflow, and a
//                                          table on the run page ($GITHUB_STEP_SUMMARY)
//
// It warns by default: an existing site has long sentences an owner may choose to keep. The
// config's "fail": true does what --strict does. A hint (a finding with hint: true, such as "ze"
// for a thing) is shown but never fails a run: it is right often enough to be worth a look, and
// wrong often enough that blocking CI on it would teach a team to ignore the tool. Options on the command line win over the config.
// A baseline (src/baseline.js), found next to the config or in the current folder, hides the
// findings it lists, so --strict fails only on new ones.

import { appendFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import {
  applyBaseline,
  BASELINE_FILE,
  findBaseline,
  readBaseline,
  writeBaseline,
} from '../src/baseline.js';
import { check, findConfig, loadConfig, MAX_WORDS } from '../src/index.js';
import { toSarif } from '../src/sarif.js';
import { summary } from '../src/summary.js';

const USAGE = `usage: leesbaar [file or folder]... [--only nl|en] [--lang nl|en] [--max-words n]
                [--config file] [--lint] [--json | --sarif | --github] [--strict]
                [--baseline file] [--write-baseline]`;

/** @param {string[]} argv */
function parseArgs(argv) {
  /** @type {{ paths: string[], maxWords?: number, json: boolean, sarif: boolean, github: boolean, strict: boolean, lint?: boolean, only?: string, lang?: string, config?: string, baseline?: string, writeBaseline: boolean }} */
  const options = {
    paths: [],
    json: false,
    sarif: false,
    github: false,
    strict: false,
    writeBaseline: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${arg} needs a value`);
      return v;
    };
    if (arg === '--json') options.json = true;
    else if (arg === '--sarif') options.sarif = true;
    else if (arg === '--strict') options.strict = true;
    else if (arg === '--github') options.github = true;
    else if (arg === '--write-baseline') options.writeBaseline = true;
    else if (arg === '--baseline') options.baseline = value();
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
  if ([options.json, options.sarif, options.github].filter(Boolean).length > 1)
    throw new Error('--json, --sarif and --github do not go together');
  return options;
}

/** A path as the user would type it: from the current folder. */
const shown = (/** @type {string} */ file) => relative(process.cwd(), file).split(sep).join('/');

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

/**
 * A GitHub workflow command: an annotation GitHub shows on the file's line in a pull request.
 * Escaped as the runner expects: %, CR and LF everywhere, and : and , in a property.
 * @param {'notice' | 'warning' | 'error'} level @param {Record<string, any>} result @param {Record<string, any>} finding
 * @param {string} title @param {string} message
 */
function annotation(level, result, finding, title, message) {
  const data = (/** @type {string} */ s) =>
    s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const prop = (/** @type {string} */ s) => data(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
  const props = [`file=${prop(result.file)}`];
  if (finding.line) props.push(`line=${finding.line}`);
  props.push(`title=${prop(title)}`);
  const key = finding.key ? `${finding.key}: ` : '';
  return `::${level} ${props.join(',')}::${data(key + message)}`;
}

let results, loaded, maxWords, baseline;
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
  // The baseline: the one named, else one next to the config or in the current folder.
  const baselineFile = options.baseline ?? findBaseline(loaded?.dir ?? process.cwd()) ?? undefined;
  if (options.writeBaseline) {
    const file = options.baseline ?? join(loaded?.dir ?? process.cwd(), BASELINE_FILE);
    const count = writeBaseline(results, file, process.cwd());
    console.log(`leesbaar: wrote ${count} finding(s) to ${shown(file)}.`);
    process.exit(0);
  }
  if (baselineFile)
    baseline = {
      file: baselineFile,
      ...applyBaseline(results, readBaseline(baselineFile), baselineFile, process.cwd()),
    };
} catch (error) {
  console.error(/** @type {Error} */ (error).message);
  if (options.paths.length === 0 && !loaded) console.error(USAGE);
  process.exit(2);
}

const longCount = results.reduce((n, r) => n + r.long.length, 0);
const isHint = (/** @type {any} */ f) => f.hint === true;
const hintCount = results.reduce((n, r) => n + r.issues.filter(isHint).length, 0);
const issueCount = results.reduce((n, r) => n + r.issues.length, 0) - hintCount;
const failing = Boolean(options.strict || loaded?.config.fail);
if (options.json) {
  console.log(JSON.stringify({ maxWords, baseline, results }, null, 2));
} else if (options.sarif) {
  console.log(JSON.stringify(toSarif(results, { maxWords, failing }), null, 2));
} else {
  for (const r of results) {
    const counts = [];
    if (r.long.length) counts.push(`${r.long.length} long sentence(s)`);
    const hints = r.issues.filter(isHint).length;
    if (r.issues.length > hints) counts.push(`${r.issues.length - hints} other finding(s)`);
    if (hints) counts.push(`${hints} hint(s)`);
    const lint = r.lint ? `, LiNT ${r.lint.score ?? 'n/a'} (level ${r.lint.level ?? 'n/a'})` : '';
    const ease = r.formula ? `${r.formula} ${r.score ?? 'n/a'}` : 'n/a';
    const head = `${r.file} (${r.lang}): ${ease}${lint}`;
    console.log(counts.length ? `${head}, ${counts.join(', ')}` : head);
    // In a workflow, an annotation in place of each line: GitHub shows it in the log as well.
    const level = failing ? 'error' : 'warning';
    for (const f of r.long)
      console.log(
        options.github
          ? annotation(
              level,
              r,
              f,
              `leesbaar: over ${maxWords} words`,
              `${f.words} words: ${f.sentence}`,
            )
          : `  ${where(r, f)}: ${f.words} words: ${f.sentence}`,
      );
    for (const f of r.issues)
      console.log(
        options.github
          ? annotation(
              isHint(f) ? 'notice' : level,
              r,
              f,
              `leesbaar: ${f.rule}`,
              `${f.message}: ${f.text}`,
            )
          : `  ${where(r, f)}: ${isHint(f) ? 'hint: ' : ''}${f.message}: ${f.text}`,
      );
  }
  console.log(
    `\nleesbaar: ${results.length} document(s), ${longCount} sentence(s) over ${maxWords} words, ` +
      `${issueCount} other finding(s)${hintCount ? `, ${hintCount} hint(s)` : ''}` +
      `${baseline ? ' not in the baseline' : ''}.`,
  );
  if (baseline?.known)
    console.log(
      `leesbaar: ${baseline.known} finding(s) known from ${shown(baseline.file)} not shown.`,
    );
  if (baseline?.fixed)
    console.log(
      `leesbaar: ${baseline.fixed} baseline finding(s) not seen in this run (fixed, or not ` +
        'checked); --write-baseline drops them.',
    );
}
// On GitHub, the counts per rule and per file on the run page as well.
if (options.github && process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    summary(results, { maxWords, failing, baseline }),
  );
if (failing && longCount + issueCount > 0) process.exit(1);
