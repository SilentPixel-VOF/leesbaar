// A stand-in for python/leesbaar_lint.py: the same JSON in and out, a fixed score per sentence
// (more words, lower score), so the bridge is tested without Python.
let input = '';
process.stdin.setEncoding('utf8').on('data', (d) => (input += d));
process.stdin.on('end', () => {
  if (process.argv.includes('--fail')) process.exit(3);
  const { documents } = JSON.parse(input);
  const score = (/** @type {string} */ s) => 100 - 5 * s.split(' ').length;
  const reply = documents.map((/** @type {any} */ d) => ({
    id: d.id,
    score: d.sentences.length ? score(d.sentences.join(' ')) : null,
    level: 1,
    sentences: d.sentences.map((/** @type {string} */ s) => ({ score: score(s), level: 1 })),
  }));
  process.stdout.write(JSON.stringify({ engine: 'fake', documents: reply }));
});
