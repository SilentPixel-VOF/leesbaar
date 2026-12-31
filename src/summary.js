// The run's summary for GitHub's run page ($GITHUB_STEP_SUMMARY), written under --github next to
// the annotations. GitHub shows only the first 10 warnings and 10 errors of a step as annotations;
// this table counts every finding, per rule and per file, so a reviewer sees the whole run at a
// glance. Markdown, as GitHub renders it.

/** Files listed at most: a summary is a glance, and GitHub caps it at 1 MiB. */
export const MAX_FILES = 100;

/** A table cell: a pipe or a line break would end the cell. */
const cell = (/** @type {unknown} */ v) => String(v).replace(/\|/g, '\\|').replace(/\s+/g, ' ');

/**
 * @param {any[]} results check()'s results, after the baseline
 * @param {{ maxWords: number, failing?: boolean,
 *   baseline?: { file?: string, known?: number, fixed?: number } }} run
 *   failing: whether findings fail the run (--strict or "fail": true). The line it gives tells
 *   two runs in one job apart, such as a warning run and a --strict one.
 * @returns {string}
 */
export function summary(results, { maxWords, failing = false, baseline }) {
  const isHint = (/** @type {any} */ f) => f.hint === true;
  /** @type {Map<string, { findings: number, hints: number }>} */
  const rules = new Map();
  const count = (/** @type {string} */ rule, /** @type {boolean} */ hint) => {
    const r = rules.get(rule) ?? { findings: 0, hints: 0 };
    if (hint) r.hints++;
    else r.findings++;
    rules.set(rule, r);
  };
  for (const r of results) {
    for (let k = 0; k < r.long.length; k++) count(`long sentence (over ${maxWords} words)`, false);
    for (const f of r.issues) count(f.rule, isHint(f));
  }
  const withFindings = results.filter((r) => r.long.length + r.issues.length > 0);
  const findings = [...rules.values()].reduce((n, r) => n + r.findings, 0);
  const hints = [...rules.values()].reduce((n, r) => n + r.hints, 0);

  const out = ['## leesbaar', ''];
  out.push(
    `${results.length} document(s) checked, ${withFindings.length} with something to look at: ` +
      `${findings} finding(s) and ${hints} hint(s)${baseline ? ' not in the baseline' : ''}.`,
  );
  if (baseline?.known)
    out.push(`${baseline.known} finding(s) known from the baseline not counted.`);
  // Hints never fail a run, so only findings decide.
  if (!failing) out.push('', 'Does not fail the run: warnings only (no `--strict`).');
  else if (findings > 0)
    out.push('', `**Fails the run**: ${findings} finding(s) under \`--strict\`.`);
  else out.push('', 'Passes under `--strict`: no findings.');
  if (rules.size > 0) {
    out.push('', '| Rule | Findings | Hints |', '| --- | ---: | ---: |');
    for (const [rule, r] of [...rules].sort(
      (a, b) => b[1].findings + b[1].hints - (a[1].findings + a[1].hints),
    ))
      out.push(`| ${cell(rule)} | ${r.findings} | ${r.hints} |`);
  }
  if (withFindings.length > 0) {
    out.push(
      '',
      '| File | Language | Reading ease | Long sentences | Other findings | Hints |',
      '| --- | --- | ---: | ---: | ---: | ---: |',
    );
    for (const r of withFindings.slice(0, MAX_FILES)) {
      const h = r.issues.filter(isHint).length;
      const ease = r.formula ? `${r.formula} ${r.score ?? 'n/a'}` : 'n/a';
      out.push(
        `| ${cell(r.file)} | ${r.lang} | ${ease} | ${r.long.length} | ` +
          `${r.issues.length - h} | ${h} |`,
      );
    }
    if (withFindings.length > MAX_FILES)
      out.push('', `${withFindings.length - MAX_FILES} more file(s) in the log.`);
  }
  return out.join('\n') + '\n';
}
