import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { plainAndroid, readAndroid, readArb, readPo, readXcstrings } from '../src/apps.js';
import { check, collect } from '../src/index.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-apps-'));
const write = (/** @type {string} */ path, /** @type {string} */ text) => {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), text);
  return join(dir, path);
};

test('an .arb file gives its messages with key and line, not the "@" metadata', () => {
  const file = write(
    'l10n/app_nl.arb',
    JSON.stringify(
      {
        '@@locale': 'nl',
        title: 'Mijn foto’s',
        '@title': { description: 'De titel van het scherm' },
        count: '{n, plural, =0{Geen foto’s} one{Eén foto} other{{n} foto’s}}',
        '@count': { placeholders: { n: { type: 'int' } } },
        only: '{name}',
      },
      null,
      2,
    ),
  );
  const { lang, strings } = readArb(file);
  assert.equal(lang, 'nl');
  assert.deepEqual(strings, [
    { key: 'title', text: 'Mijn foto’s', line: 3 },
    { key: 'count', text: '{n} foto’s', line: 7, args: { shown: ['n'], all: ['n'] } },
  ]);
});

test('an .arb file without "@@locale" takes its language from the name', () => {
  assert.equal(readArb(write('l10n/intl_pt_BR.arb', '{"a": "Olá."}')).lang, 'pt');
  assert.equal(readArb(write('l10n/app_en.arb', '{"a": "Hi."}')).lang, 'en');
  assert.equal(readArb(write('l10n/strings.arb', '{"a": "Hi."}')).lang, '');
});

test('Android text: escapes, entities, markup, CDATA and quotes as the app shows them', () => {
  assert.equal(
    plainAndroid('It\\\'s the phone\\\'s \\"own\\" app.'),
    'It\'s the phone\'s "own" app.',
  );
  assert.equal(plainAndroid('Line one.\\nLine two \\u00e9\\@'), 'Line one. Line two é@');
  assert.equal(
    plainAndroid('Tom &amp; Jerry &#233;&#xE9; &lt;b&gt;bold&lt;/b&gt;'),
    'Tom & Jerry éé bold',
  );
  assert.equal(
    plainAndroid('Hi <b>there</b>, <xliff:g id="n">%1$d</xliff:g> left'),
    'Hi there, %1$d left',
  );
  assert.equal(plainAndroid('<![CDATA[Read <i>this</i> & that]]>'), 'Read this & that');
  assert.equal(plainAndroid('"  Kept as is, it\'s fine  "'), "  Kept as is, it's fine  ");
  assert.equal(plainAndroid('Bad &#9999999; entity'), 'Bad &#9999999; entity');
});

test('strings.xml gives strings, the "other" plural and array items, with key and line', () => {
  const file = write(
    'app/src/main/res/values-nl/strings.xml',
    [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<resources>',
      '    <!-- <string name="old">Niet meer gebruikt.</string>',
      '         over twee regels -->',
      '    <string name="app_name" translatable="false">Unhook</string>',
      '    <string name="intro">Vind de apps van Google op deze telefoon.</string>',
      '    <plurals name="checked">',
      '        <item quantity="one">%1$d app gecontroleerd</item>',
      '        <item quantity="other">%1$d apps gecontroleerd</item>',
      '    </plurals>',
      '    <string-array name="steps">',
      '        <item>Open de app.</item>',
      '        <item>Kies een telefoon.</item>',
      '    </string-array>',
      '    <string name="sep">%1$s: %2$s</string>',
      '    <string name="empty" />',
      '    <string name="long">',
      '        Op de volgende regel.</string>',
      '</resources>',
    ].join('\n'),
  );
  const { lang, strings, keys } = readAndroid(file);
  assert.equal(lang, 'nl');
  assert.deepEqual(strings, [
    { key: 'intro', text: 'Vind de apps van Google op deze telefoon.', line: 6 },
    { key: 'checked', text: '{x} apps gecontroleerd', line: 9 },
    { key: 'steps.0', text: 'Open de app.', line: 12 },
    { key: 'steps.1', text: 'Kies een telefoon.', line: 13 },
    { key: 'long', text: 'Op de volgende regel.', line: 18 },
  ]);
  assert.ok(keys?.includes('sep'));
});

test('the language comes from the values folder', () => {
  const one = (/** @type {string} */ folder) =>
    readAndroid(
      write(`r/res/${folder}/strings.xml`, '<resources><string name="a">Hi.</string></resources>'),
    ).lang;
  assert.equal(one('values'), '');
  assert.equal(one('values-nl'), 'nl');
  assert.equal(one('values-nl-rBE'), 'nl');
  assert.equal(one('values-b+nl'), 'nl');
  assert.equal(one('values-night'), '');
});

test('a folder is walked for .arb and res/values files, not build output or other XML', async () => {
  const app = join(dir, 'walk');
  const at = (/** @type {string} */ p, /** @type {string} */ t) => write(join('walk', p), t);
  at('lib/l10n/app_nl.arb', '{"a": "Hallo daar."}');
  at(
    'src/main/res/values-nl/strings.xml',
    '<resources><string name="a">Hallo daar.</string></resources>',
  );
  at('src/main/res/values/colors.xml', '<resources><color name="c">#fff</color></resources>');
  at('src/main/res/layout/main.xml', '<LinearLayout/>');
  at('src/main/AndroidManifest.xml', '<manifest/>');
  at(
    'build/intermediates/res/values/values.xml',
    '<resources><string name="b">Lib.</string></resources>',
  );
  const rel = (/** @type {string[]} */ files) =>
    files.map((f) =>
      f
        .slice(app.length + 1)
        .split('\\')
        .join('/'),
    );
  assert.deepEqual(rel(collect([app])), [
    'lib/l10n/app_nl.arb',
    'src/main/res/values/colors.xml',
    'src/main/res/values-nl/strings.xml',
  ]);
  const results = await check([app], { cwd: app });
  assert.deepEqual(
    results.map((r) => `${r.file} ${r.lang} ${r.kind}`),
    ['lib/l10n/app_nl.arb nl strings', 'src/main/res/values-nl/strings.xml nl strings'],
  );
});

test('an .xcstrings catalog gives one result per language, keys as the source text', () => {
  const file = write(
    'ios/Localizable.xcstrings',
    JSON.stringify(
      {
        sourceLanguage: 'en',
        version: '1.0',
        strings: {
          'Delete %lld photos?': {
            localizations: {
              en: {
                variations: {
                  plural: {
                    one: { stringUnit: { state: 'translated', value: 'Delete this photo?' } },
                    other: { stringUnit: { state: 'translated', value: 'Delete %lld photos?' } },
                  },
                },
              },
              nl: {
                variations: {
                  plural: {
                    one: { stringUnit: { state: 'translated', value: 'Deze foto verwijderen?' } },
                    other: {
                      stringUnit: { state: 'translated', value: '%lld foto’s verwijderen?' },
                    },
                  },
                },
              },
            },
          },
          'Save the file first.': {
            comment: 'Only the Dutch is written; English is the key.',
            localizations: {
              nl: { stringUnit: { state: 'translated', value: 'Bewaar eerst het bestand.' } },
            },
          },
          'Tap to open': {
            localizations: {
              nl: {
                variations: {
                  device: {
                    iphone: { stringUnit: { state: 'translated', value: 'Tik om te openen.' } },
                    mac: { stringUnit: { state: 'translated', value: 'Klik om te openen.' } },
                  },
                },
              },
            },
          },
          'You have %#@items@': {
            localizations: {
              nl: { stringUnit: { state: 'translated', value: 'Je hebt %#@items@ open.' } },
            },
          },
          Unhook: { shouldTranslate: false },
          New: {
            localizations: { nl: { stringUnit: { state: 'new', value: '' } } },
          },
        },
      },
      null,
      2,
    ),
  );
  const docs = readXcstrings(file);
  assert.deepEqual(
    docs.map((d) => d.lang),
    ['en', 'nl'],
  );
  const [en, nl] = docs;
  assert.deepEqual(
    en.strings.map((s) => [s.key, s.text]),
    [
      ['Delete %lld photos?', 'Delete {x} photos?'],
      ['Save the file first.', 'Save the file first.'],
      ['Tap to open', 'Tap to open'],
      ['You have %#@items@', 'You have {x}'],
      ['New', 'New'],
    ],
  );
  assert.deepEqual(
    nl.strings.map((s) => [s.key, s.text]),
    [
      ['Delete %lld photos?', '{x} foto’s verwijderen?'],
      ['Save the file first.', 'Bewaar eerst het bestand.'],
      // No 'other' device: the first one given.
      ['Tap to open', 'Tik om te openen.'],
      ['You have %#@items@', 'Je hebt {x} open.'],
    ],
  );
  // The Dutch value's own line; for English, shown as the key, the key's line.
  assert.equal(nl.strings[1].line, 51);
  assert.equal(en.strings[1].line, 45);
});

test('a .po file gives each translated msgstr, keyed by msgid, not fuzzy or obsolete ones', () => {
  const file = write(
    'locale/nl/LC_MESSAGES/app.po',
    [
      'msgid ""',
      'msgstr ""',
      '"Language-Team: Dutch\\n"',
      '"Language: \\n"',
      '"MIME-Version: 1.0\\n"',
      '',
      '#: app.py:10',
      'msgid "Save the file first."',
      'msgstr "Bewaar eerst het bestand."',
      '',
      'msgctxt "errors"',
      'msgid "Could not save."',
      'msgstr ""',
      '"Opslaan is niet gelukt. "',
      '"Probeer het \\"later\\" nog eens."',
      '',
      'msgid "%(n)d file"',
      'msgid_plural "%(n)d files"',
      'msgstr[0] "%(n)d bestand"',
      'msgstr[1] "%(n)d bestanden"',
      '',
      '#, fuzzy',
      'msgid "Old guess."',
      'msgstr "Oude gok."',
      '',
      'msgid "Not yet."',
      'msgstr ""',
      'msgid "No blank line before me."',
      'msgstr "Geen lege regel ervoor."',
      '',
      '#~ msgid "Gone."',
      '#~ msgstr "Weg."',
    ].join('\n'),
  );
  const { lang, strings } = readPo(file);
  assert.equal(lang, 'nl');
  assert.deepEqual(strings, [
    { key: 'Save the file first.', text: 'Bewaar eerst het bestand.', line: 9 },
    {
      key: 'errors.Could not save.',
      text: 'Opslaan is niet gelukt. Probeer het "later" nog eens.',
      line: 13,
    },
    { key: '%(n)d file', text: '{x} bestanden', line: 19 },
    { key: 'No blank line before me.', text: 'Geen lege regel ervoor.', line: 29 },
  ]);
});

test('a .po language from its header, folder or name; a .pot reads its msgids', () => {
  const header = (/** @type {string} */ language) =>
    `msgid ""\nmsgstr ""\n"Language: ${language}\\n"\n"MIME-Version: 1.0\\n"\n\nmsgid "Hi there."\nmsgstr "Hoi."\n`;
  assert.equal(readPo(write('po/x.po', header('nl_BE'))).lang, 'nl');
  assert.equal(readPo(write('po/de.po', header(''))).lang, 'de');
  assert.equal(readPo(write('po/pt_BR.po', header(''))).lang, 'pt');
  assert.equal(readPo(write('po/messages.po', header(''))).lang, '');
  const pot = readPo(write('po/messages.pot', 'msgid "Hi there."\nmsgstr ""\n'));
  assert.deepEqual(pot.strings, [{ key: 'Hi there.', text: 'Hi there.', line: 1 }]);
});

test('an .xcstrings file is one result per language through check()', async () => {
  const app = join(dir, 'ios-app');
  write(
    'ios-app/Localizable.xcstrings',
    JSON.stringify({
      sourceLanguage: 'en',
      strings: {
        'Hello there.': { localizations: { nl: { stringUnit: { value: 'Hallo daar.' } } } },
      },
    }),
  );
  const results = await check([app], { cwd: app });
  assert.deepEqual(
    results.map((r) => `${r.file} ${r.lang}`),
    ['Localizable.xcstrings en', 'Localizable.xcstrings nl'],
  );
  assert.deepEqual((await check([app], { cwd: app, only: 'nl' })).length, 1);
});

test('a key that is source text is one line of at most 60 characters', () => {
  const file = write(
    'po/long.po',
    [
      'msgid ""',
      '"Usage: app [OPTION]... [ PROGRAM [ARG]... | - ]\\n"',
      '"Start a new terminal session running the given program or the shell.\\n"',
      'msgstr "Gebruik: app. Start een nieuwe sessie."',
    ].join('\n'),
  );
  const [only] = readPo(file).strings;
  assert.equal(only.key.length, 60);
  assert.match(
    only.key,
    /^Usage: app \[OPTION\]\.\.\. \[ PROGRAM \[ARG\]\.\.\. \| - \] Start a new.*…$/,
  );
});
