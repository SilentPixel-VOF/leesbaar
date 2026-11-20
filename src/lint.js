// The bridge to the optional Dutch helper (python/leesbaar_lint.py): a LiNT score per sentence and
// per document, from alletaal-lint's features with the formula unreversed (see the helper's
// header). It runs as one separate process per check, speaking JSON, so the core stays one
// runtime for everyone who does not ask for it.
//
// Which Python: $LEESBAAR_PYTHON, else a .venv in leesbaar's own folder (how it is developed),
// else "python3" ("python" on Windows) from the PATH.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const HELPER = fileURLToPath(new URL('../python/leesbaar_lint.py', import.meta.url));

/** The Python to run the helper with. */
export function python(env = process.env) {
  if (env.LEESBAAR_PYTHON) return env.LEESBAAR_PYTHON;
  const win = process.platform === 'win32';
  const venv = `${ROOT}.venv/${win ? 'Scripts/python.exe' : 'bin/python'}`;
  if (existsSync(venv)) return venv;
  return win ? 'python' : 'python3';
}

/**
 * @typedef {{ score: number, level: number, splits?: [string, string, number][] }} Score
 * @typedef {{ engine: string, documents: { id: string, score: number | null, level: number | null,
 *   sentences: Score[] }[], rare?: Record<string, Record<string, number>> }} LintReply
 */

/**
 * Scores documents' sentences with the helper, and with `words` asks which of each language's
 * words are rare (the reply's `rare`: word to Zipf frequency). Rejects with what went wrong and
 * how to install it.
 * @param {{ id: string, sentences: string[] }[]} documents
 * @param {{ command?: string, helper?: string }} how which Python and script; the tests run a
 *   stand-in under Node, so CI needs no Python
 * @param {Record<string, string[]>} [words] candidate words per language
 * @returns {Promise<LintReply>}
 */
export function lintScores(documents, how = {}, words) {
  const command = how.command ?? python();
  const helper = how.helper ?? HELPER;
  return new Promise((resolve, reject) => {
    const child = spawn(command, [helper], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (d) => (out += d));
    child.stderr.setEncoding('utf8').on('data', (d) => (err += d));
    const fail = (/** @type {string} */ why) =>
      reject(
        new Error(
          `the Dutch LiNT helper did not run (${why}). Install it as python/requirements.txt ` +
            'says, or point LEESBAAR_PYTHON at a Python that has it.',
        ),
      );
    child.on('error', (e) => fail(`${command}: ${e.message}`));
    child.on('close', (code) => {
      if (code !== 0) return fail(err.trim().split('\n').at(-1) || `exit ${code}`);
      try {
        resolve(JSON.parse(out));
      } catch {
        fail('its reply was not JSON');
      }
    });
    child.stdin.on('error', () => {}); // a helper that died early is reported by 'close'
    child.stdin.end(JSON.stringify(words ? { documents, words } : { documents }));
  });
}
