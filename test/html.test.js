import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { readHtml } from '../src/html.js';
import { check } from '../src/index.js';
import { sentences } from '../src/text.js';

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

test('a line break separates lines so words and sentences do not merge', () => {
  // silentpixel-site's fietsenmaker concept, 2026-11-20: read as "gebrachtis" before.
  const html = page(
    '<p class="mono">Vóór 9:30 gebracht<br />is dezelfde dag klaar<br>ook op zaterdag</p>',
  );
  assert.deepEqual(texts(html), ['Vóór 9:30 gebracht\nis dezelfde dag klaar\nook op zaterdag']);
  assert.deepEqual(sentences(texts(html)[0], 'nl'), [
    'Vóór 9:30 gebracht',
    'is dezelfde dag klaar',
    'ook op zaterdag',
  ]);
  // Ordinary source newlines inside HTML text still collapse to a single space.
  const wrapped = page('<p>Een gewone zin\nover twee regels in de broncode.</p>');
  assert.deepEqual(texts(wrapped), ['Een gewone zin over twee regels in de broncode.']);
});

test('a hidden block inside a block does not hide the outer block text', () => {
  const html = page(
    '<li>Zichtbare tekst<div hidden><p>Verborgen blok.</p></div></li>' +
      '<li>Nog zichtbaar<div aria-hidden="true"><p>Ook verborgen.</p></div></li>',
  );
  assert.deepEqual(texts(html), ['Zichtbare tekst', 'Nog zichtbaar']);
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

test('a part in another language keeps it, and a page splits into one document per language', async () => {
  // silentpixel-site's terms, 2026-11-20: an English page with the Dutch terms in <div lang="nl">.
  const html = page(
    `<h1>Terms</h1>
<p>These terms apply.</p>
<div lang="nl"><h2>Voorwaarden</h2><p>Indien je wilt, kan dat. <a href="/a">Lees meer</a></p></div>
<p lang="en-GB">Back in English.</p>
<p><a href="/nl" lang="nl">NL</a></p>`,
    'en',
  );
  const { blocks, links } = readHtml(html);
  assert.deepEqual(
    blocks.map((b) => [b.text, b.lang ?? '']),
    [
      ['Terms', ''],
      ['These terms apply.', ''],
      ['Voorwaarden', 'nl'],
      ['Indien je wilt, kan dat. Lees meer', 'nl'],
      ['Back in English.', 'en-GB'],
      ['NL', ''],
    ],
  );
  assert.deepEqual(
    links.map((l) => [l.text, l.lang ?? '']),
    [
      ['Lees meer', 'nl'],
      ['NL', 'nl'],
    ],
  );

  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-html-'));
  const file = join(dir, 'terms.html');
  writeFileSync(file, html);
  const results = await check([file], { cwd: dir });
  assert.deepEqual(
    results.map((r) => [r.file, r.lang, r.formula, r.sentences]),
    [
      ['terms.html', 'en', 'Flesch', 4],
      ['terms.html', 'nl', 'Flesch-Douma', 3],
    ],
  );
  // The Dutch part gets the Dutch rules and its own links.
  const nl = results[1].issues.map((/** @type {any} */ i) => i.rule);
  assert.ok(nl.includes('hard-word') && nl.includes('link-text'), nl.join());
});

test('a list item’s own text around its sublist is read, in order and on its line', () => {
  const html = page(
    '<ul>\n<li>\n  Fruit <b>en</b> groente\n  <ul><li>Appels</li></ul>\n  Daarna meer.</li></ul>',
  );
  const { blocks } = readHtml(html);
  assert.deepEqual(
    blocks.map((b) => b.text),
    ['Fruit en groente', 'Appels', 'Daarna meer.'],
  );
  assert.deepEqual(
    blocks.map((b) => b.line - blocks[0].line),
    [0, 1, 2],
  );
});

test('text straight in a div is read; a button, a label and a lone span are not', () => {
  const html = page(
    `<div>Tekst in een <em>div</em>.<p>Alinea.</p>Nog wat.</div>
    <div><button>Opslaan</button><label>Naam <input></label><span>12</span></div>
    <div hidden>Verborgen.</div><div>Zichtbaar<span aria-hidden="true"> x</span></div>
    <div> · </div><div lang="en">English text.</div>`,
  );
  const { blocks } = readHtml(html);
  assert.deepEqual(
    blocks.map((b) => [b.text, b.lang ?? '']),
    [
      ['Tekst in een div.', ''],
      ['Alinea.', ''],
      ['Nog wat.', ''],
      ['Zichtbaar', ''],
      ['English text.', 'en'],
    ],
  );
});
