import assert from 'node:assert/strict';
import { test } from 'node:test';

import { echoIssues, repeats, roles } from '../src/echo.js';

test('a description that only repeats its label is a finding', () => {
  assert.ok(repeats('Select audio output device', 'Select the audio output device for playback.'));
  assert.ok(repeats('Language', 'The language.'));
  assert.ok(repeats('Uitvoerapparaat kiezen', 'Kies het uitvoerapparaat.') === false); // kies/kiezen differ by more than an ending
  // A description that adds a fact passes.
  assert.equal(
    repeats('Language', 'The language Marnu speaks to you. Saved on this device only.'),
    false,
  );
  assert.equal(repeats('Paid', 'Filed and paid. Nothing left to do.'), false);
  assert.equal(
    repeats('Enable crossfade', 'Smoothly fade out the current track while fading in the next.'),
    false,
  );
  assert.equal(repeats('Sign in', 'Sign in to see how your business is doing.'), false);
});

test('label and description pair by name, by suffix and by Android name', () => {
  const units = [
    { key: 'output.title', text: 'Select audio output device', line: 1 },
    { key: 'output.description', text: 'Select the audio output device for playback.', line: 2 },
    { key: 'form.terms', text: 'Warranty terms', line: 3 },
    { key: 'form.termsHint', text: 'The warranty terms.', line: 4 },
    { key: 'gapless_title', text: 'Gapless playback', line: 5 },
    { key: 'gapless_summary', text: 'Gapless playback of your tracks.', line: 6 },
    { key: 'lang.title', text: 'Language', line: 7 },
    { key: 'lang.description', text: 'Saved on this device only.', line: 8 },
  ];
  const found = echoIssues(units);
  assert.deepEqual(
    found.map((i) => i.key),
    ['output.description', 'form.termsHint', 'gapless_summary'],
  );
  assert.equal(found[0].rule, 'label-echo');
  assert.equal('hint' in found[0], false);
  assert.ok(roles('a.b.title').some((r) => r.group === 'a.b' && r.role === 'label'));
});
