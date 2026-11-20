// Markdown and MDX, read like a built page: block by block (paragraphs, headings, list items,
// quotes, table cells), each with the line it starts on, so a long sentence is found in the
// source a writer edits rather than in the build.
//
// Left out, as the HTML reader leaves them out: code (fenced and indented), front matter, HTML
// comments, images and their alt text, link targets, reference definitions, and in MDX the
// import and export statements and {/* comments */}. A component's own text is read: what is
// between its tags, and its string props with a text-like name (title, caption, name, label,
// description), as <Callout title="..."> and <Screen caption="..." /> on silentpixel-site show
// them. Written for CommonMark as sites use it, without a parser: the format is line based, and a
// parser with MDX support would be several dependencies for one format.

import { readFileSync } from 'node:fs';

import { langFromPath } from './strings.js';
import { langCode } from './text.js';

/** Props whose string value is shown as text. alt is not: the HTML reader leaves alt text out. */
const TEXT_PROPS = new Set(['title', 'caption', 'name', 'label', 'description']);

/** Inline Markdown as the reader sees it: emphasis, links, code and tags resolved. */
export function plainInline(/** @type {string} */ text) {
  // An escaped character (\* \_ \[) is text, not syntax: set aside first, put back last.
  /** @type {string[]} */
  const escaped = [];
  return (
    text
      .replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, (_, c) => `\uE000${escaped.push(c) - 1}\uE001`)
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '') // MDX comment
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // image, with its alt text
      .replace(/!\[[^\]]*\]\[[^\]]*\]/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // link: its text
      .replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1')
      .replace(/<(https?:\/\/[^>\s]+)>/g, '$1') // autolink
      .replace(/`+([^`]+)`+/g, (_, code) => (/\s/.test(code.trim()) ? '{code}' : code.trim()))
      .replace(/<\/?[A-Za-z][^<>]*>/g, ' ') // inline HTML or JSX tags
      .replace(/\[\^[^\]]+\]/g, '') // footnote reference
      // Emphasis, twice for nesting. An underscore inside a word (snake_case) is not emphasis.
      .replace(/(\*\*|\*|~~)(?=\S)([\s\S]*?\S)\1/g, '$2')
      .replace(/(\*\*|\*|~~)(?=\S)([\s\S]*?\S)\1/g, '$2')
      .replace(/(?<![\p{L}\d])(__|_)(?=\S)([\s\S]*?\S)\1(?![\p{L}\d])/gu, '$2')
      .replace(/\uE000(\d+)\uE001/g, (_, n) => escaped[Number(n)])
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** The string props with a text-like name in a JSX or HTML tag. */
function textProps(/** @type {string} */ tag) {
  return [
    ...tag.matchAll(/([A-Za-z]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/g),
  ]
    .filter((m) => TEXT_PROPS.has(m[1]))
    .map((m) => m[2] ?? m[3] ?? m[4]);
}

/** The language a front matter states: lang, language or locale. */
function frontLang(/** @type {string[]} */ lines) {
  for (const line of lines) {
    const m = /^(?:lang|language|locale)\s*[:=]\s*["']?([A-Za-z]{2,3})\b/.exec(line.trim());
    if (m) return m[1];
  }
  return '';
}

/**
 * Reads a Markdown or MDX file. The language is the front matter's lang, else the name
 * (about.nl.md), else a folder named for it (content/nl/).
 * Links come apart, with their text, for the link-text check.
 * @returns {{ lang: string, blocks: { text: string, line: number, paragraph?: boolean, heading?: number }[],
 *   links: { text: string, line: number }[] }}
 */
export function readMarkdown(/** @type {string} */ file) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  /** @type {{ text: string, line: number, paragraph?: boolean, heading?: number }[]} */
  const blocks = [];
  let lang = '';
  /** @type {{ parts: string[], line: number, paragraph?: boolean, heading?: number } | null} */
  let open = null;
  /** @type {{ text: string, line: number }[]} */
  const links = [];
  const close = () => {
    if (open) {
      const raw = open.parts.join(' ');
      const text = plainInline(raw);
      const paragraph = open.paragraph ? { paragraph: true } : {};
      const heading = open.heading ? { heading: open.heading } : {};
      if (/\p{L}/u.test(text)) blocks.push({ text, line: open.line, ...paragraph, ...heading });
      // Links, [text](url) and [text][ref], not images: the line is the block's.
      for (const m of raw.matchAll(/(?<!!)\[((?:[^\][]|\[[^\]]*\])*)\](?:\([^)]*\)|\[[^\]]*\])/g)) {
        const name = plainInline(m[1]);
        if (name) links.push({ text: name, line: open.line });
      }
    }
    open = null;
  };
  const block = (/** @type {string} */ text, /** @type {number} */ line, heading = 0) => {
    close();
    open = { parts: [text], line, ...(heading ? { heading } : {}) };
    close();
  };
  const add = (/** @type {string} */ text, /** @type {number} */ line) => {
    // Running text opens a paragraph; a list item's next lines join the item.
    if (open) open.parts.push(text);
    else open = { parts: [text], line, paragraph: true };
  };

  let i = 0;
  // Front matter: --- YAML --- or +++ TOML +++ on the first line.
  if (/^(---|\+\+\+)\s*$/.test(lines[0] ?? '')) {
    const fence = lines[0].trim();
    const end = lines.findIndex((l, k) => k > 0 && l.trim() === fence);
    if (end > 0) {
      lang = frontLang(lines.slice(1, end));
      i = end + 1;
    }
  }
  let fence = '';
  let blank = true;
  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    const at = i + 1;
    if (fence) {
      if (line.startsWith(fence)) fence = '';
      continue;
    }
    const fenceStart = /^(`{3,}|~{3,})/.exec(line);
    if (fenceStart) {
      close();
      fence = fenceStart[1];
      continue;
    }
    if (line === '') {
      close();
      blank = true;
      continue;
    }
    // Indented code: four spaces after a blank line, outside a list.
    if (blank && /^( {4}|\t)/.test(raw) && !open) continue;
    blank = false;
    // MDX: import and export statements, to the blank line that ends them.
    if (/^(import|export)\s/.test(raw)) {
      close();
      while (i + 1 < lines.length && lines[i + 1].trim() !== '') i++;
      continue;
    }
    // An HTML comment or MDX comment block, possibly over several lines.
    const comment = /^(<!--|\{\/\*)/.exec(line);
    if (comment) {
      const end = comment[1] === '<!--' ? '-->' : '*/}';
      while (!lines[i].includes(end) && i + 1 < lines.length) i++;
      continue;
    }
    // A tag on its own line: its text props, and its text if any follows on the same line. A tag
    // over several lines (<Screen\n  caption="..."\n/>) is gathered first.
    if (/^<\/?[A-Za-z]/.test(line)) {
      let tag = line;
      while (!/>/.test(tag) && i + 1 < lines.length) tag += ' ' + lines[++i].trim();
      close();
      const head = /^<[^>]*>/.exec(tag)?.[0] ?? tag;
      for (const prop of textProps(head)) block(prop, at);
      const rest = tag.slice(head.length);
      if (/\p{L}/u.test(plainInline(rest))) add(rest, at);
      continue;
    }
    // Reference definition: [id]: url
    if (/^\[[^\]]+\]:\s/.test(line)) continue;
    // Thematic break, or the underline of a setext heading.
    if (/^([-*_=])(\s*\1){2,}$/.test(line)) {
      // Under text, --- or === makes that text a heading, not a paragraph.
      if (open && /^[-=]/.test(line)) {
        open.paragraph = false;
        open.heading = line.startsWith('=') ? 1 : 2;
      }
      close();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*?)(\s+#+)?$/.exec(line);
    if (heading) {
      block(heading[2], at, heading[1].length);
      continue;
    }
    // A table row: each cell a block; the |---| row says nothing.
    if (line.startsWith('|')) {
      close();
      if (/^\|?[\s:|-]+\|?$/.test(line)) continue;
      for (const cell of line.replace(/^\||\|$/g, '').split(/(?<!\\)\|/)) block(cell, at);
      continue;
    }
    const quote = /^(>\s?)+(.*)$/.exec(line);
    const item = /^([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      // A task box ([ ] or [x]) is not text.
      close();
      open = { parts: [item[2].replace(/^\[[ xX]\]\s+/, '')], line: at };
    } else if (quote) {
      if (quote[2] === '') close();
      else add(quote[2], at);
    } else add(line, at);
  }
  close();
  return { lang: langCode(lang) || langFromPath(file), blocks, links };
}
