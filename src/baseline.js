// The baseline: the findings a project already has, written down once, so that a run (in CI, in a
// hook) reports only what is new. An existing site has long sentences its owners may keep for now;
// without a baseline, `--strict` would fail on all of them from the first day.
//
//   leesbaar out --write-baseline     writes leesbaar.baseline.json with every current finding
//   leesbaar out --strict             fails only on findings that are not in it
//
// A finding is matched by its file, its key, its rule and its text, never by its line: a sentence
// that moves down a page is the same finding, and a sentence that is edited is a new one, checked
// again. Each entry stands for one finding, so a second copy of a known sentence is still new.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

export const BASELINE_FILE = 'leesbaar.baseline.json';

/** @typedef {{ file: string, key: string | null, rule: string, message?: string, text: string }} Entry */

/**
 * Every finding in the results as a baseline entry, in the results' order, each with the finding
 * it came from. A long sentence is matched without its word count, so a new limit does not make
 * a known sentence new.
 * @param {Record<string, any>[]} results @param {string} cwd @param {string} dir the baseline's folder
 */
function entries(results, cwd, dir) {
  return results.flatMap((r) => {
    const file = relative(dir, resolve(cwd, r.file)).split(sep).join('/');
    return [
      ...r.long.map((/** @type {any} */ f) => ({
        entry: { file, key: f.key ?? null, rule: 'long-sentence', text: f.sentence },
        result: r,
        finding: f,
      })),
      ...r.issues.map((/** @type {any} */ f) => ({
        entry: { file, key: f.key ?? null, rule: f.rule, message: f.message, text: f.text },
        result: r,
        finding: f,
      })),
    ];
  });
}

const id = (/** @type {Entry} */ e) =>
  JSON.stringify([e.file, e.key ?? null, e.rule, e.message ?? null, e.text]);

/** The baseline in this folder, if there is one. */
export function findBaseline(/** @type {string} */ dir) {
  const file = resolve(dir, BASELINE_FILE);
  return existsSync(file) ? file : null;
}

/**
 * Reads a baseline file. Throws naming the file when it is not one.
 * @returns {Entry[]}
 */
export function readBaseline(/** @type {string} */ file) {
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`leesbaar: cannot read ${file}: ${/** @type {Error} */ (error).message}`);
  }
  const ok = (/** @type {any} */ e) =>
    e &&
    typeof e.file === 'string' &&
    (e.key === null || typeof e.key === 'string') &&
    typeof e.rule === 'string' &&
    typeof e.text === 'string';
  if (!Array.isArray(data?.findings) || !data.findings.every(ok))
    throw new Error(`leesbaar: ${file} is not a baseline (write one with --write-baseline)`);
  return data.findings;
}

/**
 * Writes every finding in the results to a baseline file, sorted so that a rewrite changes only
 * the lines that changed. Returns how many it wrote.
 * @param {Record<string, any>[]} results @param {string} file @param {string} cwd
 */
export function writeBaseline(results, file, cwd) {
  const list = entries(results, cwd, dirname(resolve(file))).map((e) => e.entry);
  list.sort((a, b) => (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0));
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, JSON.stringify({ leesbaar: 1, findings: list }, null, 2) + '\n');
  return list.length;
}

/**
 * Removes the findings the baseline knows from the results, in place. Returns how many were known,
 * and how many baseline entries matched nothing: text that was fixed or removed since.
 * @param {Record<string, any>[]} results @param {Entry[]} baseline
 * @param {string} file the baseline file @param {string} cwd
 */
export function applyBaseline(results, baseline, file, cwd) {
  /** @type {Map<string, number>} */
  const left = new Map();
  for (const e of baseline) left.set(id(e), (left.get(id(e)) ?? 0) + 1);
  let known = 0;
  const drop = new Set();
  for (const { entry, finding } of entries(results, cwd, dirname(resolve(file)))) {
    const n = left.get(id(entry)) ?? 0;
    if (n === 0) continue;
    left.set(id(entry), n - 1);
    drop.add(finding);
    known++;
  }
  for (const r of results) {
    r.long = r.long.filter((/** @type {any} */ f) => !drop.has(f));
    r.issues = r.issues.filter((/** @type {any} */ f) => !drop.has(f));
  }
  const fixed = [...left.values()].reduce((a, b) => a + b, 0);
  return { known, fixed };
}
