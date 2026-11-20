import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check, subheadingIssue } from '../src/index.js';
import { readHtml } from '../src/html.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-subheadings-'));
/** A paragraph of n words: "Woord woord ... woord." */
const words = (/** @type {number} */ n) =>
  `Woord ${Array.from({ length: n - 1 }, () => 'woord').join(' ')}.`;

test('the HTML reader marks headings with their level', () => {
  const { blocks } = readHtml(
    '<html><main><h1>Titel</h1><p>Tekst.</p><h2><span>Kop</span><span>twee</span></h2></main></html>',
  );
  assert.deepEqual(
    blocks.map((b) => [b.text, b.heading ?? 0]),
    [
      ['Titel', 1],
      ['Tekst.', 0],
      ['Kop', 2],
      ['twee', 2],
    ],
  );
});

test('the longest run without a subheading is one hint per page, where it starts', () => {
  const units = [
    { text: 'Titel', line: 1, heading: 1 },
    { text: words(150), line: 2 },
    { text: words(100), line: 3 },
    { text: 'Kop', line: 4, heading: 2 },
    { text: words(200), line: 5 },
    { text: words(200), line: 6 },
    { text: 'Nog een kop', line: 7, heading: 3 },
    { text: words(50), line: 8 },
  ];
  assert.deepEqual(subheadingIssue(units, 300), {
    rule: 'subheadings',
    message: '400 words without a subheading (limit 300): add one where the topic changes',
    hint: true,
    line: 5,
    text: words(200),
  });
  // Headings are not words: 250 before the first subheading, 400 after it.
  assert.equal(subheadingIssue(units, 400), null);
  assert.equal(subheadingIssue(units.slice(0, 4), 249)?.line, 2);
  // Any heading breaks a run, an h1 halfway down a page too.
  const twoParts = [
    { text: words(200), line: 1 },
    { text: 'Deel twee', line: 2, heading: 1 },
    { text: words(200), line: 3 },
  ];
  assert.equal(subheadingIssue(twoParts, 300), null);
});

test('a page and a Markdown file with no subheading are one run; the limit is configurable', async () => {
  const page = join(dir, 'page.html');
  writeFileSync(
    page,
    `<html lang="nl"><main><h1>Titel</h1>\n<p>${words(200)}</p>\n<p>${words(150)}</p></main></html>`,
  );
  const md = join(dir, 'post.nl.md');
  writeFileSync(md, ['# Titel', '', words(200), '', '## Kop', '', words(200)].join('\n'));
  const hints = async (/** @type {any} */ config) =>
    (await check([page, md], { config })).flatMap((r) =>
      r.issues
        .filter((i) => i.rule === 'subheadings')
        .map((i) => [r.file.split(/[\\/]/).pop(), i.line]),
    );
  assert.deepEqual(await hints({}), [['page.html', 2]]);
  assert.deepEqual(await hints({ subheadings: { words: 150 } }), [
    ['page.html', 2],
    ['post.nl.md', 3],
  ]);
  assert.deepEqual(await hints({ subheadings: false }), []);
});
