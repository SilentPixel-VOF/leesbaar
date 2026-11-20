// A stand-in for python/leesbaar_lint.py: the same JSON in and out, a fixed score per sentence
// (more words, lower score), so the bridge is tested without Python. Rare words: those in RARE.
const RARE = { nl: { onversleuteld: 1.4 }, en: { keystore: 1.3 } };
let input = '';
process.stdin.setEncoding('utf8').on('data', (d) => (input += d));
process.stdin.on('end', () => {
  if (process.argv.includes('--fail')) process.exit(3);
  const { documents, words } = JSON.parse(input);
  const score = (/** @type {string} */ s) => 100 - 5 * s.split(' ').length;
  const reply = documents.map((/** @type {any} */ d) => ({
    id: d.id,
    score: d.sentences.length ? score(d.sentences.join(' ')) : null,
    level: 1,
    sentences: d.sentences.map((/** @type {string} */ s) => ({ score: score(s), level: 1 })),
  }));
  /** @type {Record<string, Record<string, number>>} */
  const rare = {};
  for (const [lang, list] of Object.entries(words ?? {}))
    rare[lang] = Object.fromEntries(
      /** @type {string[]} */ (list)
        .filter((w) => w in /** @type {any} */ (RARE[lang] ?? {}))
        .map((w) => [w, /** @type {any} */ (RARE)[lang][w]]),
    );
  process.stdout.write(
    JSON.stringify({ engine: 'fake', documents: reply, ...(words ? { rare, asked: words } : {}) }),
  );
});
