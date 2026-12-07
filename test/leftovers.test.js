import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check } from '../src/index.js';
import { leftoverIssues } from '../src/leftovers.js';

const found = (/** @type {string} */ text, lang = 'en', options = {}) =>
  leftoverIssues(text, lang, options).map((i) => i.message.match(/^"(.*?)"/)?.[1]);

test('placeholder text is a finding', () => {
  for (const [text, hit] of [
    ['[Describe the feature in one sentence]', '[Describe the feature in one sentence]'],
    ['TODO: write the onboarding text', 'TODO'],
    ['Lorem ipsum dolor sit amet.', 'Lorem ipsum'],
    ['Published on 2025-XX-XX.', '2025-XX-XX'],
    ['See INSERT_SOURCE_URL for details.', 'INSERT_SOURCE_URL'],
    ['Paste PASTE_LINK_HERE below.', 'PASTE_LINK_HERE'],
    ['[Vul hier uw naam in]', '[Vul hier uw naam in]'],
  ])
    assert.deepEqual(found(text), [hit], text);
  const [issue] = leftoverIssues('TODO', 'en');
  assert.equal(issue.rule, 'leftover');
  assert.equal('hint' in issue, false);
});

test('a chat assistant talking to its user is a finding, in English and Dutch', () => {
  assert.deepEqual(found('I hope this helps! Let me know.'), ['I hope this helps']);
  assert.deepEqual(found('Certainly! Here is a description of the app.'), ['Certainly! Here is']);
  assert.deepEqual(found('As an AI language model, I cannot say.'), ['As an AI']);
  assert.deepEqual(found('Ik hoop dat dit helpt.', 'nl'), ['Ik hoop dat dit helpt']);
  assert.deepEqual(found('Natuurlijk! Hier is de tekst.', 'nl'), ['Natuurlijk! Hier is']);
});

test('Markdown shown as typed is a finding, except in a Markdown source', () => {
  assert.deepEqual(found('Tap **Save** when done.'), ['**Save**']);
  assert.deepEqual(found('## Settings'), ['## Settings']);
  assert.deepEqual(found('Read [the guide](https://example.com/guide).'), [
    '[the guide](https://example.com/guide)',
  ]);
  assert.deepEqual(found('Tap **Save** when done.', 'en', { markdown: false }), []);
});

test('ordinary text with the same words passes', () => {
  for (const [text, lang] of [
    ['To do', 'en'],
    ['Nog te doen', 'nl'],
    ['Sure!', 'en'],
    ['Of course you can change it later.', 'en'],
    ['Als AI je helpt, controleer het dan zelf.', 'nl'],
    ['Room #2 is on the left.', 'en'],
    ['Step 3 of 5 (optional) [beta]', 'en'],
    ['2 * 3 = 6 and 4 * 5 = 20.', 'en'],
    ['Natuurlijk kan dat.', 'nl'],
  ])
    assert.deepEqual(found(text, lang), [], text);
});

test('a run finds leftovers in strings files and pages, and not Markdown marks in Markdown', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-leftovers-'));
  const json = join(dir, 'en.json');
  writeFileSync(
    json,
    JSON.stringify({ intro: { title: '## Welcome', body: 'TODO' }, save: 'Save' }, null, 2),
  );
  const md = join(dir, 'page.md');
  // An escaped mark is text the writer meant: "\*\*" shows as "**" on purpose.
  writeFileSync(
    md,
    [
      '# Welcome',
      '',
      'Tap **Save** when done. TODO: a screenshot.',
      '',
      String.raw`Type \*\*bold\*\* to bold.`,
    ].join('\n'),
  );
  const results = await check([json, md], { cwd: dir });
  const issues = (/** @type {string} */ name) =>
    results
      .find((r) => r.file === name)
      ?.issues.filter((/** @type {any} */ i) => i.rule === 'leftover')
      .map((/** @type {any} */ i) => `${i.key ?? i.line}: ${i.message.match(/^"(.*?)"/)?.[1]}`);
  assert.deepEqual(issues('en.json'), ['intro.title: ## Welcome', 'intro.body: TODO']);
  assert.deepEqual(issues('page.md'), ['3: TODO']);
  // "TODO" is one finding, not also an abbreviation to explain.
  assert.equal(
    results.flatMap((r) => r.issues).some((/** @type {any} */ i) => i.rule === 'abbreviation'),
    false,
  );

  const off = await check([json], { cwd: dir, config: { leftovers: false } });
  assert.equal(
    off[0].issues.some((/** @type {any} */ i) => i.rule === 'leftover'),
    false,
  );
});
