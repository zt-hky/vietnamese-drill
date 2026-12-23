// How often do stock-phrase rules fire on text written by people? Usage: node evals/cliche-fp.mjs [more.jsonl …]
import { readFileSync, readdirSync } from 'node:fs';
import { cliches, countWords } from '../skills/vietnamese/scripts/voice.mjs';
const dir = new URL('../data/docs/', import.meta.url).pathname, files = process.argv.slice(2);
const hits = {}, sample = {}; let words = 0, docs = 0, flagged = 0;
for (const f of files.length ? files : readdirSync(dir).map(x => dir + x)) for (const l of readFileSync(f, 'utf8').split('\n')) {
  if (!l) continue;
  const text = JSON.parse(l).vi.normalize('NFC'), low = ` ${text.toLowerCase()} `; words += countWords(text); docs++; let any = false;
  for (const c of cliches()) {
    const i = low.search(new RegExp(`(?<![\\p{L}])${c.phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u'));
    if (i >= 0) { hits[c.phrase] = (hits[c.phrase] || 0) + 1; any = true; (sample[c.phrase] ||= []).push(text.slice(Math.max(0, i - 40), i + 60).replace(/\s+/g, ' ')); }
  }
  if (any) flagged++;
}
console.log(`${docs} documents, ${words} chữ, ${flagged} with at least one stock phrase (${(100 * flagged / docs).toFixed(1)}%)`);
for (const [p, n] of Object.entries(hits).sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(4), p, '|', sample[p][0]);
