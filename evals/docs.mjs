// Document A/B: same task, same facts, same length request, same reader.
//   A = plain request   B = request + `brief` up front (tested and rejected)   C = A edited against the checker (what the skill does)
// Usage: node evals/docs.mjs write | score | judge [C|B]      Output: evals/out/docs_*.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { callJson, pool, GEN } from './lib.mjs';
import { edit, inspect, request, writeBrief, writePlain } from './docgen.mjs';
const url = f => new URL(f, import.meta.url);
mkdirSync(url('out/'), { recursive: true });
const tasks = JSON.parse(readFileSync(url('docs.json'), 'utf8')), OUT = url('out/docs_texts.json');
const SIDE = process.argv[3] || 'C', JUDGE = process.env.VI_JUDGE || 'anthropic/claude-opus-5-5', cmd = process.argv[2];

if (cmd === 'write') {
  const done = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  await pool(tasks.filter(t => !done[t.id]?.C), async t => {
    const [A, B] = await Promise.all([writePlain(t), writeBrief(t)]);
    if (!A || !B) return console.error('EMPTY', t.id);
    done[t.id] = { A, B, C: (await edit(t, A)).text };
    writeFileSync(OUT, JSON.stringify(done, null, 1));
  });
  console.log(`${Object.keys(done).length}/${tasks.length} tasks written by ${GEN}`);
}
if (cmd === 'score') {
  const texts = JSON.parse(readFileSync(OUT, 'utf8')), n = Object.keys(texts).length;
  for (const c of ['A', 'B', 'C']) {
    const by = {}; let clean = 0, inRange = 0;
    for (const t of tasks) {
      const text = texts[t.id]?.[c]; if (!text) continue;
      const f = inspect(t, text).findings.filter(x => x.severity !== 'info');
      if (!f.length) clean++;
      if (!f.some(x => ['DOC_LONG', 'DOC_SHORT'].includes(x.code))) inRange++;
      for (const x of f) by[x.code] = (by[x.code] || 0) + 1;
    }
    console.log(c, `length ok ${inRange}/${n}`, `no findings ${clean}/${n}`, `total ${Object.values(by).reduce((a, b) => a + b, 0)}`, JSON.stringify(by));
  }
}
if (cmd === 'judge') {
  // Blind and order-balanced: each pair is judged twice with the sides swapped; a split verdict counts as a tie.
  const texts = JSON.parse(readFileSync(OUT, 'utf8')), Q = ['natural', 'reader', 'facts', 'overall'];
  const rows = await pool(tasks.filter(t => texts[t.id]), async t => {
    const v = await Promise.all([['A', SIDE], [SIDE, 'A']].map(async ([x, y]) => {
      const r = await callJson(`Bạn là biên tập viên tiếng Việt. So sánh hai bài viết cho cùng một yêu cầu.\n\nYêu cầu:\n${request(t)}\n\n=== BÀI 1 ===\n${texts[t.id][x]}\n\n=== BÀI 2 ===\n${texts[t.id][y]}\n\nChấm từng tiêu chí, trả về 1, 2 hoặc 0 (ngang nhau):\n- natural: đọc tự nhiên như người Việt viết\n- reader: hợp người đọc và loại văn bản\n- facts: đủ và đúng dữ kiện, không tự thêm\n- overall: bài bạn sẽ chọn để đăng\nChỉ trả về JSON {"natural":n,"reader":n,"facts":n,"overall":n}.`, JUDGE);
      return r && Object.fromEntries(Q.map(q => [q, r[q] === 1 ? x : r[q] === 2 ? y : '=']));
    }));
    return { id: t.id, format: t.format, v };
  });
  writeFileSync(url(`out/docs_judge_${SIDE}.json`), JSON.stringify(rows, null, 1));
  console.log(`judge ${JUDGE}, plain vs ${SIDE}`);
  for (const q of Q) {
    const c = { A: 0, [SIDE]: 0, '=': 0 };
    for (const { v: [a, b] } of rows) if (a && b) c[a[q] === b[q] ? a[q] : '=']++;
    console.log(q.padEnd(8), `plain ${c.A}`, `skill ${c[SIDE]}`, `tie ${c['=']}`);
  }
}
