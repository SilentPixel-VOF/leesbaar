// SARIF 2.1.0 output for GitHub code scanning and other static-analysis viewers.
// Schema: https://json.schemastore.org/sarif-2.1.0.json

import { readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
const INFO_URI = 'https://github.com/SilentPixel-VOF/leesbaar';

/** Normalize a file path to a forward-slash URI relative to cwd. */
function artifactUri(/** @type {string} */ file, /** @type {string} */ cwd) {
  const rel = relative(cwd, file).split(sep).join('/');
  return rel.startsWith('..') ? file.split(sep).join('/') : rel;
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
      ensureRule(ruleId, f.message || ruleId);
      const key = f.key ? `${f.key}: ` : '';
      sarifResults.push({
        ruleId,
        level: f.hint === true ? 'note' : defaultLevel,
        message: { text: `${key}${f.message}: ${f.text}` },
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
