import assert from 'node:assert/strict';
import { test } from 'node:test';

import { langCode, readingEase, sentences, syllables, words } from '../src/text.js';

test('splits sentences at a full stop before a capital, not inside a name or a number', () => {
  assert.deepEqual(sentences('Wij bouwen apps. Ze werken goed! Echt?'), [
    'Wij bouwen apps.',
    'Ze werken goed!',
    'Echt?',
  ]);
  assert.deepEqual(sentences('Run by SilentPixel V.O.F. in Harderwijk, since 2.5 years.'), [
    'Run by SilentPixel V.O.F. in Harderwijk, since 2.5 years.',
  ]);
  assert.deepEqual(sentences('Saved. {app} remembers it.'), ['Saved.', '{app} remembers it.']);
});

test('counts words, not punctuation', () => {
  assert.equal(words('Van idee tot lancering: we bouwen het.').length, 7);
  assert.equal(words('Zo – of anders · niet').length, 4);
});

test('a Dutch trema starts a syllable; an English silent e does not count', () => {
  assert.equal(syllables('ideeën', 'nl'), 3);
  assert.equal(syllables('geïnteresseerd', 'nl'), 5);
  assert.equal(syllables('medicijnen', 'nl'), 4);
  assert.equal(syllables('make', 'en'), 1);
  assert.equal(syllables('table', 'en'), 2);
});

test('Flesch-Douma for Dutch and Flesch for English, from the formulas', () => {
  // 1 sentence, 4 words, 4 syllables: 206.835 - 0.93 * 4 - 77 * 1 = 126 -> clamped to 100.
  assert.equal(readingEase(['Ik zie de kat.'], 'nl'), 100);
  // 1 sentence of 10 words and 19 syllables: 206.835 - 1.015 * 10 - 84.6 * 1.9 = 35.9 -> 36.
  const en = ['Many people happen to enjoy reading very simple happy pages.'];
  assert.equal(words(en[0]).length, 10);
  assert.equal(
    words(en[0]).reduce((n, w) => n + syllables(w, 'en'), 0),
    19,
  );
  assert.equal(readingEase(en, 'en'), 36);
  assert.equal(readingEase([], 'en'), null);
});

test('a long sentence scores lower than the same words in short ones', () => {
  const long = ['We bouwen apps en we testen ze en we brengen ze uit en we houden ze bij.'];
  const short = ['We bouwen apps.', 'We testen ze.', 'We brengen ze uit.', 'We houden ze bij.'];
  assert.ok(Number(readingEase(short, 'nl')) > Number(readingEase(long, 'nl')));
});

test('language codes from attributes and file names', () => {
  assert.equal(langCode('nl-NL'), 'nl');
  assert.equal(langCode('en_GB'), 'en');
  assert.equal(langCode(''), '');
});
