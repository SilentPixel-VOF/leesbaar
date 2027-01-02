import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check } from '../src/index.js';
import { typographyIssues } from '../src/typography.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-typography-'));
/** The keys (or lines) with a typography hint when these strings are one file. */
const keys = async (/** @type {Record<string, string>} */ strings, lang = 'en', config = {}) => {
  const file = join(dir, `${lang}.json`);
  writeFileSync(file, JSON.stringify(strings, null, 2));
  const [result] = await check([file], { cwd: dir, config });
  const issues = result.issues.filter((/** @type {any} */ i) => i.rule === 'typography');
  assert.ok(issues.every((/** @type {any} */ i) => i.hint === true));
  return issues.map((/** @type {any} */ i) => i.key);
};

test('two full stops and a space before the punctuation are always a hint', () => {
  for (const [text, lang, hit] of [
    ['Warte 6 Std.. Dann fahr.', 'de', 'Std..'],
    ['Saved..', 'en', 'Saved..'],
    ['Klaar ? Ga door.', 'nl', 'Klaar ?'],
    ['First , then second.', 'en', 'First ,'],
  ])
    assert.equal(typographyIssues(text, lang)[0]?.message.match(/^"(.*?)"/)?.[1], hit, text);
  for (const [text, lang] of [
    ['Loading...', 'en'],
    ['Wait… then go.', 'en'],
    ['See ../src and a/../b.', 'en'],
    ['Built on .NET today.', 'en'],
    // Battery Passport, 2027-01-02: the mark itself is meant.
    ['Use letters, digits and . _ - only.', 'en'],
    ['Gebruik letters en .', 'nl'],
    ['Prêt ? Oui.', 'fr'],
  ])
    assert.deepEqual(typographyIssues(text, lang), [], text);
  // leesbaar's README, "the text in `<main>`, block by block": the tag is left out of the text.
  assert.deepEqual(typographyIssues('The text in , block by block.', 'en', true), []);
});

test('two spaces in a row are a hint, indentation after a line break is not', async () => {
  assert.deepEqual(await keys({ a: 'One  two.', b: 'One two.', c: 'One\n   two.' }), ['a']);
});

test('a straight quote is a hint only where most texts have curly ones', async () => {
  const curly = { a: 'It’s here.', b: 'Don’t go.', c: '“Save” it.' };
  assert.deepEqual(await keys({ ...curly, d: "The battery's status." }), ['d']);
  assert.deepEqual(await keys({ ...curly, d: 'Tap "Save" now.' }), ['d']);
  // A screen in inches and feet, and a style of straight quotes throughout, are left alone.
  assert.deepEqual(await keys({ ...curly, d: 'A 27" screen, 5\' high.' }), []);
  assert.deepEqual(await keys({ a: "It's here.", b: "Don't go.", c: 'It’s so.' }), []);
});

test('a time with a full stop is a hint only where most times have a colon', async () => {
  const colon = { a: 'Open om 9:30.', b: 'Dicht om 17:00.' };
  assert.deepEqual(await keys({ ...colon, c: 'Kom om 13.00 uur.' }, 'nl'), ['c']);
  assert.deepEqual(await keys({ ...colon, c: 'We sluiten om 13.00.' }, 'nl'), ['c']);
  assert.deepEqual(await keys({ a: 'Kom om 13.00 uur.', b: 'Of om 14.00 uur.' }, 'nl'), []);
  // Daganza, 2027-01-02: a width in metres; and a price and a version.
  const other = { c: 'At 2.50 m wide it fits.', d: 'From 12.50 euro.', e: 'Update to 1.10 now.' };
  assert.deepEqual(await keys({ ...colon, ...other }), []);
});

test('"typography": false turns it off, and Markdown keeps its straight quotes', async () => {
  assert.deepEqual(await keys({ a: 'Saved..' }, 'en', { typography: false }), []);
  const md = join(dir, 'page.md');
  writeFileSync(md, "It’s here.\n\nDon’t go.\n\nThe battery's status.\n");
  const [result] = await check([md], { cwd: dir, lang: 'en' });
  assert.equal(
    result.issues.some((/** @type {any} */ i) => i.rule === 'typography'),
    false,
  );
});
