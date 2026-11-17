import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { plainAndroid, readAndroid, readArb } from '../src/apps.js';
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
    { key: 'count', text: '{n} foto’s', line: 7 },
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
      '    <string name="long">',
      '        Op de volgende regel.</string>',
      '</resources>',
    ].join('\n'),
  );
  const { lang, strings } = readAndroid(file);
  assert.equal(lang, 'nl');
  assert.deepEqual(strings, [
    { key: 'intro', text: 'Vind de apps van Google op deze telefoon.', line: 6 },
    { key: 'checked', text: '{x} apps gecontroleerd', line: 9 },
    { key: 'steps.0', text: 'Open de app.', line: 12 },
    { key: 'steps.1', text: 'Kies een telefoon.', line: 13 },
    { key: 'long', text: 'Op de volgende regel.', line: 17 },
  ]);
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
