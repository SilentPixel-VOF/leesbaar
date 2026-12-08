import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check } from '../src/index.js';
import { caseStyle, isHeadingKey, nameWords } from '../src/titlecase.js';

test('a heading is in title case, sentence case, or too short to tell', () => {
  assert.equal(caseStyle('How To Save Your Work'), 'title');
  assert.equal(caseStyle('Challenges and Future Outlook'), 'title');
  assert.equal(caseStyle('Over Ons Team'), 'title');
  assert.equal(caseStyle('How to save your work'), 'sentence');
  assert.equal(caseStyle('Wat we voor je doen'), 'sentence');
  // Small words, abbreviations and numbers do not count; one counted word is too few.
  assert.equal(caseStyle('Settings'), null);
  assert.equal(caseStyle('Over de API'), null);
  assert.equal(caseStyle('Step 2 of 5'), null);
});

test('a name the run writes in the middle of a sentence is not title case', () => {
  // SilentPixel's site, 2026-12-07: 8 of its 10 headings in title case were this name.
  const names = new Set(nameWords('Read how we built the E-Bike Battery Passport for a client.'));
  assert.deepEqual([...names], ['e-bike', 'battery', 'passport']);
  assert.equal(caseStyle('E-Bike Battery Passport'), 'title');
  assert.equal(caseStyle('E-Bike Battery Passport', names), null);
  assert.equal(caseStyle('Casestudy: het E-Bike Battery Passport', names), null);
  // An abbreviation is not a name, and the first word of a sentence never is.
  assert.deepEqual(nameWords('Settings are saved by the API.'), []);
});

test('a heading key ends in title, heading, header or headline', () => {
  for (const key of ['settings.title', 'pageTitle', 'gapless_title', 'intro.heading'])
    assert.ok(isHeadingKey(key), key);
  // A subtitle is a heading too.
  assert.ok(isHeadingKey('settings.subtitle'));
  for (const key of ['titles.list', 'body', null])
    assert.equal(isHeadingKey(key), false, String(key));
});

test('a run hints at title case: always in Dutch, in English only against sentence case', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-titlecase-'));
  const write = (/** @type {string} */ name, /** @type {string[]} */ lines) => {
    writeFileSync(join(dir, name), lines.join('\n'));
    return join(dir, name);
  };
  const nl = write('nl.md', [
    '---',
    'lang: nl',
    '---',
    '# Over Ons Team',
    '',
    'Wij bouwen het E-Bike Battery Passport.',
    '',
    '## E-Bike Battery Passport',
  ]);
  const en = write('en.md', [
    '# How To Save Your Work',
    '',
    'Some text.',
    '',
    '## Where your files are kept',
    '',
    '## What happens when you sign out',
  ]);
  const house = write('house.md', [
    '# How To Save Your Work',
    '',
    '## Where Your Files Are Kept',
    '',
    '## What happens when you sign out',
  ]);
  const hints = async (/** @type {string[]} */ files, config = {}) =>
    (await check(files, { cwd: dir, config }))
      .flatMap((r) => r.issues.map((/** @type {any} */ i) => ({ ...i, file: r.file })))
      .filter((i) => i.rule === 'title-case')
      .map((i) => `${i.file}:${i.line} ${i.text}`);

  assert.deepEqual(await hints([nl, en]), [
    'nl.md:4 Over Ons Team',
    'en.md:1 How To Save Your Work',
  ]);
  // Two of three English headings in title case: a house style, left alone.
  assert.deepEqual(await hints([house]), []);
  assert.deepEqual(await hints([nl, en], { titleCase: false }), []);

  const [result] = await check([nl], { cwd: dir });
  const issue = result.issues.find((/** @type {any} */ i) => i.rule === 'title-case');
  assert.equal(issue.hint, true);
});

test('a strings file: a title key in title case is a heading, a label is not', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-titlecase-'));
  const file = join(dir, 'nl.json');
  writeFileSync(
    file,
    JSON.stringify(
      {
        settings: { title: 'Jouw Account Instellingen', save: 'Wijzigingen Opslaan Nu' },
        about: { title: 'Wat we voor je doen' },
      },
      null,
      2,
    ),
  );
  const [result] = await check([file], { cwd: dir });
  assert.deepEqual(
    result.issues.filter((/** @type {any} */ i) => i.rule === 'title-case').map((i) => i.key),
    ['settings.title'],
  );
});

test('German is not checked: every noun has a capital', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-titlecase-'));
  const file = join(dir, 'de.json');
  writeFileSync(
    file,
    JSON.stringify({
      plan: { title: 'Planen Sie Ihre Reise' },
      costs: { title: 'Maut, Vignetten und Umweltzonen' },
      tips: { title: 'Tipps für die Fahrt' },
      intro: { body: 'Die Reise beginnt in Utrecht. Wir zeigen die Kosten pro Tag.' },
    }),
  );
  const [result] = await check([file], { cwd: dir });
  assert.equal(result.formula, 'Flesch-Amstad');
  assert.deepEqual(
    result.issues.filter((/** @type {any} */ i) => i.rule === 'title-case'),
    [],
  );
});
