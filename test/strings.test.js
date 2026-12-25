import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { langFromName, langFromPath, plainIcu, readJson, readModule } from '../src/strings.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-strings-'));

test('placeholders keep their name and plurals read as their "other" branch', () => {
  assert.equal(plainIcu('{app} onthoudt wie je kent.'), '{app} onthoudt wie je kent.');
  assert.equal(plainIcu('Op {when, date, short} gezien.'), 'Op {when} gezien.');
  // A # outside a plural is a # as typed, not the count.
  assert.equal(plainIcu('## Welkom op #2'), '## Welkom op #2');
  assert.equal(
    plainIcu('Je hebt {count, plural, one {# contact} other {# contacten}}.'),
    'Je hebt 2 contacten.',
  );
  assert.equal(
    plainIcu(
      '{g, select, female {Zij heeft {n, plural, one {# taak} other {# taken}}} other {Iemand}}.',
    ),
    'Iemand.',
  );
  assert.equal(
    plainIcu('{g, select, other {Zij heeft {n, plural, one {# taak} other {# taken}}}}.'),
    'Zij heeft 2 taken.',
  );
});

test('printf placeholders are one word each, and a string of only placeholders is skipped', () => {
  const file = join(dir, 'values.en.json');
  writeFileSync(file, JSON.stringify({ a: 'Hello %1$s, you have %d new.', b: '%s', c: '{count}' }));
  assert.deepEqual(
    readJson(file).strings.map((s) => s.text),
    ['Hello {x}, you have {x} new.'],
  );
});

test('the language comes from the file name', () => {
  assert.equal(langFromName('messages/nl.json'), 'nl');
  assert.equal(langFromName('locales/messages.en.json'), 'en');
  assert.equal(langFromName('dictionaries/nl-NL.ts'), 'nl');
  assert.equal(langFromName('strings.json'), '');
  // i18next's layout: the folder names the language.
  assert.equal(langFromPath('locales/nl/common.json'), 'nl');
  assert.equal(langFromPath('locales/nl/common.en.json'), 'en');
  assert.equal(langFromPath('locales/js/common.json'), '');
  // Hyphenated filenames whose prefix is not a real language code fall back to the folder.
  assert.equal(langFromName('in-app.md'), '');
  assert.equal(langFromName('ui-copy.ts'), '');
  assert.equal(langFromPath('content/nl/in-app.md'), 'nl');
});

test('a JSON messages file gives every string with its key and line', () => {
  const file = join(dir, 'nl.json');
  writeFileSync(
    file,
    JSON.stringify(
      { welcome: { title: 'Hallo', items: ['Een', 'Twee'] }, count: 3, empty: '%s' },
      null,
      2,
    ),
  );
  const { lang, strings } = readJson(file);
  assert.equal(lang, 'nl');
  assert.deepEqual(
    strings.map((s) => [s.key, s.text, s.line]),
    [
      ['welcome.title', 'Hallo', 3],
      ['welcome.items.0', 'Een', 5],
      ['welcome.items.1', 'Twee', 6],
    ],
  );
});

test('a module with one export reads as that object', async () => {
  const file = join(dir, 'en.mjs');
  writeFileSync(file, "export const en = {\n  hero: {\n    lead: 'We build apps.',\n  },\n};\n");
  const [{ lang, strings }] = await readModule(file);
  assert.equal(lang, 'en');
  assert.deepEqual(strings, [{ key: 'hero.lead', text: 'We build apps.', line: 3 }]);
});
