import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { check, collect } from '../src/index.js';
import { plainInline, readMarkdown } from '../src/markdown.js';

const dir = mkdtempSync(join(tmpdir(), 'leesbaar-markdown-'));
const write = (/** @type {string} */ name, /** @type {string[]} */ lines) => {
  const file = join(dir, name);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, lines.join('\n'));
  return file;
};

test('inline syntax: links keep their text, images and markup go, escapes stay text', () => {
  assert.equal(
    plainInline('Read **the [guide](https://example.com/a)** first.'),
    'Read the guide first.',
  );
  assert.equal(plainInline('See ![a chart of sales](chart.png) above.'), 'See above.');
  assert.equal(plainInline('Run `pnpm build` or `check`.'), 'Run {code} or check.');
  assert.equal(plainInline('I / We (\\*) withdraw (\\*) now.'), 'I / We (*) withdraw (*) now.');
  assert.equal(plainInline('Set snake_case_name, _not_ *this*.'), 'Set snake_case_name, not this.');
  assert.equal(plainInline('A <abbr title="x">KvK</abbr> number{/* note */}.'), 'A KvK number.');
  assert.equal(plainInline('Go to <https://example.com>.'), 'Go to https://example.com.');
});

test('blocks with their lines: headings, paragraphs, items, quotes and table cells', () => {
  const file = write('blocks.md', [
    '# A title', //                                 1
    '',
    'A paragraph that runs', //                     3
    'over two lines.',
    '',
    '- First item.', //                             6
    '  More of the first item.',
    '- [x] A done task.', //                        8
    '',
    '> A quoted line.', //                         10
    '',
    '| Settle early | Can wait |', //              12
    '| --- | --- |',
    '| How records are named | The polish |', //   14
    '',
    'Setext heading', //                           16
    '---',
    '',
    '***',
    '[ref]: https://example.com',
  ]);
  assert.deepEqual(readMarkdown(file).blocks, [
    { text: 'A title', line: 1, heading: 1 },
    { text: 'A paragraph that runs over two lines.', line: 3, paragraph: true },
    { text: 'First item. More of the first item.', line: 6 },
    { text: 'A done task.', line: 8 },
    { text: 'A quoted line.', line: 10, paragraph: true },
    { text: 'Settle early', line: 12 },
    { text: 'Can wait', line: 12 },
    { text: 'How records are named', line: 14 },
    { text: 'The polish', line: 14 },
    { text: 'Setext heading', line: 16, heading: 2 },
  ]);
});

test('code, front matter and comments are left out; the front matter gives the language', () => {
  const file = write('page.md', [
    '---',
    'title: Over ons',
    'lang: nl',
    '---',
    '',
    'Een zin.',
    '',
    '```js',
    'const zin = "Geen tekst.";',
    '```',
    '',
    '    ingesprongen code',
    '',
    '<!-- Een opmerking',
    'over twee regels. -->',
    'Nog een zin.',
  ]);
  const { lang, blocks } = readMarkdown(file);
  assert.equal(lang, 'nl');
  assert.deepEqual(blocks, [
    { text: 'Een zin.', line: 6, paragraph: true },
    { text: 'Nog een zin.', line: 16, paragraph: true },
  ]);
});

test('MDX: exports and imports go; a component gives its text and its text props', () => {
  const file = write('article.en.mdx', [
    "import { Screen } from '../components';", //   1
    '',
    'export const article = {', //                 3
    "  title: 'Case study',",
    "  summary: 'Not read here.',",
    '};',
    '',
    '<Screen', //                                  8
    '  product="nearwell"',
    '  name="Reconnect before it fades"',
    '  caption="Home: the planned meetings."',
    '/>',
    '',
    '<Callout title="A test for any feature">', // 14
    'The text inside the callout.', //             15
    '</Callout>',
    '',
    '<img alt="Alt text is not read." src="a.png" />',
  ]);
  const { lang, blocks } = readMarkdown(file);
  assert.equal(lang, 'en');
  assert.deepEqual(blocks, [
    { text: 'Reconnect before it fades', line: 8 },
    { text: 'Home: the planned meetings.', line: 8 },
    { text: 'A test for any feature', line: 14 },
    { text: 'The text inside the callout.', line: 15, paragraph: true },
  ]);
});

test('a folder is walked for .md and .mdx, not a README or other repository file', () => {
  const root = join(dir, 'walk');
  write('walk/content/about.mdx', ['Hello there.']);
  write('walk/content/nl/over.md', ['Hallo daar.']);
  write('walk/README.md', ['How to build.']);
  write('walk/CHANGELOG.md', ['Fixed.']);
  const rel = collect([root]).map((f) =>
    f
      .slice(root.length + 1)
      .split('\\')
      .join('/'),
  );
  assert.deepEqual(rel, ['content/about.mdx', 'content/nl/over.md']);
  assert.deepEqual(collect([join(root, 'README.md')]).length, 1);
});

test('a folder named for a language gives it, after the front matter and the name', () => {
  // silentpixel-site's content/insights/nl/*.mdx carry no lang of their own.
  assert.equal(readMarkdown(write('site/insights/nl/over.mdx', ['Hallo daar.'])).lang, 'nl');
  assert.equal(readMarkdown(write('site/nl-NL/blog/post/over.md', ['Hallo.'])).lang, 'nl');
  assert.equal(readMarkdown(write('site/nl/about.en.md', ['Hello.'])).lang, 'en');
  assert.equal(readMarkdown(write('site/nl/fm.md', ['---', 'lang: en', '---', 'Hi.'])).lang, 'en');
  // Not a folder that only looks like a code, and not one too far up.
  assert.equal(readMarkdown(write('site/ui/about.md', ['Hello.'])).lang, '');
  assert.equal(readMarkdown(write('nl/a/b/c/about.md', ['Hello.'])).lang, '');
});

test('a long paragraph is a hint; a list item, a cell or a heading never is', async () => {
  const long = Array.from({ length: 12 }, (_, k) => `Sentence ${k} has a few more words in it.`);
  const text = long.join(' '); // 12 sentences, 108 words
  const md = write('para/page.md', [text, '', `- ${text}`, '', `| ${text} |`, '', `# ${text}`]);
  const html = write('para/page.html', [
    '<main>',
    `<p>${text}</p>`,
    `<ul><li>${text}</li></ul>`,
    `<table><tr><td>${text}</td></tr></table>`,
    '</main>',
  ]);
  const hints = async (/** @type {any} */ config) =>
    (await check([md, html], { config }))
      .flatMap((r) => r.issues)
      .filter((i) => i.rule === 'long-paragraph');
  const found = await hints({});
  assert.deepEqual(
    found.map((i) => [i.line, i.hint, i.message, i.text]),
    [1, 2].map((line) => [
      line,
      true,
      'paragraph of 108 words (limit 100): split it where the point changes',
      'Sentence 0 has a few more words in it.',
    ]),
  );
  // A sentence limit when the project sets one, a higher word limit, or none at all.
  assert.equal(
    (await hints({ paragraph: { words: 200, sentences: 5 } }))[0].message,
    'paragraph of 12 sentences (limit 5): split it where the point changes',
  );
  assert.deepEqual(await hints({ paragraph: { words: 200 } }), []);
  assert.deepEqual(await hints({ paragraph: false }), []);
});
