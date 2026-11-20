import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { check, isProse } from '../src/index.js';
import { HELPER, lintScores, python } from '../src/lint.js';

const FAKE = fileURLToPath(new URL('./fixtures/fake-lint.mjs', import.meta.url));
const node = { command: process.execPath, helper: FAKE };

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-lint-'));
const nl = join(dir, 'nl.json');
writeFileSync(
  nl,
  JSON.stringify({ save: 'Opslaan', intro: 'Wij bewaren je gegevens.', more: 'Kies een kleur.' }),
);
const en = join(dir, 'en.json');
writeFileSync(en, JSON.stringify({ intro: 'We keep your data safe.' }));

test('only running text goes to LiNT: three words or more, ending a sentence', () => {
  assert.ok(isProse('Wij bewaren je gegevens.'));
  assert.ok(isProse('Is dit goed?'));
  assert.ok(isProse('Hij zei: “Kom morgen.”'));
  assert.ok(!isProse('Opslaan'));
  assert.ok(!isProse('Naam en adres'));
  assert.ok(!isProse('Ga door.'));
});

test('Dutch documents get a LiNT score and one per sentence, with where it came from', async () => {
  const results = await check([nl, en], { lint: true, lintWith: node });
  const dutch = results.find((r) => r.lang === 'nl');
  assert.equal(dutch?.lint.engine, 'fake');
  assert.deepEqual(
    dutch?.lint.sentences.map((/** @type {any} */ s) => [s.key, s.score]),
    [
      ['intro', 80],
      ['more', 85],
    ],
  );
  assert.equal(results.find((r) => r.lang === 'en')?.lint, undefined);
});

test('a helper that cannot run is a warning, and Flesch-Douma stays', async () => {
  /** @type {string[]} */
  const warnings = [];
  const warn = (/** @type {string} */ m) => warnings.push(m);
  const missing = await check([nl], { lint: true, lintWith: { command: 'no-such-python' }, warn });
  assert.equal(missing[0].lint, undefined);
  assert.equal(typeof missing[0].score, 'number');
  assert.match(warnings[0], /did not run \(no-such-python.*python\/requirements\.txt/);
  await assert.rejects(
    lintScores([{ id: 'a', sentences: ['Wij gaan.'] }], {
      command: process.execPath,
      helper: join(dir, 'missing.mjs'),
    }),
    /did not run/,
  );
});

// The real helper, wherever it is installed (the .venv here, the Docker image). CI has no Python
// set up for it, so there it is skipped, and says so.
const ready = spawnSync(python(), [HELPER, '--check'], { encoding: 'utf8' }).status === 0;

test(
  'the real helper scores plain Dutch as easy and ambtelijk Dutch as hard',
  { skip: !ready && 'helper not installed' },
  async () => {
    const reply = await lintScores([
      { id: 'plain', sentences: ['Ik ga naar huis.', 'Het is koud buiten.'] },
      {
        id: 'hard',
        sentences: [
          'Teneinde de vigerende beleidsregels inzake subsidieverstrekking te optimaliseren, dient de aanvrager onverwijld de desbetreffende bescheiden te overleggen.',
        ],
      },
    ]);
    assert.match(reply.engine, /^alletaal-lint 1\.1\.0, unreversed$/);
    const [plain, hard] = reply.documents;
    // alletaal-lint 1.1.0 itself gives these 14.74 and 8.85, and the hard one 95.5 (2026-11-16).
    assert.deepEqual(plain.sentences, [
      { score: 85.26, level: 1 },
      { score: 91.15, level: 1 },
    ]);
    assert.deepEqual(hard.sentences, [{ score: 4.5, level: 4 }]);
    assert.equal(plain.score, 88.21);
  },
);

test('under --lint a rare word is a hint where a document first uses it, Dutch and English', async () => {
  const nlRare = join(dir, 'rare.nl.json');
  writeFileSync(
    nlRare,
    JSON.stringify({
      a: 'Wij bewaren niets onversleuteld.',
      b: 'Ook hier niets onversleuteld.',
      c: 'Mail hello@onversleuteld.nl of lees de opzeggings- en Onversleuteld-regels.',
    }),
  );
  const enRare = join(dir, 'rare.en.json');
  writeFileSync(enRare, JSON.stringify({ a: 'Signing needs a keystore.' }));
  const results = await check([nlRare, enRare], { lint: true, lintWith: node });
  const hints = results.flatMap((r) =>
    r.issues
      .filter((/** @type {any} */ i) => i.rule === 'rare-word')
      .map((/** @type {any} */ i) => [r.lang, i.key, i.hint, i.message]),
  );
  assert.deepEqual(hints, [
    [
      'nl',
      'a',
      true,
      '"onversleuteld" is a rare word (Zipf 1.4): explain it, or use a more common one',
    ],
    ['en', 'a', true, '"keystore" is a rare word (Zipf 1.3): explain it, or use a more common one'],
  ]);
  // Without --lint, or with "rareWords": false, there are none.
  const plain = await check([nlRare, enRare]);
  assert.ok(plain.every((r) => r.issues.every((/** @type {any} */ i) => i.rule !== 'rare-word')));
  const off = await check([nlRare, enRare], {
    lint: true,
    lintWith: node,
    config: { rareWords: false },
  });
  assert.ok(off.every((r) => r.issues.every((/** @type {any} */ i) => i.rule !== 'rare-word')));
});

test('a rare-word candidate is a word in lower case, not in an address or cut short', async () => {
  const { rareCandidates } = await import('../src/index.js');
  assert.deepEqual(
    rareCandidates(
      'zie hello@silentpixel.net of silentpixel.nl over opzeggings- en opschortingsrechten.',
    ),
    ['zie', 'over', 'opschortingsrechten'],
  );
});

test(
  'the real helper knows Dutch compounds and word forms, and finds rare words',
  { skip: !ready && 'helper not installed' },
  async () => {
    const reply = await lintScores([], undefined, {
      // silentpixel-site and Nearwell, 2026-11-20: compounds and forms a list has not seen.
      nl: ['klantportaal', 'inlogmail', 'lanceerdag', 'navigeert', 'gemailde', 'echts', 'huis'],
      en: ['house', 'keystore', 'idempotency'],
    });
    assert.deepEqual(reply.rare, { nl: {}, en: { keystore: 1.3, idempotency: 0 } });
    const rare = await lintScores([], undefined, { nl: ['onversleuteld', 'onregistreerbaar'] });
    assert.deepEqual(Object.keys(rare.rare?.nl ?? {}), ['onversleuteld', 'onregistreerbaar']);
  },
);

test('under --lint a verb group split over more than 7 words is a hint, and a short one is not', async () => {
  const file = join(dir, 'split.nl.json');
  writeFileSync(
    file,
    JSON.stringify({
      far: 'Ik heb gisteren na een lange dag op het werk mijn moeder gebeld.',
      near: 'Ik heb haar gebeld.',
      seven: 'Ik heb gisteren na het werk mijn lieve moeder gebeld.',
    }),
  );
  const hints = async (/** @type {object} */ options) =>
    (await check([file], options))[0].issues
      .filter((/** @type {any} */ i) => i.rule === 'split-verb')
      .map((/** @type {any} */ i) => [i.key, i.hint, i.message]);
  assert.deepEqual(await hints({ lint: true, lintWith: node }), [
    [
      'far',
      true,
      '"heb" and "gebeld" are 10 words apart: bring them closer, or split the sentence',
    ],
  ]);
  // The limit is the config's; false turns it off; without --lint there is no parse.
  assert.equal(
    (await hints({ lint: true, lintWith: node, config: { splitVerbs: { words: 5 } } })).length,
    2,
  );
  assert.deepEqual(await hints({ lint: true, lintWith: node, config: { splitVerbs: false } }), []);
  assert.deepEqual(await hints({}), []);
});

test(
  'the real helper finds split verb groups, and not where the small model mistags',
  { skip: !ready && 'helper not installed' },
  async () => {
    const sentences = [
      'Ik heb gisteren na een lange dag op het werk met mijn moeder in Amsterdam gebeld.',
      'Wij bellen u na ontvangst van uw aanvraag binnen drie werkdagen op.',
      'De aanvraag wordt na ontvangst van alle stukken door de gemeente beoordeeld.',
      'Hij zei dat hij het rapport gisteren heeft geschreven.',
      // silentpixel-site, 2026-11-20: pairs the parse made that are not verb groups.
      'Een leverancier die geen btw rekent, kan zijn prijs met 21% verhogen voordat Marnu het merkt.',
      'Gegevens in back-ups worden overeenkomstig het gedocumenteerde back-up- en bewaarbeleid verwijderd of overschreven, rekening houdend met wettelijke plichten.',
      'Het werkt niet voor mensen die kleuren slecht onderscheiden, niet op een fel scherm buiten, niet op een grijze afdruk.',
      'Bij een overeenkomst op afstand heeft de consument in beginsel het recht de overeenkomst zonder opgave van reden binnen 14 dagen te herroepen.',
    ];
    const reply = await lintScores([{ id: 'split', sentences }]);
    assert.deepEqual(
      reply.documents[0].sentences.map((s) => s.splits ?? []),
      [
        [['heb', 'gebeld', 13]],
        [['bellen', 'op', 9]],
        [['wordt', 'beoordeeld', 8]],
        [],
        [], // the parse pairs "kan" with "merkt": dropped, not mended
        [],
        [],
        [],
      ],
    );
  },
);
