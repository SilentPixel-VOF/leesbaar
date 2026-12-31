import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_FILES, summary } from '../src/summary.js';

const result = (/** @type {string} */ file, /** @type {any[]} */ issues = [], long = 0) => ({
  file,
  lang: 'nl',
  formula: 'Flesch-Douma',
  score: 70,
  long: Array.from({ length: long }, () => ({})),
  issues,
});

test('the summary counts per rule, busiest first, and per file, hints apart', () => {
  const md = summary(
    [
      result('a|b.html', [{ rule: 'hard-word' }, { rule: 'abbreviation', hint: true }], 2),
      result('c.html', [{ rule: 'abbreviation', hint: true }]),
      result('clean.html'),
    ],
    { maxWords: 18, baseline: { known: 4 } },
  );
  assert.match(
    md,
    /3 document\(s\) checked, 2 with something to look at: 3 finding\(s\) and 2 hint\(s\) not in the baseline\./,
  );
  assert.match(md, /4 finding\(s\) known from the baseline not counted\./);
  const rows = md
    .split('\n')
    .filter(
      (l) =>
        l.startsWith('| ') &&
        !l.startsWith('| Rule') &&
        !l.startsWith('| File') &&
        !l.startsWith('| ---'),
    );
  assert.deepEqual(rows, [
    '| long sentence (over 18 words) | 2 | 0 |',
    '| abbreviation | 0 | 2 |',
    '| hard-word | 1 | 0 |',
    // A pipe in a name is escaped, or GitHub would read it as a new cell.
    '| a\\|b.html | nl | Flesch-Douma 70 | 2 | 1 | 1 |',
    '| c.html | nl | Flesch-Douma 70 | 0 | 0 | 1 |',
  ]);
});

test('the summary says whether the run fails, so two runs in one job differ', () => {
  const found = [result('a.html', [], 1), result('b.html', [{ rule: 'x', hint: true }])];
  const hintsOnly = [result('b.html', [{ rule: 'x', hint: true }])];
  assert.match(
    summary(found, { maxWords: 18 }),
    /Does not fail the run: warnings only \(no `--strict`\)\./,
  );
  assert.match(
    summary(found, { maxWords: 18, failing: true }),
    /\*\*Fails the run\*\*: 1 finding\(s\) under `--strict`\./,
  );
  // A hint never fails a run.
  assert.match(
    summary(hintsOnly, { maxWords: 18, failing: true }),
    /Passes under `--strict`: no findings\./,
  );
});

test('a clean run says so with no tables, and a long run lists the first files', () => {
  assert.equal(summary([result('a.html')], { maxWords: 18 }).includes('|'), false);
  const many = Array.from({ length: MAX_FILES + 3 }, (_, k) => result(`p${k}.html`, [], 1));
  assert.match(summary(many, { maxWords: 18 }), /3 more file\(s\) in the log\./);
});

test('an unsupported language renders n/a in the summary table instead of null', () => {
  const md = summary(
    [{ file: 'fr.html', lang: 'fr', formula: null, score: null, long: [{}], issues: [] }],
    { maxWords: 18 },
  );
  assert.match(md, /\| fr\.html \| fr \| n\/a \| 1 \| 0 \| 0 \|/);
  assert.doesNotMatch(md, /null/);
});
