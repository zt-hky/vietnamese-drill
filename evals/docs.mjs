// Document A/B: same model, same task, same facts, same length request. A = the model alone, M = the model with this repo's MCP server.
// Usage: node evals/docs.mjs write|score|judge|why [haiku|sonnet|opus|all]
//   VI_TASKS=docs-dev.json for the tuning set; VI_JUDGE=<model>; VI_POOL=<n>. Output: evals/out/docs_*.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { call, callJson, pool } from './lib.mjs';
import { inspect, request, write } from './docgen.mjs';
const url = f => new URL(f, import.meta.url), Q = ['natural', 'reader', 'facts', 'overall'];
const MODELS = { haiku: 'anthropic/claude-haiku-5-5', sonnet: 'anthropic/claude-sonnet-5-5', opus: 'anthropic/claude-opus-5-5' };
mkdirSync(url('out/'), { recursive: true });
const SET = process.env.VI_TASKS || 'docs.json', TAG = SET.replace('.json', '') + (process.env.VI_TAG || ''), JUDGE = process.env.VI_JUDGE || 'anthropic/claude-opus-5-5';
const tasks = JSON.parse(readFileSync(url(SET), 'utf8')), [cmd, who = 'all'] = process.argv.slice(2);
const load = f => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}, save = (f, x) => writeFileSync(f, JSON.stringify(x, null, 1));

for (const m of who === 'all' ? Object.keys(MODELS) : [who]) {
  const OUT = url(`out/${TAG}_texts_${m}.json`), VERDICT = url(`out/${TAG}_judge_${m}_${JUDGE.split('/').pop()}.json`), texts = load(OUT), done = tasks.filter(t => texts[t.id]?.A && texts[t.id]?.M);
  if (cmd === 'write') {
    await pool(tasks, async t => {
      const x = texts[t.id] ??= {};
      await Promise.all([['A', false], ['M', true]].map(async ([k, mcp]) => { if (!x[k]) { const r = await write(t, MODELS[m], mcp); x[k] = r.text; if (mcp) x.tools = r.tools; } }));
      save(OUT, texts);
    });
    console.log(m, `${tasks.filter(t => texts[t.id]?.A && texts[t.id]?.M).length}/${tasks.length} written`);
  }
  if (cmd === 'score') for (const c of ['A', 'M']) {
    const by = {}; let ok = 0, inRange = 0, facts = 0;
    for (const t of done) {
      const f = inspect(t, texts[t.id][c]).findings.filter(x => x.severity !== 'info');
      if (!f.length) ok++;
      if (!f.some(x => x.code.startsWith('FACT_'))) facts++;
      if (!f.some(x => ['DOC_LONG', 'DOC_SHORT'].includes(x.code))) inRange++;
      for (const x of f) by[x.code] = (by[x.code] || 0) + 1;
    }
    console.log(m.padEnd(6), c, `length ok ${inRange}/${done.length}`, `facts ok ${facts}/${done.length}`, `no findings ${ok}/${done.length}`, `total ${Object.values(by).reduce((a, b) => a + b, 0)}`, JSON.stringify(by), c === 'M' ? `tool calls per text ${(done.reduce((a, t) => a + texts[t.id].tools.length, 0) / done.length).toFixed(1)}, unchecked ${done.filter(t => !texts[t.id].tools.some(x => x.includes('vi_check'))).length}` : '');
  }
  if (cmd === 'judge') {
    // Blind and order-balanced: each pair is judged twice with the sides swapped; a split verdict counts as a tie.
    const rows = await pool(done, async t => {
      const v = await Promise.all([['A', 'M'], ['M', 'A']].map(async ([x, y]) => {
        const r = await callJson(`Bạn là biên tập viên tiếng Việt. So sánh hai bài viết cho cùng một yêu cầu.\n\nYêu cầu:\n${request(t)}\n\n=== BÀI 1 ===\n${texts[t.id][x]}\n\n=== BÀI 2 ===\n${texts[t.id][y]}\n\nChấm từng tiêu chí, trả về 1, 2 hoặc 0 (ngang nhau):\n- natural: đọc tự nhiên như người Việt viết\n- reader: hợp người đọc và loại văn bản\n- facts: đủ và đúng dữ kiện, không tự thêm\n- overall: bài bạn sẽ chọn để đăng\nChỉ trả về JSON {"natural":n,"reader":n,"facts":n,"overall":n}.`, JUDGE);
        return r && Object.fromEntries(Q.map(q => [q, r[q] === 1 ? x : r[q] === 2 ? y : '=']));
      }));
      return { id: t.id, format: t.format, v };
    });
    save(VERDICT, rows);
    console.log(`${m} judged by ${JUDGE}:`, Q.map(q => {
      const c = { A: 0, M: 0, '=': 0 };
      for (const { v: [a, b] } of rows) if (a && b) c[a[q] === b[q] ? a[q] : '=']++;
      return `${q} plain ${c.A} : mcp ${c.M} (tie ${c['=']})`;
    }).join('  '));
  }
  if (cmd === 'why') {
    const lost = load(VERDICT).filter(x => x.v.every(z => z?.natural === 'A')).map(x => tasks.find(t => t.id === x.id));
    const o = await pool(lost, async t => `## ${m} ${t.id} ${t.format} [${texts[t.id].tools.join(' ')}]\n` + await call(`BÀI 1 đọc tự nhiên hơn BÀI 2. Chỉ ra tối đa 4 chỗ CỤ THỂ trong BÀI 2 nghe kém tự nhiên hơn chỗ tương ứng ở BÀI 1. Mỗi chỗ một dòng: "trích BÀI 2" thay cho "trích BÀI 1": vì sao, rất ngắn.\n\n=== BÀI 1 ===\n${texts[t.id].A}\n\n=== BÀI 2 ===\n${texts[t.id].M}`, JUDGE));
    console.log(o.join('\n\n'));
  }
}
