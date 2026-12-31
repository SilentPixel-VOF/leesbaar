import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formulaName, langCode, readingEase, sentences, syllables, words } from '../src/text.js';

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

test('a sentence may open with the Dutch low quote „', () => {
  assert.deepEqual(
    sentences(
      'Dat neemt meer verwarring weg. „Factuur naar klant sturen” is langer dan „Verzenden”.',
    ),
    ['Dat neemt meer verwarring weg.', '„Factuur naar klant sturen” is langer dan „Verzenden”.'],
  );
  assert.deepEqual(sentences('It starts with a sentence. “What if?” is a question.'), [
    'It starts with a sentence.',
    '“What if?” is a question.',
  ]);
});

test('a sentence ends after a closing quote that follows its ? or .', () => {
  assert.deepEqual(
    sentences('Een zin. „Wat als dealers het konden zien?” Daarna volgen vooral besluiten.'),
    ['Een zin.', '„Wat als dealers het konden zien?”', 'Daarna volgen vooral besluiten.'],
  );
  assert.deepEqual(sentences('He said “stop.” Then he left. ‘Why?’ Nobody knew.'), [
    'He said “stop.”',
    'Then he left.',
    '‘Why?’',
    'Nobody knew.',
  ]);
  // A quote inside a sentence, not after its end, still does not split it.
  assert.deepEqual(sentences('Kies „Verzenden” Daarna niets.'), ['Kies „Verzenden” Daarna niets.']);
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
  assert.equal(syllables('file', 'en'), 1);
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

test('German: an umlaut is a vowel and a final e is spoken', () => {
  assert.equal(syllables('Seite', 'de'), 2);
  assert.equal(syllables('Reise', 'de'), 2);
  assert.equal(syllables('Geräte', 'de'), 3);
  assert.equal(syllables('Mautgebühren', 'de'), 4);
  // The English rule would drop the final e.
  assert.equal(syllables('Seite', 'en'), 1);
});

test('Flesch-Amstad for German, from the formula', () => {
  // 1 sentence, 4 words, 6 syllables (ich, se-he, die, kat-ze): 180 - 4 - 58.5 * 1.5 = 88.25.
  assert.equal(readingEase(['Ich sehe die Katze.'], 'de'), 88);
  // 10 words and 15 syllables: 180 - 10 - 58.5 * 1.5 = 82.25.
  const de = ['Die Reise beginnt morgen früh in Utrecht mit dem Auto.'];
  assert.equal(words(de[0]).length, 10);
  assert.equal(
    words(de[0]).reduce((n, w) => n + syllables(w, 'de'), 0),
    15,
  );
  assert.equal(readingEase(de, 'de'), 82);
  assert.equal(formulaName('de'), 'Flesch-Amstad');
});

test('German: no sentence end after an abbreviation or an ordinal', () => {
  assert.deepEqual(sentences('Wir fahren z. B. nach Paris. Dann weiter.', 'de'), [
    'Wir fahren z. B. nach Paris.',
    'Dann weiter.',
  ]);
  assert.deepEqual(sentences('Abfahrt am 1. Januar. Ankunft ca. Mittag.', 'de'), [
    'Abfahrt am 1. Januar.',
    'Ankunft ca. Mittag.',
  ]);
  assert.deepEqual(sentences('Siehe Nr. 5. Fertig.', 'de'), ['Siehe Nr. 5. Fertig.']);
  // Other languages split as before.
  assert.deepEqual(sentences('Day 1. Paris.', 'en'), ['Day 1.', 'Paris.']);
});

test('splits on line breaks before sentence punctuation so lines without periods stay apart', () => {
  assert.deepEqual(sentences('First line without period\nSecond line without period'), [
    'First line without period',
    'Second line without period',
  ]);
  assert.deepEqual(sentences('Line one\r\n\r\nLine two. Line three.'), [
    'Line one',
    'Line two.',
    'Line three.',
  ]);
  assert.deepEqual(sentences('Am 1. Januar nach Berlin\nAbfahrt ca. Mittag', 'de'), [
    'Am 1. Januar nach Berlin',
    'Abfahrt ca. Mittag',
  ]);
});

test('unsupported languages return null for formula and score instead of falling back to English', () => {
  assert.equal(formulaName('nl'), 'Flesch-Douma');
  assert.equal(formulaName('en-GB'), 'Flesch');
  assert.equal(formulaName('de-DE'), 'Flesch-Amstad');
  assert.equal(formulaName('fr'), null);
  assert.equal(formulaName('es-ES'), null);
  assert.equal(formulaName(''), null);
  assert.equal(readingEase(['Bonjour tout le monde. Voici une phrase simple.'], 'fr'), null);
  assert.equal(readingEase(['Hola mundo.'], 'es'), null);
});
