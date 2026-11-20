import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readHtml } from '../src/html.js';

const page = (main, lang = 'nl') => `<!doctype html>
<html lang="${lang}">
<head><title>Titel die niet telt</title><script>var x = "Script telt niet.";</script></head>
<body>
<header><nav><a href="/">Navigatie telt niet</a></nav></header>
<main>
${main}
</main>
<footer><p>De footer telt niet.</p></footer>
</body>
</html>`;

const texts = (html) => readHtml(html).blocks.map((b) => b.text);

test('reads the language and only the blocks inside <main>', () => {
  const result = readHtml(page('<h1>Kop</h1>\n<p>Een zin.</p>'));
  assert.equal(result.lang, 'nl');
  assert.deepEqual(
    result.blocks.map((b) => b.text),
    ['Kop', 'Een zin.'],
  );
});

test('keeps the line each block starts on', () => {
  const { blocks } = readHtml(page('<p>Eerste.</p>\n\n<p>Derde regel.</p>'));
  assert.equal(blocks[1].line - blocks[0].line, 2);
});

test('leaves out aria-hidden, hidden, scripts, svg and alt text', () => {
  const html = page(`
    <p>Zichtbaar<span aria-hidden="true"> · verborgen</span>.</p>
    <p hidden>Helemaal verborgen.</p>
    <div aria-hidden="true"><p>Ook verborgen.</p></div>
    <p><svg><text>Tekening</text></svg>Met plaatje <img alt="Alt telt niet"></p>`);
  assert.deepEqual(texts(html), ['Zichtbaar.', 'Met plaatje']);
});

test('a line break is a space between words, as a browser shows it', () => {
  // silentpixel-site's fietsenmaker concept, 2026-11-20: read as "gebrachtis" before.
  const html = page(
    '<p class="mono">Vóór 9:30 gebracht<br />is dezelfde dag klaar<br>ook op zaterdag</p>',
  );
  assert.deepEqual(texts(html), ['Vóór 9:30 gebracht is dezelfde dag klaar ook op zaterdag']);
});

test('a block holding blocks is read through them, so nothing counts twice', () => {
  const html = page(
    '<li><p>Binnen.</p><p>Nog een.</p></li><blockquote><p>Citaat.</p></blockquote>',
  );
  assert.deepEqual(texts(html), ['Binnen.', 'Nog een.', 'Citaat.']);
});

test('a caption of title over line is two blocks, not one run-on word', () => {
  const html = page(
    '<figure><figcaption><span>Belastingen</span><span>De btw die je afdraagt.</span></figcaption></figure>',
  );
  assert.deepEqual(texts(html), ['Belastingen', 'De btw die je afdraagt.']);
});

test('a block with its own text is not split', () => {
  const html = page('<p>Lees <strong>dit</strong> en <em>dat</em>.</p>');
  assert.deepEqual(texts(html), ['Lees dit en dat.']);
});

test('a page without <main> is read from <body>', () => {
  const html = '<html lang="en"><body><p>Only body.</p></body></html>';
  assert.deepEqual(texts(html), ['Only body.']);
});
