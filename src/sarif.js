// SARIF 2.1.0 output for GitHub code scanning and other static-analysis viewers.
// Schema: https://json.schemastore.org/sarif-2.1.0.json

import { readFileSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
const INFO_URI = 'https://github.com/SilentPixel-VOF/leesbaar';

/** Static descriptions per rule id so one finding's text never becomes the global rule description. */
const RULE_DESCRIPTIONS = {
  'long-sentence': 'Sentence exceeds the configured word limit',
  'hard-word': 'Word or phrase with a plainer alternative',
  'form-of-address': 'Inconsistent form of address (u vs je)',
  glossary: 'Term differs from the project glossary',
  'error-action': 'Error message does not tell the reader what to do next',
  'pronoun-ze': 'Uses "ze" or "haar" to refer to a thing',
  passive: 'Passive voice construction',
  abbreviation: 'Unexplained abbreviation at first use',
  naamwoordstijl: 'Nominalised phrasing where a verb reads easier',
  'double-negative': 'Double negative phrasing',
  'long-list': 'Long inline list that may read easier as bullets',
  'question-list': 'List of questions where a statement belongs',
  contrast: 'Unnecessary contrast framing',
  'label-echo': 'Description repeats its label',
  leftover: 'Placeholder, chatbot or unrendered Markdown text',
  'vague-link': 'Link text does not describe its destination',
  'rare-word': 'Rare word that may be unfamiliar to readers',
  'split-verb': 'Long split verb group (tangconstructie)',
  'long-paragraph': 'Paragraph exceeds the word limit',
  subheadings: 'Long run of words without a subheading',
  'title-case': 'Heading written in title case',
  typography: 'Typography slip, such as a straight quote among curly ones',
  'missing-key': 'Translation key missing in one language',
  placeholders: 'Placeholder mismatch between languages',
  'same-text': 'Text identical to the source language',
  'longer-translation': 'Translation significantly longer than the source',
  spelling: 'Inconsistent spelling across files',
};

/** Normalize a file path to a valid RFC 3986 URI reference relative to cwd when possible. */
function artifactUri(/** @type {string} */ file, /** @type {string} */ cwd) {
  let target = file;
  if (isAbsolute(file)) {
    const rel = relative(cwd, file);
    if (!rel.startsWith('..') && !isAbsolute(rel)) target = rel;
    else return pathToFileURL(file).href;
  }
  return target
    .split(/[/\\]/)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

/**
 * Convert check() results into a SARIF 2.1.0 log object.
 * @param {any[]} results
 * @param {{ maxWords: number, failing?: boolean, cwd?: string }} options
 */
export function toSarif(results, { maxWords, failing = false, cwd = process.cwd() }) {
  /** @type {Map<string, { id: string, shortDescription: { text: string } }>} */
  const rules = new Map();
  /** @type {any[]} */
  const sarifResults = [];
  const defaultLevel = failing ? 'error' : 'warning';

  const ensureRule = (/** @type {string} */ id, /** @type {string} */ description) => {
    if (!rules.has(id)) rules.set(id, { id, shortDescription: { text: description } });
  };

  for (const r of results) {
    const uri = artifactUri(r.file, cwd);
    for (const f of r.long) {
      const ruleId = 'long-sentence';
      ensureRule(ruleId, `Sentence longer than ${maxWords} words`);
      const key = f.key ? `${f.key}: ` : '';
      sarifResults.push({
        ruleId,
        level: defaultLevel,
        message: { text: `${key}${f.words} words (limit ${maxWords}): ${f.sentence}` },
        locations: [
          {
            physicalLocation: {
              artifactLocation: { uri },
              region: { startLine: f.line && f.line > 0 ? f.line : 1 },
            },
          },
        ],
      });
    }
    for (const f of r.issues) {
      const ruleId = String(f.rule || 'readability');
      ensureRule(ruleId, RULE_DESCRIPTIONS[ruleId] ?? `Readability rule: ${ruleId}`);
      const key = f.key ? `${f.key}: ` : '';
      const snippet = f.text ? `: ${f.text}` : '';
      sarifResults.push({
        ruleId,
        level: f.hint === true ? 'note' : defaultLevel,
        message: { text: `${key}${f.message}${snippet}` },
        locations: [
          {
            physicalLocation: {
              artifactLocation: { uri },
              region: { startLine: f.line && f.line > 0 ? f.line : 1 },
            },
          },
        ],
      });
    }
  }

  return {
    $schema: SCHEMA,
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'leesbaar',
            version,
            informationUri: INFO_URI,
            rules: [...rules.values()],
          },
        },
        results: sarifResults,
      },
    ],
  };
}
