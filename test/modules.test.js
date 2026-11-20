// Modules that hold several languages, as ../battery-passport's copy modules do: a catalogue keyed
// by language, a function from a language to its copy, strings made by functions, and TypeScript
// imports without an extension. And paths given as globs.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check, collect } from '../src/index.js';
import { readModule } from '../src/strings.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-modules-'));
const write = (/** @type {string} */ name, /** @type {string} */ text) => {
  const file = join(dir, name);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
};
const brief = (/** @type {any[]} */ docs) =>
  docs.map((d) => [d.lang, d.strings.map((/** @type {any} */ s) => [s.key, s.text, s.line])]);

test('a catalogue keyed by language is one document per language, made strings with {x}', async () => {
  const file = write(
    'home-copy.mjs',
    [
      'const EN = {',
      "  title: 'Your batteries',",
      '  greeting: (name) => `Hello, ${name}`,',
      '  count: (n) => n.toFixed(0),',
      '};',
      'const NL = {',
      "  title: 'Je accu’s',",
      '  greeting: (name) => `Hallo, ${name}`,',
      '  count: (n) => n.toFixed(0),',
      '};',
      'const COPY = { en: EN, nl: NL };',
      'export const HOME_CATALOGUE = COPY;',
      'export function homeCopy(locale) {',
      '  return COPY[locale];',
      '}',
      '',
    ].join('\n'),
  );
  // The catalogue and the function give the same objects: each language is read once. A function
  // that needs a number ("count") is not text.
  assert.deepEqual(brief(await readModule(file)), [
    [
      'en',
      [
        ['title', 'Your batteries', 2],
        ['greeting', 'Hello, {x}', 3],
      ],
    ],
    [
      'nl',
      [
        ['title', 'Je accu’s', 7],
        ['greeting', 'Hallo, {x}', 8],
      ],
    ],
  ]);
});

test('a function from a language to its copy is asked for nl and en, not for every language', async () => {
  const file = write(
    'scan-copy.mjs',
    [
      "const EN = { scan: 'Scan the label.' };",
      "const NL = { scan: 'Scan het label.' };",
      // Falls back to English for a language it does not have.
      'export function scanCopy(locale) {',
      // A new object each time, so only the languages asked for keep it out.
      "  return locale === 'nl' ? { ...NL } : { ...EN };",
      '}',
      'export const helper = (locale) => `${locale}-x`;',
      '',
    ].join('\n'),
  );
  assert.deepEqual(brief(await readModule(file)), [
    ['nl', [['scan', 'Scan het label.', 2]]],
    ['en', [['scan', 'Scan the label.', 1]]],
  ]);
});

test('a module of one language reads as before, its language from its name', async () => {
  const file = write(
    'en.mjs',
    "export const en = {\n  hero: {\n    lead: 'We build apps.',\n  },\n};\n",
  );
  assert.deepEqual(brief(await readModule(file)), [['en', [['hero.lead', 'We build apps.', 3]]]]);
});

test('a TypeScript module may import "./locale" without an extension, as a bundler allows', async () => {
  write(
    'ts/locale.ts',
    "export type Locale = 'en' | 'nl';\nexport const LOCALES: Locale[] = ['en', 'nl'];\n",
  );
  write('ts/words/index.ts', "export const WORD = 'accu';\n");
  const file = write(
    'ts/tab-copy.ts',
    [
      "import { type Locale, LOCALES } from './locale';",
      "import { WORD } from './words';",
      "const COPY: Record<Locale, { tab: string }> = { en: { tab: 'Battery' }, nl: { tab: `Mijn ${WORD}` } };",
      'export function tabCopy(locale: Locale): { tab: string } {',
      '  return LOCALES.includes(locale) ? COPY[locale] : COPY.en;',
      '}',
      '',
    ].join('\n'),
  );
  assert.deepEqual(brief(await readModule(file)), [
    ['nl', [['tab', 'Mijn accu', 0]]],
    ['en', [['tab', 'Battery', 3]]],
  ]);
});

test('a glob names the files it matches, modules too; one that matches none is an error', async () => {
  write(
    'app/src/a-copy.mjs',
    "export const COPY = { en: { a: 'One two three.' }, nl: { a: 'Een twee drie.' } };\n",
  );
  write(
    'app/src/deep/b-copy.mjs',
    "export const COPY = { en: { b: 'Four.' }, nl: { b: 'Vier.' } };\n",
  );
  write('app/src/b-copy.test.mjs', 'throw new Error("a test file is not copy");\n');
  const rel = (/** @type {string[]} */ files) =>
    files.map((f) =>
      f
        .slice(dir.length + 1)
        .split('\\')
        .join('/'),
    );
  assert.deepEqual(rel(collect([join(dir, 'app/**/*-copy.mjs')])), [
    'app/src/a-copy.mjs',
    'app/src/deep/b-copy.mjs',
  ]);
  assert.throws(() => collect([join(dir, 'app/**/*-nothing.ts')]), /matches no file/);
  const results = await check([join(dir, 'app/**/*-copy.mjs')], { cwd: dir });
  assert.deepEqual(
    results.map((r) => [r.file, r.lang]),
    [
      ['app/src/a-copy.mjs', 'en'],
      ['app/src/a-copy.mjs', 'nl'],
      ['app/src/deep/b-copy.mjs', 'en'],
      ['app/src/deep/b-copy.mjs', 'nl'],
    ],
  );
});
