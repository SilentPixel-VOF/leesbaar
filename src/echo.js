// A description that repeats its label: "Select audio output device" over "Select the audio
// output device for playback." The reader learns nothing from the second line, and readers now take
// the pair as text a language model wrote. Only strings files have the keys that tie a label to its
// description, so this runs on those and not on pages.
//
// A label and its description are siblings under one parent key: `title` (or `label`, `name`,
// `heading`) beside `description` (or `summary`, `hint`, `help`, `subtitle`), as
// `settings.crossfade.title` and `settings.crossfade.description`; a key and the same key with a
// description suffix (`terms` and `termsHint`); or in Android, `crossfade_title` and
// `crossfade_summary`. The description repeats the label when it holds every content word of the
// label and adds at most two of its own, fewer than the label has: the label's words, a "the" and
// a "for playback". A description that adds a fact ("Saved on this device only") passes.

import { tokens } from './rules.js';

const LABEL = ['title', 'label', 'name', 'heading', 'toggle'];
// Not `caption`: a table caption names the table for a screen reader, beside its own title.
const DESCRIPTION = ['description', 'desc', 'summary', 'hint', 'help', 'subtitle'];
/** At most this many content words of its own, and fewer than the label has. */
const NOVEL = 2;

/** Words that carry no content, in English and Dutch. */
const FUNCTION_WORDS = new Set(
  (
    'a an the this that these those of to for in on at by with from as and or but is are be ' +
    'it its you your we our can will may any all each every here there into onto when if ' +
    'de het een dit dat deze die van voor in op aan met bij uit als en of maar is zijn ' +
    'je jouw jij u uw we wij ons onze kan kunt wordt worden elk elke alle hier daar'
  ).split(' '),
);

/** Two words match when they are the same or differ by an ending (device, devices; accu, accu's). */
const same = (/** @type {string} */ a, /** @type {string} */ b) => {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.startsWith(short) && long.length - short.length <= 2;
};

const content = (/** @type {string} */ text) =>
  tokens(text.replace(/\{[^}]*\}/g, ' ')).filter((w) => !FUNCTION_WORDS.has(w) && /\p{L}/u.test(w));

/**
 * The group and role of a key: the label or the description of its parent, by name, suffix or an
 * Android name; and every key is the label of itself, for a sibling with a description suffix.
 * @param {string} key @returns {{ group: string, role: 'label' | 'description' }[]}
 */
export function roles(key) {
  const dot = key.lastIndexOf('.');
  const parent = dot >= 0 ? key.slice(0, dot) : '';
  const last = dot >= 0 ? key.slice(dot + 1) : key;
  const lower = last.toLowerCase();
  /** @type {{ group: string, role: 'label' | 'description' }[]} */
  const out = [{ group: key, role: 'label' }];
  if (LABEL.includes(lower)) out.push({ group: parent, role: 'label' });
  if (DESCRIPTION.includes(lower)) out.push({ group: parent, role: 'description' });
  const join = (/** @type {string} */ stem) => (parent ? `${parent}.${stem}` : stem);
  // camelCase: termsHint, crossfadeDescription
  const camel = last.match(/^(.+?)([A-Z][a-z]+)$/);
  if (camel && DESCRIPTION.includes(camel[2].toLowerCase()))
    out.push({ group: join(camel[1]), role: 'description' });
  // Android and snake_case: crossfade_title, crossfade_summary
  const snake = last.match(/^(.+)_([a-z]+)$/);
  if (snake && LABEL.includes(snake[2])) out.push({ group: join(snake[1]), role: 'label' });
  if (snake && DESCRIPTION.includes(snake[2]))
    out.push({ group: join(snake[1]), role: 'description' });
  return out;
}

/**
 * Whether a description only repeats its label.
 * @param {string} label @param {string} description
 */
export function repeats(label, description) {
  const l = content(label);
  const d = content(description);
  if (l.length === 0 || d.length === 0) return false;
  if (!l.every((w) => d.some((x) => same(w, x)))) return false;
  const novel = d.filter((x) => !l.some((w) => same(w, x)));
  return novel.length <= NOVEL && novel.length < l.length;
}

/**
 * Each description in a strings file that repeats its label.
 * @param {{ key: string | null, text: string, line: number }[]} units
 * @returns {{ rule: string, message: string, line: number, key: string, text: string }[]}
 */
export function echoIssues(units) {
  /** @type {Map<string, { label?: typeof units[number], descriptions: typeof units }>} */
  const groups = new Map();
  for (const unit of units) {
    if (!unit.key) continue;
    for (const { group, role } of roles(unit.key)) {
      const g = groups.get(group) ?? { descriptions: [] };
      if (role === 'label') {
        // A named label (title) wins over the key itself standing as one.
        if (!g.label || group !== unit.key) g.label = unit;
      } else g.descriptions.push(unit);
      groups.set(group, g);
    }
  }
  const issues = [];
  const done = new Set();
  for (const { label, descriptions } of groups.values()) {
    if (!label) continue;
    for (const d of descriptions) {
      if (d === label || done.has(d) || !repeats(label.text, d.text)) continue;
      done.add(d);
      issues.push({
        rule: 'label-echo',
        message: `the description repeats its label ("${label.text}"): say what the label does not, or leave it out`,
        line: d.line,
        key: /** @type {string} */ (d.key),
        text: d.text,
      });
    }
  }
  return issues;
}
