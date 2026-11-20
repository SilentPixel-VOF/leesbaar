import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check } from '../src/index.js';
import { readHtml } from '../src/html.js';
import { linkIssue, rulesFor } from '../src/rules.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-links-'));
const write = (/** @type {string} */ name, /** @type {string} */ text) => {
  const file = join(dir, name);
  writeFileSync(file, text);
  return file;
};

test('the HTML reader keeps each link in <main> with its accessible name and line', () => {
  const { links } = readHtml(
    [
      '<html lang="nl"><body><nav><a href="/">Home</a></nav><main>', // 1
      '<p>Ons artikel. <a href="/a">Lees meer</a></p>', //               2
      '<a href="/b">Lees meer<span class="sr-only"> over prijzen</span></a>',
      '<a href="/c" aria-label="Alles over prijzen">Lees meer</a>',
      '<a href="/d"><img src="x.png" alt="Ons logo"></a>',
      '<a href="/e" title="Contact"><svg></svg></a>',
      '<a href="/f">Hier <span aria-hidden="true">→</span></a>',
      '<a href="/g" aria-labelledby="kop">Lees meer</a>',
      '<a name="anker">Geen link</a>',
      '</main></body></html>',
    ].join('\n'),
  );
  assert.deepEqual(links, [
    { text: 'Lees meer', line: 2 },
    { text: 'Lees meer over prijzen', line: 3 },
    { text: 'Alles over prijzen', line: 4 },
    { text: 'Ons logo', line: 5 },
    { text: 'Contact', line: 6 },
    { text: 'Hier', line: 7 },
  ]);
});

test('vague link text is a hint in Dutch and English, whole text only', () => {
  const rules = rulesFor('nl');
  for (const text of ['Lees meer', 'klik hier', 'Meer info', 'Read more →', 'Click here.', 'here'])
    assert.equal(linkIssue(text, rules)?.rule, 'link-text', text);
  for (const text of ['Lees meer over prijzen', 'Hier vind je de prijzen', 'Contact', 'Meerdere'])
    assert.equal(linkIssue(text, rules), null, text);
  assert.deepEqual(linkIssue('Lees meer', rules), {
    rule: 'link-text',
    message: 'link text "Lees meer" does not say where it goes: name the page or the action',
    hint: true,
  });
  assert.equal(linkIssue('Lees meer', rulesFor('nl', { linkText: false })), null);
});

test('a page and a Markdown file report their vague links, and never fail --strict', async () => {
  const page = write(
    'page.html',
    '<html lang="nl"><main>\n<p>Tekst. <a href="/a">Klik hier</a></p>\n</main></html>',
  );
  const md = write(
    'post.en.md',
    [
      '# Title',
      '',
      'Our pricing, [read more](/pricing) or [our pricing page][p].',
      '',
      '![here](x.png)',
    ].join('\n'),
  );
  const results = await check([page, md], {});
  const found = results.flatMap((r) =>
    r.issues
      .filter((i) => i.rule === 'link-text')
      .map((i) => [r.file.split(/[\\/]/).pop(), i.line, i.text]),
  );
  assert.deepEqual(found, [
    ['page.html', 2, 'Klik hier'],
    ['post.en.md', 3, 'read more'],
  ]);
  assert.ok(results.flatMap((r) => r.issues).every((i) => i.hint === true));
});
