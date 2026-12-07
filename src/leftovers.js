// Leftovers: text from a template, a draft or a chat assistant that reached the product, and
// Markdown shown as typed. "[Describe the feature]", "TODO", "Lorem ipsum", "2025-XX-XX", "I hope
// this helps", "As an AI language model"; "**Save**", "## Settings", "[docs](https://...)". No
// reader is helped by any of them, so each is a finding (decision log 2026-12-07; the signs are
// from Wikipedia's "Signs of AI writing").
//
// Read per block (a string, a paragraph, a heading), not per sentence: a heading mark is only one
// at the start of a block, and a sentence splitter would cut "Certainly! Here is" in two. Markdown
// marks are not looked for where the source is Markdown or MDX, where they are the syntax.

import { LEFTOVERS } from './lists.js';

/** @typedef {import('./rules.js').Issue} Issue */

/**
 * The leftovers in one block of text, at most one of each kind.
 * @param {string} text @param {string} lang
 * @param {{ markdown?: boolean }} [options] markdown: false where the source is Markdown
 * @returns {Issue[]}
 */
export function leftoverIssues(text, lang, options = {}) {
  /** @type {Issue[]} */
  const issues = [];
  // The words found, cut to 40 characters: a heading mark matches its whole line.
  const first = (/** @type {RegExp[]} */ patterns) => {
    const hit = patterns
      .map((re) => text.match(re))
      .find(Boolean)?.[0]
      .trim();
    return hit && hit.length > 40 ? `${hit.slice(0, 39)}…` : hit;
  };

  const placeholder = first(LEFTOVERS.placeholder);
  if (placeholder)
    issues.push({
      rule: 'leftover',
      message: `"${placeholder}" is placeholder text: write the real text or remove it`,
    });
  const chat = first(LEFTOVERS.chat[lang] ?? []);
  if (chat)
    issues.push({
      rule: 'leftover',
      message: `"${chat}" is a chat assistant talking to its user: remove it`,
    });
  if (options.markdown !== false) {
    const mark = first(LEFTOVERS.markdown);
    if (mark)
      issues.push({
        rule: 'leftover',
        message: `"${mark}" is Markdown shown as typed: render it or remove the marks`,
      });
  }
  return issues;
}
