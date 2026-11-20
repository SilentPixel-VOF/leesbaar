import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/leesbaar.js', import.meta.url));

const LONG =
  'Dit is een heel lange zin met veel te veel woorden erin, zodat hij ruim over de grens van achttien woorden gaat.';
const NEW =
  'Dit is een nieuwe zin die veel te lang is omdat hij met opzet ruim over de grens van achttien woorden heen gaat.';

/** A project with one Dutch page and one strings file, run from its own folder. */
function project() {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-baseline-'));
  mkdirSync(join(dir, 'out'));
  mkdirSync(join(dir, 'messages'));
  const page = (/** @type {string[]} */ ...ps) =>
    writeFileSync(
      join(dir, 'out', 'index.html'),
      `<html lang="nl"><main>\n${ps.map((p) => `<p>${p}</p>`).join('\n')}\n</main></html>`,
    );
  const strings = (/** @type {object} */ s) =>
    writeFileSync(join(dir, 'messages', 'nl.json'), JSON.stringify(s, null, 2));
  const run = (/** @type {string[]} */ ...args) =>
    spawnSync(process.execPath, [BIN, 'out', 'messages', ...args], { encoding: 'utf8', cwd: dir });
  return { dir, page, strings, run };
}

test('a baseline hides the findings it lists, and --strict fails only on new ones', () => {
  const p = project();
  p.page(LONG);
  p.strings({ intro: 'Indien u wilt.', errors: { bad: 'Dit is fout.' } });
  assert.equal(p.run('--strict').status, 1);

  const wrote = p.run('--write-baseline');
  assert.equal(wrote.status, 0, wrote.stderr);
  assert.match(wrote.stdout, /wrote 3 finding\(s\) to leesbaar\.baseline\.json/);
  const { findings } = JSON.parse(readFileSync(join(p.dir, 'leesbaar.baseline.json'), 'utf8'));
  assert.deepEqual(findings.map((/** @type {any} */ f) => `${f.file} ${f.rule}`).sort(), [
    'messages/nl.json error-message',
    'messages/nl.json hard-word',
    'out/index.html long-sentence',
  ]);

  const quiet = p.run('--strict');
  assert.equal(quiet.status, 0, quiet.stdout);
  assert.match(
    quiet.stdout,
    /0 sentence\(s\) over 18 words, 0 other finding\(s\) not in the baseline/,
  );
  assert.match(quiet.stdout, /3 finding\(s\) known from leesbaar\.baseline\.json not shown/);

  // A sentence that moves down the page is still known; a new one is not.
  p.page('Een korte zin.', 'Nog een.', NEW, LONG);
  const added = p.run('--strict');
  assert.equal(added.status, 1);
  assert.match(added.stdout, /out\/index\.html:4: 23 words: Dit is een nieuwe zin/);
  assert.doesNotMatch(added.stdout, /heel lange zin/);
  assert.match(
    added.stdout,
    /1 sentence\(s\) over 18 words, 0 other finding\(s\) not in the baseline/,
  );
});

test('an edited sentence is new, a fixed one is counted, and a new limit changes nothing', () => {
  const p = project();
  p.page(LONG);
  p.strings({ intro: 'Hallo.' });
  p.run('--write-baseline');
  assert.equal(p.run('--strict', '--max-words', '16').status, 0);

  p.page(LONG.replace('heel lange', 'erg lange'));
  assert.equal(p.run('--strict').status, 1);

  p.page('Kort.');
  const fixed = p.run('--strict');
  assert.equal(fixed.status, 0);
  assert.match(fixed.stdout, /1 baseline finding\(s\) not seen in this run/);
});

test('the same sentence in another file or under another key is new', () => {
  const p = project();
  p.strings({ a: 'Indien u wilt.' });
  p.page('Kort.');
  p.run('--write-baseline');
  writeFileSync(join(p.dir, 'messages', 'nl-extra.json'), JSON.stringify({ a: 'Indien u wilt.' }));
  const copied = p.run('--strict');
  assert.equal(copied.status, 1);
  assert.match(copied.stdout, /nl-extra\.json:1 \(a\): "indien" has a plainer word/);
  assert.doesNotMatch(copied.stdout, /messages\/nl\.json:/);

  writeFileSync(join(p.dir, 'messages', 'nl-extra.json'), '{}');
  p.strings({ b: 'Indien u wilt.' });
  const moved = p.run('--strict');
  assert.equal(moved.status, 1);
  assert.match(moved.stdout, /nl\.json:2 \(b\): "indien" has a plainer word/);
});

test('--baseline names another file, and a file that is not a baseline exits 2', () => {
  const p = project();
  p.page(LONG);
  p.strings({});
  p.run('--write-baseline', '--baseline', 'ci/known.json');
  assert.equal(existsSync(join(p.dir, 'leesbaar.baseline.json')), false);
  assert.equal(p.run('--strict').status, 1);
  assert.equal(p.run('--strict', '--baseline', 'ci/known.json').status, 0);

  writeFileSync(join(p.dir, 'leesbaar.baseline.json'), '{"findings": [{"file": 1}]}');
  const bad = p.run();
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /is not a baseline/);
});

test('--github prints annotations on the file and line, errors under --strict', () => {
  const p = project();
  p.page('Kort.', LONG);
  p.strings({ errors: { bad: 'Fout: 50%, of meer.' } });
  const out = p.run('--github');
  assert.equal(out.status, 0, out.stderr);
  const lines = out.stdout.split('\n').filter((l) => l.startsWith('::'));
  assert.deepEqual(lines, [
    `::warning file=out/index.html,line=3,title=leesbaar%3A over 18 words::22 words: ${LONG}`,
    '::warning file=messages/nl.json,line=3,title=leesbaar%3A error-message::' +
      'errors.bad: error message does not say what to do next: Fout: 50%25, of meer.',
  ]);
  assert.doesNotMatch(out.stdout, /^ {2}out\/index\.html/m);
  const strict = p.run('--github', '--strict');
  assert.equal(strict.status, 1);
  assert.match(strict.stdout, /^::error file=out\/index\.html,line=3,/m);
  assert.equal(p.run('--github', '--json').status, 2);
});
