#!/usr/bin/env node
// Turns pairs/, docs/ and the industry glossary into chat-format training files. Nothing is trained here.
//   node data/sft.mjs [--out data/local/sft] [--licence permissive|open|all] [--per-batch 8]
//   permissive (default): no CC-BY-SA, so the result can ship under your own terms with attribution
//   open: adds CC-BY-SA rows (a trained model's status under share-alike is your call)
//   all: adds data/local (GPL, no licence, corpora with their own terms): for private experiments on your machine only
// Writes train.jsonl, dev.jsonl, test.jsonl: {"messages":[{role,content}…],"meta":{task,licences,src}}
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
const OUT = opt('out', join(ROOT, 'local', 'sft')), LIC = opt('licence', 'permissive'), BATCH = Number(opt('per-batch', 8));
if (!['permissive', 'open', 'all'].includes(LIC) || !(BATCH > 0)) { console.error('usage: node data/sft.mjs [--out dir] [--licence permissive|open|all] [--per-batch n]'); process.exit(2); }
const SYSTEM = 'Bạn viết tiếng Việt cho sản phẩm phần mềm: tự nhiên, đúng thuật ngữ ngành, giữ nguyên placeholder, thẻ và mã.';
const DOMAIN = { fintech: 'tài chính', ecommerce: 'thương mại điện tử', healthcare: 'y tế', education: 'giáo dục', logistics: 'giao vận', hr: 'nhân sự', accounting: 'kế toán', insurance: 'bảo hiểm', legal: 'pháp lý', realestate: 'bất động sản', travel: 'du lịch', food: 'ăn uống', telecom: 'viễn thông', saas: 'phần mềm dịch vụ', dev: 'công cụ lập trình', gaming: 'game', transport: 'gọi xe và di chuyển', erp: 'ERP', media: 'mạng xã hội và truyền thông', gov: 'dịch vụ công', security: 'bảo mật' };

mkdirSync(OUT, { recursive: true });
const files = Object.fromEntries(['train', 'dev', 'test'].map(s => [s, createWriteStream(join(OUT, `${s}.jsonl`))])), count = {};
async function emit(split, task, user, answer, rows) {
  (count[split] ??= {})[task] = (count[split][task] || 0) + 1;
  const meta = { task, licences: [...new Set(rows.map(r => r.licence))], src: [...new Set(rows.map(r => r.src))] };
  if (!files[split].write(`${JSON.stringify({ messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }, { role: 'assistant', content: answer }], meta })}\n`)) await new Promise(r => files[split].once('drain', r));
}
// UI strings are grouped by source and split, the way an agent receives one screen or one locale file.
const pending = new Map();
async function flush(k) {
  const rows = pending.get(k); pending.delete(k);
  const [r] = rows, where = DOMAIN[r.domain] ? ` cho sản phẩm ngành ${DOMAIN[r.domain]}` : '';
  await emit(r.split, 'ui', `Dịch các chuỗi giao diện sau sang tiếng Việt${where}. Trả về JSON cùng khóa.\n${JSON.stringify(Object.fromEntries(rows.map((x, i) => [i + 1, x.en])))}`, JSON.stringify(Object.fromEntries(rows.map((x, i) => [i + 1, x.vi]))), rows);
}
async function pair(r) {
  if (r.kind !== 'ui') return emit(r.split, 'translate', `Dịch sang tiếng Việt:\n${r.en}`, r.vi, [r]);
  const k = `${r.src}|${r.domain}|${r.split}`;
  if (!pending.has(k)) pending.set(k, []);
  if (pending.get(k).push(r) >= BATCH) await flush(k);
}
// A document teaches length and structure: the request carries title and word count, the text is the answer. Very long ones are left out.
async function doc(r) {
  if (r.words >= 40 && r.words <= 1500 && r.title && !r.title.includes('/')) await emit(r.split, 'write', `Viết bài "${r.title}", khoảng ${Math.round(r.words / 10) * 10} chữ.`, r.vi, [r]);
}
// The repository's own glossary (MIT) covers the industries that open corpora do not. One term, one industry, one answer.
const GL = join(ROOT, '..', 'skills', 'vietnamese', 'glossary', 'domains');
for (const f of readdirSync(GL).filter(x => x.endsWith('.tsv')).sort()) {
  const domain = f.slice(0, -4), rows = readFileSync(join(GL, f), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split('\t'));
  for (const [en, vi] of rows) {
    const term = en.split(';')[0].trim(), h = parseInt(createHash('sha1').update(term.toLowerCase()).digest('hex').slice(0, 8), 16) % 100;
    await emit(h < 90 ? 'train' : h < 95 ? 'dev' : 'test', 'term', `Trong sản phẩm ngành ${DOMAIN[domain]}, "${term}" tiếng Việt gọi là gì?`, vi, [{ licence: 'MIT', src: 'vietnamese-drill' }]);
  }
}
const dirs = [['pairs', pair], ['docs', doc], ...(LIC === 'all' ? [['local', r => (r.en ? pair(r) : doc(r))]] : [])];
for (const [d, fn] of dirs) {
  const dir = join(ROOT, d); if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter(x => x.endsWith('.jsonl')).sort()) for await (const l of createInterface({ input: createReadStream(join(dir, f)) })) {
    if (!l) continue;
    const r = JSON.parse(l);
    if (LIC === 'permissive' && /-SA-/.test(r.licence)) continue;
    await fn(r);
  }
}
for (const k of [...pending.keys()]) await flush(k);
await Promise.all(Object.values(files).map(f => new Promise(r => f.end(r))));
console.log(JSON.stringify({ out: OUT, licence: LIC, examples: count }));
