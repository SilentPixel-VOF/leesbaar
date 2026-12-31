import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/leesbaar.js', import.meta.url));
// Without the CI's own $GITHUB_STEP_SUMMARY, so a test never writes on the real run page.
const ENV = { ...process.env, GITHUB_STEP_SUMMARY: '' };
const run = (...args) =>
  spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', env: ENV });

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

const app = mkdtempSync(join(tmpdir(), 'leesbaar-config-'));
mkdirSync(join(app, 'messages'));
writeFileSync(
  join(app, 'messages', 'strings.json'),
  JSON.stringify(
    {
      intro: 'Indien u wilt, laad de batterij op.',
      errors: { tooLong: 'Dit is te lang.', empty: 'Vul een naam in.' },
      legal: { body: 'Indien nodig.' },
    },
    null,
    2,
  ),
);
const configure = (/** @type {object} */ config) =>
  writeFileSync(join(app, 'leesbaar.config.json'), JSON.stringify(config));
const runIn = (/** @type {string[]} */ ...args) =>
  spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', cwd: app, env: ENV });

test('the config names the paths, their language and the rules', () => {
  configure({
    paths: { nl: ['messages'] },
    address: 'je',
    glossary: { nl: { accu: ['batterij'] } },
    ignoreKeys: ['legal'],
  });
  const out = runIn('--json');
  assert.equal(out.status, 0, out.stderr);
  const [result] = JSON.parse(out.stdout).results;
  assert.equal(result.lang, 'nl');
  assert.deepEqual(result.issues.map((i) => `${i.key} ${i.rule}`).sort(), [
    'errors.tooLong error-message',
    'intro address',
    'intro glossary',
    'intro hard-word',
  ]);
  assert.match(runIn().stdout, /strings\.json:2 \(intro\): "indien" has a plainer word: als/);
});

test('"fail" in the config fails like --strict, and a bad config exits 2', () => {
  configure({ paths: { nl: ['messages'] }, fail: true });
  assert.equal(runIn().status, 1);
  configure({ paths: { nl: ['messages'] }, maxWord: 20 });
  const typo = runIn();
  assert.equal(typo.status, 2);
  assert.match(typo.stderr, /unknown field "maxWord"/);
  configure({ address: 'jij' });
  assert.match(runIn('messages').stderr, /"address" must be "je" or "u"/);
  configure({});
  assert.match(runIn().stderr, /name a file or folder/);
});

test('a hint is shown, a notice under --github, and never fails --strict', () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-hint-'));
  const page = join(dir, 'index.html');
  writeFileSync(
    page,
    '<html lang="nl"><main><p>Ze bewaart wat iemand had ingetypt.</p></main></html>',
  );
  const out = run(page, '--strict');
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /index\.html:1: hint: "ze bewaart": if "ze" stands for a thing/);
  assert.match(out.stdout, /0 other finding\(s\), 1 hint\(s\)\./);
  assert.match(run(page, '--github').stdout, /^::notice file=.*title=leesbaar%3A thing-pronoun::/m);
  const [result] = JSON.parse(run(page, '--json').stdout).results;
  assert.equal(result.issues[0].hint, true);
});

test('--github writes counts per rule and per file to the step summary', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'leesbaar-summary-')), 'summary.md');
  writeFileSync(file, '# Earlier step\n');
  const out = spawnSync(process.execPath, [BIN, site, '--github'], {
    encoding: 'utf8',
    env: { ...ENV, GITHUB_STEP_SUMMARY: file },
  });
  assert.equal(out.status, 0, out.stderr);
  const md = readFileSync(file, 'utf8');
  assert.match(md, /^# Earlier step\n## leesbaar\n/); // appended, not overwritten
  assert.match(md, /2 document\(s\) checked, 1 with something to look at: 1 finding\(s\)/);
  assert.match(md, /\| long sentence \(over 18 words\) \| 1 \| 0 \|/);
  assert.match(md, /nl\/index\.html \| nl \| Flesch-Douma \d+ \| 1 \| 0 \| 0 \|/);
  assert.doesNotMatch(md, /index\.html \| en/); // a file with nothing to look at is left out
  // Not without --github.
  writeFileSync(file, '');
  spawnSync(process.execPath, [BIN, site], { env: { ...ENV, GITHUB_STEP_SUMMARY: file } });
  assert.equal(readFileSync(file, 'utf8'), '');
});

test('an unsupported language skips scoring cleanly across CLI, --json and --sarif', () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-lang-'));
  const file = join(dir, 'fr.html');
  const longFr =
    'Ceci est une phrase volontairement longue avec beaucoup trop de mots pour tester la limite de dix-huit mots sans erreur.';
  writeFileSync(file, `<html lang="fr"><main><p>${longFr}</p></main></html>`);

  const plain = run(file);
  assert.equal(plain.status, 0, plain.stderr);
  assert.match(plain.stdout, /fr\.html \(fr\): n\/a, 1 long sentence\(s\)/);
  assert.doesNotMatch(plain.stdout, /Flesch|null/);

  const jsonOut = run(file, '--json');
  assert.equal(jsonOut.status, 0, jsonOut.stderr);
  const [res] = JSON.parse(jsonOut.stdout).results;
  assert.equal(res.lang, 'fr');
  assert.equal(res.formula, null);
  assert.equal(res.score, null);
  assert.equal(res.long.length, 1);

  const sarifOut = run(file, '--sarif');
  assert.equal(sarifOut.status, 0, sarifOut.stderr);
  const sarif = JSON.parse(sarifOut.stdout);
  assert.equal(sarif.version, '2.1.0');
  assert.equal(sarif.runs[0].results.length, 1);
});
