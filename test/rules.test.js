import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pattern } from '../src/config.js';
import { errorIssue, find, isErrorKey, rulesFor, sentenceIssues, tokens } from '../src/rules.js';

const rules = (/** @type {string} */ s) => sentenceIssues(s, rulesFor('nl'));

test('words are matched whole, phrases in a row, a final * as any ending', () => {
  assert.deepEqual(tokens('"Indien", zei hij (thans).'), ['indien', 'zei', 'hij', 'thans']);
  assert.equal(find(tokens('Mijn dochter belt.'), ['doch']).length, 0);
  assert.equal(find(tokens('Wij verstrekken gegevens.'), ['verstrek*'])[0].found, 'verstrekken');
  assert.equal(
    find(tokens('Dit is met betrekking tot uw vraag.'), ['met betrekking tot']).length,
    1,
  );
  assert.equal(find(tokens('Dit is met tot betrekking.'), ['met betrekking tot']).length, 0);
});

test('a hard word is reported with its plainer word, in Dutch and English', () => {
  assert.deepEqual(rules('Indien je wilt, kan dat.'), [
    { rule: 'hard-word', message: '"indien" has a plainer word: als' },
  ]);
  assert.deepEqual(rules('Als je wilt, kan dat.'), []);
  const en = sentenceIssues('Please utilize the form prior to Friday.', rulesFor('en'));
  assert.deepEqual(
    en.map((i) => i.message),
    ['"utilize" has a plainer word: use', '"prior to" has a plainer word: before'],
  );
  // The site's terms page, 2026-11-16: a starter word that is a real finding there.
  assert.equal(
    sentenceIssues('The consumer may terminate the subscription.', rulesFor('en')).length,
    1,
  );
});

test("the project's own words add to the starter list or drop from it", () => {
  const own = rulesFor('nl', { words: { nl: { echter: 'maar', indien: null } } });
  assert.deepEqual(
    sentenceIssues('Indien het kan, echter niet nu.', own).map((i) => i.message),
    ['"echter" has a plainer word: maar'],
  );
  assert.deepEqual(sentenceIssues('Indien het kan.', rulesFor('nl', { starterWords: false })), []);
});

test('the glossary names the term to use', () => {
  const r = rulesFor('nl', { glossary: { nl: { accu: ['batterij*'] } } });
  assert.deepEqual(sentenceIssues('Laad de batterijen op.', r), [
    { rule: 'glossary', message: '"batterijen": the glossary says "accu"' },
  ]);
  assert.deepEqual(sentenceIssues('Laad de accu op.', r), []);
});

test('the form of address: "u" in a "je" project and the other way round, Dutch only', () => {
  const je = rulesFor('nl', { address: 'je' });
  assert.deepEqual(sentenceIssues('Wij bewaren uw gegevens voor u.', je), [
    { rule: 'address', message: '"uw", "u" where the project says "je"' },
  ]);
  assert.deepEqual(sentenceIssues('Wij bewaren je gegevens.', je), []);
  const u = rulesFor('nl', { address: 'u' });
  assert.equal(sentenceIssues('Wij bewaren jouw gegevens.', u).length, 1);
  assert.deepEqual(sentenceIssues('We keep you informed.', rulesFor('en', { address: 'u' })), []);
  assert.deepEqual(sentenceIssues('Wij bewaren uw gegevens.', rulesFor('nl')), []);
});

test('error message keys', () => {
  assert.ok(isErrorKey('people.errors.tooLong'));
  assert.ok(isErrorKey('auth.error'));
  assert.ok(isErrorKey('form.nameError'));
  assert.ok(isErrorKey('fouten.leeg'));
  assert.ok(!isErrorKey('stats.errorCount'));
  assert.ok(!isErrorKey(null));
});

test('an error message must say what to do next', () => {
  const nl = rulesFor('nl');
  // Nearwell's messages, 2026-11-16.
  assert.ok(errorIssue('Dit is te lang.', nl));
  assert.equal(errorIssue('Vul een naam in.', nl), null);
  assert.equal(errorIssue('Die foto is te groot. Kies een andere.', nl), null);
  assert.equal(errorIssue('Een label mag hooguit 50 tekens hebben.', nl), null);
  assert.equal(errorIssue('De import is niet opgeslagen. Probeer het opnieuw.', nl), null);
  // "open" there is no command: a command opens its sentence.
  assert.ok(
    errorIssue('Dit bestand kan niet worden gelezen: er staat een aanhalingsteken open.', nl),
  );
  const en = rulesFor('en');
  assert.ok(errorIssue('This file could not be opened.', en));
  assert.equal(errorIssue('Up to five links.', en), null);
  assert.equal(errorIssue('Accept the terms to create an account.', en), null);
  assert.equal(errorIssue('Dit is te lang.', rulesFor('nl', { errorMessages: false })), null);
  assert.equal(errorIssue('Das ist zu lang.', rulesFor('de')), null);
});

test('patterns for ignored paths and keys', () => {
  assert.ok(pattern('out/legal/**', '/').test('out/legal/a/index.html'));
  assert.ok(pattern('out/legal', '/').test('out/legal/index.html'));
  assert.ok(pattern('out/*.html', '/').test('out/terms.html'));
  assert.ok(!pattern('out/*.html', '/').test('out/nl/terms.html'));
  assert.ok(pattern('legal.*', '.').test('legal.title'));
  assert.ok(!pattern('legal.*', '.').test('legalese.title'));
  assert.ok(pattern('people.**', '.').test('people.errors.tooLong'));
});
