import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check } from '../src/index.js';
import { spellingForms } from '../src/spellings.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-spellings-'));
const page = (/** @type {string} */ lang, /** @type {string[]} */ paragraphs) =>
  `<html lang="${lang}"><main>${paragraphs.map((p) => `<p>${p}</p>`).join('\n')}</main></html>`;
/** The spelling hints of a run, as [file, line, message]. */
const hints = async (/** @type {string[]} */ files, config = {}) =>
  (await check(files, { cwd: dir, config })).flatMap((r) =>
    r.issues.filter((i) => i.rule === 'spelling').map((i) => [r.file, i.line, i.message]),
  );

test('a word is its form with hyphens; in Dutch two words are one too', () => {
  assert.deepEqual(spellingForms('Stuur een e-mail.', 'en'), [
    { form: 'stuur', key: 'stuur' },
    { form: 'een', key: 'een' },
    { form: 'e-mail', key: 'email' },
  ]);
  assert.deepEqual(
    spellingForms('Een native app.', 'nl').map((f) => f.form),
    ['een', 'een native', 'native', 'native app', 'app'],
  );
  // A soft hyphen is not a hyphen; a non-breaking one is.
  assert.deepEqual(
    spellingForms(
      `e-bike${String.fromCharCode(0xad)}accu e${String.fromCharCode(0x2011)}mail`,
      'en',
    ).map((f) => f.form),
    ['e-bikeaccu', 'e-mail'],
  );
});

test('one word spelled two ways across files is one hint, with each spelling and its files', async () => {
  // silentpixel-site, 2026-11-20: "e-bike-accu" on the insight pages, "e-bikeaccu’s" on products.
  const a = join(dir, 'a.html');
  const b = join(dir, 'b.html');
  writeFileSync(
    a,
    page('nl', ['Elke e-bike-accu krijgt een paspoort.', 'De e-bike-accu gaat mee.']),
  );
  writeFileSync(
    b,
    page('nl', ['Paspoorten voor e-bikeaccu’s.', 'Een native app.', 'Of een native-app.']),
  );
  assert.deepEqual(await hints([a, b]), [
    [
      'b.html',
      1,
      'one word spelled 2 ways: "e-bike-accu" 2 times (a.html), "e-bikeaccu" once (b.html); pick one',
    ],
    // A tie: the hint goes where the spelling seen last appears.
    [
      'b.html',
      3,
      'one word spelled 2 ways: "native app" once (b.html), "native-app" once (b.html); pick one',
    ],
  ]);
  assert.deepEqual(await hints([a, b], { spellings: false }), []);
});

test('no hint for one spelling, for words apart beside one word, or for a prefix', async () => {
  const c = join(dir, 'c.html');
  const d = join(dir, 'd.html');
  // "met een" and "meteen", "waar de" and "waarde": two words beside one, no hyphen.
  writeFileSync(
    c,
    page('nl', ['Begin meteen met een plan.', 'De waarde waar de klant om vraagt.']),
  );
  // "e-bike" and "bike", "qr-code" and "code": a prefix makes another word.
  writeFileSync(d, page('nl', ['Een e-bike is geen bike.', 'Scan de qr-code voor de code.']));
  assert.deepEqual(await hints([c, d]), []);
  // In English two words beside a hyphenated one are grammar: "sign in" and "a sign-in".
  const e = join(dir, 'e.html');
  writeFileSync(e, page('en', ['Sign in with a link.', 'The sign-in page is plain.']));
  assert.deepEqual(await hints([e]), []);
  // The same word in two languages is two words.
  const f = join(dir, 'f.html');
  const g = join(dir, 'g.html');
  writeFileSync(f, page('en', ['Send us an email.']));
  writeFileSync(g, page('nl', ['Stuur ons een e-mail.']));
  assert.deepEqual(await hints([f, g]), []);
});

test('a spelling hint is a hint: shown, never failing --strict', async () => {
  const h = join(dir, 'h.html');
  writeFileSync(h, page('en', ['Keep a backup.', 'Test the back-up.']));
  const [result] = await check([h], { cwd: dir });
  assert.deepEqual(
    result.issues
      .filter((/** @type {any} */ i) => i.rule === 'spelling')
      .map((/** @type {any} */ i) => i.hint),
    [true],
  );
});
