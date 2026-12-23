// Shared model call and worker pool for the document evals.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
export const GEN = process.env.VI_MODEL || 'anthropic/claude-sonnet-5-5';
const TMP = `${os.tmpdir()}/vi-drill-eval`;
mkdirSync(TMP, { recursive: true });
let n = 0;
export function call(prompt, model = GEN) {
  const file = `${TMP}/p_${process.pid}_${n++}.txt`; writeFileSync(file, prompt);
  return new Promise(res => {
    const p = spawn(process.env.OMP_BIN || 'omp', ['--cwd', TMP, '--no-session', '--no-title', '--no-rules', '--no-skills', '--no-context-files', '--no-extensions', '--no-tools', '--model', model, '--thinking', 'low', '--max-time', '280', '-p', `@${file}`, 'Do the task in the attached file.'], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = ''; p.stdout.on('data', d => out += d); p.on('close', () => res(out.trim()));
  });
}
// Returns parsed JSON, or null after three unparsable answers.
export async function callJson(prompt, model, open = '{') {
  const re = open === '[' ? /\[[\s\S]*\]/ : /\{[\s\S]*\}/;
  for (let i = 0; i < 3; i++) try { return JSON.parse((await call(prompt, model)).match(re)[0]); } catch {}
  return null;
}
export async function pool(items, fn, size = Number(process.env.VI_POOL || 6)) {
  const queue = items.map((x, i) => [x, i]), out = new Array(items.length);
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) { const [x, i] = queue.shift(); out[i] = await fn(x, i); } }));
  return out;
}
