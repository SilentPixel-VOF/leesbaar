import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { toSarif } from '../src/sarif.js';

const BIN = fileURLToPath(new URL('../bin/leesbaar.js', import.meta.url));

test('toSarif emits valid SARIF 2.1.0 with rules, levels and locations', () => {
  const sample = [
    {
      file: join(process.cwd(), 'messages', 'nl.json'),
      lang: 'nl',
      long: [
        {
          line: 12,
          key: 'home.intro',
          words: 24,
          sentence:
            'Dit is een veel te lange zin die meer dan achttien woorden bevat om de regel te testen.',
        },
      ],
      issues: [
        {
          rule: 'hard-word',
          line: 18,
          key: 'home.cta',
          message: 'use a plainer word',
          text: 'implementeren',
        },
        {
          rule: 'pronoun-ze',
          line: 25,
          key: 'home.note',
          hint: true,
          message: 'avoid "ze" for a thing',
          text: 'Ze werkt goed.',
        },
      ],
    },
  ];

  const log = toSarif(sample, { maxWords: 18, failing: true });
  assert.equal(log.version, '2.1.0');
  assert.equal(log.runs.length, 1);
  const run = log.runs[0];
  assert.equal(run.tool.driver.name, 'leesbaar');
  assert.deepEqual(
    run.tool.driver.rules.map((r) => r.id),
    ['long-sentence', 'hard-word', 'pronoun-ze'],
  );
  assert.equal(
    run.tool.driver.rules[1].shortDescription.text,
    'Word or phrase with a plainer alternative',
  );
  assert.equal(run.results.length, 3);
  assert.equal(run.results[0].level, 'error');
  assert.equal(
    run.results[0].locations[0].physicalLocation.artifactLocation.uri,
    'messages/nl.json',
  );
  assert.equal(run.results[0].locations[0].physicalLocation.region.startLine, 12);
  assert.equal(run.results[1].level, 'error');
  assert.equal(run.results[2].level, 'note');

  const warnLog = toSarif(sample, { maxWords: 18, failing: false });
  assert.equal(warnLog.runs[0].results[0].level, 'warning');
  assert.equal(warnLog.runs[0].results[2].level, 'note');
});

test('CLI --sarif writes SARIF 2.1.0 JSON to stdout and rejects conflicting flags', () => {
  const dir = mkdtempSync(join(tmpdir(), 'leesbaar-sarif-'));
  try {
    const file = join(dir, 'en.json');
    writeFileSync(
      file,
      JSON.stringify({
        long: 'This sentence deliberately contains far more than eighteen words so that the tool flags it in the output report test.',
      }),
    );
    const out = execFileSync(process.execPath, [BIN, file, '--sarif'], { encoding: 'utf8' });
    const parsed = JSON.parse(out);
    assert.equal(parsed.version, '2.1.0');
    assert.equal(parsed.runs[0].results.length, 1);
    assert.equal(parsed.runs[0].results[0].ruleId, 'long-sentence');

    assert.throws(() =>
      execFileSync(process.execPath, [BIN, file, '--sarif', '--json'], { stdio: 'pipe' }),
    );
    assert.throws(() =>
      execFileSync(process.execPath, [BIN, file, '--sarif', '--github'], { stdio: 'pipe' }),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
