import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check } from '../src/index.js';
import { setId } from '../src/pairs.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-pairs-'));
const RULES = new Set(['missing-key', 'placeholders', 'untranslated', 'longer']);
/** The language-file findings of a run, as [file, key, rule, message]. */
const found = async (/** @type {string[]} */ files, config = {}) =>
  (await check(files, { cwd: dir, config })).flatMap((r) =>
    r.issues
      .filter((/** @type {any} */ i) => RULES.has(i.rule))
      .map((/** @type {any} */ i) => [r.file, i.key, i.rule, i.message]),
  );
const write = (/** @type {string} */ file, /** @type {unknown} */ data) => {
  mkdirSync(join(dir, file, '..'), { recursive: true });
  writeFileSync(join(dir, file), JSON.stringify(data, null, 2));
  return join(dir, file);
};

test('files are a set when their paths differ only by the language', () => {
  const id = (/** @type {string} */ f, /** @type {string} */ l) =>
    setId(f, l).split('\\').join('/');
  assert.equal(id('messages/en.json', 'en'), id('messages/nl.json', 'nl'));
  assert.equal(id('app/messages.en.json', 'en'), id('app/messages.nl.json', 'nl'));
  assert.equal(id('locales/en/common.json', 'en'), id('locales/nl/common.json', 'nl'));
  assert.equal(id('res/values/strings.xml', 'en'), id('res/values-nl/strings.xml', 'nl'));
  assert.notEqual(id('locales/en/common.json', 'en'), id('locales/nl/errors.json', 'nl'));
  // A path without its language is its own set: an .xcstrings file holds every language.
  assert.equal(id('Localizable.xcstrings', 'nl'), id('Localizable.xcstrings', 'en'));
});

test('a missing key, placeholders that differ, an untranslated and a long string', async () => {
  const en = write('a/en.json', {
    nav: { feedback: 'Feedback', home: 'Home' },
    digest: { open: 'Open {app}: {url}' },
    intro: 'Everything you logged, newest first.',
    more: 'More people are due: see all.',
    label: 'LinkedIn',
  });
  const nl = write('a/nl.json', {
    nav: { home: 'Start', extra: 'Alleen in het Nederlands' },
    digest: { open: 'Open {url}' },
    intro: 'Everything you logged, newest first.',
    more: 'Er zijn meer mensen aan de beurt: bekijk ze allemaal.',
    label: 'LinkedIn',
  });
  assert.deepEqual(await found([en, nl]), [
    ['a/en.json', 'nav.extra', 'missing-key', '"nav.extra" is in nl but not in en'],
    ['a/nl.json', 'nav.feedback', 'missing-key', '"nav.feedback" is in en but not in nl'],
    ['a/nl.json', 'digest.open', 'placeholders', 'placeholders {url} where en has {app} {url}'],
    ['a/nl.json', 'intro', 'untranslated', 'the same as in en: not translated?'],
    ['a/nl.json', 'more', 'longer', '1.8 times as long as in en: check that it fits'],
  ]);
  // Errors for keys and placeholders, hints for the rest.
  const results = await check([en, nl], { cwd: dir });
  const kinds = results
    .flatMap((r) => r.issues)
    .filter((/** @type {any} */ i) => RULES.has(i.rule))
    .map((/** @type {any} */ i) => /** @type {[string, boolean]} */ ([i.rule, !!i.hint]));
  assert.deepEqual(
    new Map(kinds),
    new Map([
      ['missing-key', false],
      ['placeholders', false],
      ['untranslated', true],
      ['longer', true],
    ]),
  );
  assert.deepEqual(await found([en, nl], { languageFiles: false }), []);
});

test('folders pair, other files do not, and without English the first language leads', async () => {
  const de = write('b/locales/de/common.json', { title: 'Willkommen zurück bei uns' });
  const nl = write('b/locales/nl/common.json', {
    title: 'Welkom terug bij ons',
    other: 'Nog iets',
  });
  const lone = write('b/locales/nl/errors.json', { failed: 'Mislukt' });
  assert.deepEqual(await found([de, nl, lone]), [
    ['b/locales/de/common.json', 'other', 'missing-key', '"other" is in nl but not in de'],
  ]);
  // One language alone is nothing to compare.
  assert.deepEqual(await found([lone]), []);
});

test('a key with no words to read in one language is still there: not a missing key', async () => {
  // Battery Passport, 2026-11-20: the English made "{x} {x}" (a kind and an id), the Dutch
  // "vermelding {x}", and the Dutch was reported as a key English did not have.
  const en = write('c/en.json', { count: '{count}', save: 'Save' });
  const nl = write('c/nl.json', { count: '{count} stuks', save: 'Opslaan' });
  assert.deepEqual(await found([en, nl]), []);
  const both = join(dir, 'c/audit-copy.mjs');
  writeFileSync(
    both,
    [
      'export const AUDIT_CATALOGUE = {',
      "  en: { resource: (kind, id) => `${kind.replace(/_/g, ' ')} ${id}`, size: (n) => n.toFixed(1), title: 'Audit log' },",
      "  nl: { resource: (kind, id) => `vermelding ${id}`, size: (n) => `${n.toFixed(1)} MB`, title: 'Logboek' },",
      '};',
      '',
    ].join('\n'),
  );
  assert.deepEqual(await found([both]), []);
  // null is a key with nothing to show in that language, on purpose (Battery Passport's English
  // languageNote: its screens are in English already).
  const none = write('e/en.json', { note: null, save: 'Save' });
  const note = write('e/nl.json', { note: 'Deze schermen zijn in het Engels.', save: 'Opslaan' });
  assert.deepEqual(await found([none, note]), []);
  // A key really missing is still found.
  const gone = write('d/en.json', { count: '{count}', save: 'Save' });
  const short = write('d/nl.json', { save: 'Opslaan' });
  assert.deepEqual(
    (await found([gone, short])).map((f) => [f[1], f[2]]),
    [['count', 'missing-key']],
  );
});

test('placeholders are compared inside a plural or select, by name', async () => {
  const en = write('f/en.json', {
    plainNl: '{count, plural, one {# day} other {# days}} left',
    dropped: '{count, plural, one {# day} other {# days}} left',
    branch: '{n, plural, =0 {None for {name}} other {# for {name}}}',
    branchGone: '{n, plural, =0 {None for {name}} other {# for {name}}}',
    gender: '{who, select, male {He} other {They}} left {app}',
    plainEn: '{count} over',
    typo: '{count, plural, one {# day} other {# days}}',
    twice: '{app} and {app}',
  });
  const nl = write('f/nl.json', {
    plainNl: 'Nog {count} dagen',
    dropped: 'Nog enkele dagen',
    branch: '{n, plural, =0 {Geen voor {name}} one {Eén voor {name}} other {# voor {name}}}',
    branchGone: '{n, plural, =0 {Geen} other {# stuks}}',
    gender: 'Weg uit {app}',
    plainEn: '{count, plural, one {# over} other {# over}}',
    typo: '{cuont, plural, one {# dag} other {# dagen}}',
    twice: '{app} nog eens',
  });
  const hits = (await found([en, nl])).filter((f) => f[2] === 'placeholders');
  assert.deepEqual(
    hits.map((f) => [f[1], f[3]]),
    [
      ['dropped', 'placeholders none where en has {count}'],
      ['branchGone', 'placeholders {n} where en has {n} {name}'],
      ['typo', 'placeholders {cuont} where en has {count}'],
      ['twice', 'placeholders {app} where en has {app} {app}'],
    ],
  );
});
