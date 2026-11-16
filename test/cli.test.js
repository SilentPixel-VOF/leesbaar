import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/leesbaar.js', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });

const LONG =
  'Dit is een heel lange zin met veel te veel woorden erin, zodat hij ruim over de grens van achttien woorden gaat.';

const site = mkdtempSync(join(tmpdir(), 'leesbaar-cli-'));
mkdirSync(join(site, 'nl'));
mkdirSync(join(site, '_next'));
writeFileSync(
  join(site, 'index.html'),
  '<html lang="en"><main><p>Short and clear.</p></main></html>',
);
writeFileSync(join(site, 'nl', 'index.html'), `<html lang="nl"><main><p>${LONG}</p></main></html>`);
writeFileSync(
  join(site, '_next', 'skip.html'),
  `<html lang="nl"><main><p>${LONG}</p></main></html>`,
);
writeFileSync(join(site, '_not-found.html'), `<html lang="nl"><main><p>${LONG}</p></main></html>`);
writeFileSync(join(site, '404.html'), `<html lang="nl"><main><p>${LONG}</p></main></html>`);

test('reports the long sentence with its file and line, skipping framework files', () => {
  const out = run(site);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /nl\/index\.html:1: 22 words: Dit is een heel lange zin/);
  assert.match(out.stdout, /2 document\(s\), 1 sentence\(s\) over 18 words/);
  assert.doesNotMatch(out.stdout, /_next|_not-found|404/);
});

test('--strict fails on a long sentence and passes without one', () => {
  assert.equal(run(site, '--strict').status, 1);
  assert.equal(run(site, '--strict', '--only', 'en').status, 0);
  assert.equal(run(site, '--strict', '--max-words', '30').status, 0);
});

test('--json gives the results for scripts', () => {
  const out = run(site, '--json', '--only', 'nl');
  const { maxWords, results } = JSON.parse(out.stdout);
  assert.equal(maxWords, 18);
  assert.equal(results.length, 1);
  assert.equal(results[0].formula, 'Flesch-Douma');
  assert.equal(results[0].long[0].words, 22);
});

test('a bad option or a missing path exits 2 with the usage', () => {
  assert.equal(run('--max-words', 'x', site).status, 2);
  assert.equal(run().status, 2);
  assert.match(run('--nope', site).stderr, /unknown option --nope/);
});
