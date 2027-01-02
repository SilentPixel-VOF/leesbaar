// Reads a built HTML page: its language and the text blocks a visitor reads in <main>.
//
// Only the page's own text counts: paragraphs, headings, list items, captions, quotes and table
// cells inside <main> (or <body> when a page has no <main>), not the header, the footer, alt texts,
// scripts, or anything aria-hidden or hidden. A block that holds another block is read through that
// one instead, so nothing is counted twice, and its own text around them (a list item before its
// sublist) is a block too, as is text straight in a <div>. Each block keeps the line it starts on in the file.
//
// No stylesheet is applied, so a caption laid out as a title over a line (two spans in a flex
// column) would read as one run-on word: a block whose text is all in two or more child elements
// is read as those children, one block each. First seen on silentpixel.net, 2026-11-16.

import { parse } from 'parse5';

const BLOCK = new Set([
  'p',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'dt',
  'dd',
  'figcaption',
  'blockquote',
  'td',
  'th',
]);
/** Elements whose own text, outside any block, is the page's text too: not a button or a label. */
const CONTAINER = new Set(['main', 'body', 'div', 'section', 'article', 'aside']);
/** Elements that run on with the text around them. Any other one ends it. */
const INLINE = new Set(
  (
    'a abbr b bdi bdo br cite code data del dfn em font i img ins kbd mark q s samp small span ' +
    'strong sub sup time u var wbr'
  ).split(' '),
);
const SKIP = new Set(['script', 'style', 'svg', 'template', 'noscript', 'head']);

const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const elements = (node) => (node.childNodes ?? []).filter((n) => n.tagName);
const isHidden = (node) =>
  SKIP.has(node.tagName) || attr(node, 'aria-hidden') === 'true' || attr(node, 'hidden') != null;

/** The language an element is in: its own lang, else the nearest one above it. */
const langOf = (/** @type {any} */ node, /** @type {string} */ above) =>
  (attr(node, 'lang') ?? '').trim() || above;

/** The first element with a tag, and the language it is in. */
function findWithLang(/** @type {any} */ node, /** @type {string} */ tag, lang = '') {
  const own = node.tagName ? langOf(node, lang) : lang;
  if (node.tagName === tag) return { node, lang: own };
  for (const child of node.childNodes ?? []) {
    const hit = findWithLang(child, tag, own);
    if (hit) return hit;
  }
  return null;
}

function find(node, tag) {
  if (node.tagName === tag) return node;
  for (const child of node.childNodes ?? []) {
    const hit = find(child, tag);
    if (hit) return hit;
  }
  return null;
}

function textOf(node) {
  if (node.nodeName === '#text') return node.value.replace(/\s+/g, ' ');
  // A line break separates lines so sentences() does not merge lines without punctuation, while
  // still separating words ("gebracht<br>is", silentpixel-site, 2026-11-20).
  if (node.tagName === 'br') return '\n';
  if (node.tagName && isHidden(node)) return '';
  return (node.childNodes ?? []).map(textOf).join('');
}

function hasBlockInside(node) {
  return elements(node).some(
    (child) => !isHidden(child) && (BLOCK.has(child.tagName) || hasBlockInside(child)),
  );
}

/**
 * The runs of text a node holds beside its blocks: text and inline elements in a row, with some
 * text of the node's own. "<li>Fruit <ul>...</ul></li>" gives "Fruit"; <div><span>12</span></div>
 * gives none, since all its text is an inline element's.
 * @returns {Map<any, any>} the first node of each run to the run, as a node textOf() reads
 */
function ownRuns(/** @type {any} */ node) {
  const runs = new Map();
  /** @type {any[]} */
  let run = [];
  const end = () => {
    const first = run.find((n) => textOf(n).trim());
    if (first && run.some((n) => n.nodeName === '#text' && /\p{L}/u.test(n.value))) {
      const at = first.sourceCodeLocation?.startLine ?? 0;
      // A text node starts at the line break before its words.
      const skipped = first.nodeName === '#text' ? /^\s*/.exec(first.value)?.[0] : '';
      const startLine = at && at + (skipped?.split('\n').length ?? 1) - 1;
      runs.set(run[0], { childNodes: run, sourceCodeLocation: { startLine } });
    }
    run = [];
  };
  for (const child of node.childNodes ?? []) {
    const runsOn = child.tagName
      ? isHidden(child) || (INLINE.has(child.tagName) && !hasBlockInside(child))
      : child.nodeName === '#text';
    if (runsOn) run.push(child);
    else if (child.tagName) end();
  }
  end();
  return runs;
}

function split(node) {
  const ownText = (node.childNodes ?? []).some(
    (n) => n.nodeName === '#text' && n.value.trim() !== '',
  );
  const children = elements(node).filter((c) => !isHidden(c));
  return !ownText && children.length >= 2 ? children.flatMap(split) : [node];
}

/**
 * A block is a paragraph when it is a <p> read whole: list items, headings, cells and captions
 * are not, and neither are the pieces of a split one.
 * Links are kept apart, each with its accessible name, for the link-text check: in <main> (or
 * <body>), like the blocks.
 * A block or link in another language than the page's (an element's lang) carries it as `lang`.
 * @returns {{ lang: string, blocks: { text: string, line: number, paragraph?: boolean, heading?: number,
 *   lang?: string }[], links: { text: string, line: number, lang?: string }[] }}
 */
export function readHtml(source) {
  const doc = parse(source, { sourceCodeLocationInfo: true });
  const html = find(doc, 'html');
  const lang = (html && attr(html, 'lang')) || '';
  const start = findWithLang(doc, 'main') ?? findWithLang(doc, 'body') ?? { node: doc, lang };
  const root = start.node;
  // A part in another language (<div lang="nl"> on an English page, as silentpixel-site's terms
  // are) keeps its own: a block or link carries `lang` when it differs from the page's.
  const other = (/** @type {string} */ l) => (l && l !== lang ? { lang: l } : {});

  const found = [];
  (function walk(node, /** @type {string} */ at) {
    if (node.tagName && isHidden(node)) return;
    const here = node.tagName ? langOf(node, at) : at;
    if (BLOCK.has(node.tagName) && !hasBlockInside(node)) {
      const parts = split(node);
      // A heading's level, kept for its pieces too: the subheading check reads where they are.
      const heading = Number(/^h([1-6])$/.exec(node.tagName)?.[1] ?? 0);
      found.push(
        ...parts.map((n) => ({
          node: n,
          heading,
          paragraph: n === node && node.tagName === 'p',
          lang: langOf(n, here),
        })),
      );
      return;
    }
    const reads = BLOCK.has(node.tagName) || CONTAINER.has(node.tagName);
    const runs = reads ? ownRuns(node) : new Map();
    for (const child of node.childNodes ?? []) {
      const run = runs.get(child);
      if (run) found.push({ node: run, heading: 0, paragraph: false, lang: here });
      if (child.tagName) walk(child, here);
    }
  })(root, start.lang);

  const blocks = found
    .map(({ node, heading, paragraph, lang: l }) => ({
      text: textOf(node)
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim())
        .filter(Boolean)
        .join('\n'),
      line: node.sourceCodeLocation?.startLine ?? 0,
      ...(paragraph ? { paragraph } : {}),
      ...(heading ? { heading } : {}),
      ...other(l),
    }))
    .filter((b) => b.text);

  /** @type {{ text: string, line: number, lang?: string }[]} */
  const links = [];
  (function walk(node, /** @type {string} */ at) {
    if (node.tagName && isHidden(node)) return;
    const here = node.tagName ? langOf(node, at) : at;
    if (node.tagName === 'a' && attr(node, 'href') != null) {
      // aria-labelledby names it from elsewhere on the page: not read here, so not judged.
      if (attr(node, 'aria-labelledby') == null) {
        const text = linkName(node);
        if (text)
          links.push({ text, line: node.sourceCodeLocation?.startLine ?? 0, ...other(here) });
      }
      return;
    }
    for (const child of elements(node)) walk(child, here);
  })(root, start.lang);
  return { lang, blocks, links };
}

/**
 * A link's accessible name, as a screen reader says it: aria-label, else its text (screen-reader
 * only text included, aria-hidden text not) with an image's alt, else its title.
 */
function linkName(/** @type {any} */ node) {
  const label = attr(node, 'aria-label');
  if (label?.trim()) return label.replace(/\s+/g, ' ').trim();
  /** @returns {string} */
  const name = (/** @type {any} */ n) => {
    if (n.nodeName === '#text') return n.value;
    if (n.tagName === 'br') return ' ';
    if (n.tagName && isHidden(n)) return '';
    if (n.tagName === 'img') return ` ${attr(n, 'alt') ?? ''} `;
    return (n.childNodes ?? []).map(name).join('');
  };
  const text = name(node).replace(/\s+/g, ' ').trim();
  return text || (attr(node, 'title') ?? '').replace(/\s+/g, ' ').trim();
}
