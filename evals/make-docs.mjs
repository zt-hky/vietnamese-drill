// One-off: asks a model that sees only ids and names (never the briefs, limits or clichés) to write the held-out document tasks.
// Usage: node evals/make-docs.mjs > /tmp/vd/docs-new.json
import { readFileSync } from 'node:fs';
import { callJson } from './lib.mjs';
import { resolveVoice, voiceRows, SIZES } from '../skills/vietnamese/scripts/voice.mjs';
const list = k => voiceRows(k).map(r => `${r.id}: ${r.name_vi}`).join('\n');
const sizes = voiceRows('format').map(f => [f, SIZES.filter(s => f[s] && f[s][1] <= 1000)]).filter(([, s]) => s.length);
const devGoals = JSON.parse(readFileSync(new URL('./docs-dev.json', import.meta.url))).map(t => '- ' + t.goal).join('\n');
const out = [];
for (let part = 0; part < 4; part++) {
  const formats = sizes.filter((_, i) => i % 4 === part);
  const r = await callJson(`Write 9 realistic Vietnamese writing assignments as a JSON array. Each: {"format","size","industry","product","audience","goal","facts"}.
"goal" and "facts" are in Vietnamese. "facts" has 5-9 concrete, self-consistent, fictional facts (names, dates in 2027, prices in đồng, steps, limits, contacts) that are enough to write the piece without inventing anything. Use fictional companies only.
Every assignment uses a different format, a different industry and a different audience; the audience must be plausible for the format. Do not describe tone or style. No maintenance notices, and no e-wallet or bank products. Each assignment covers a different business task (booking, recruiting, handover, warranty, enrolment, inspection, complaint, safety, and so on). Do not repeat or paraphrase these assignments:\n${devGoals}\n Avoid these already used industries if you can: ${[...new Set(out.map(t => t.industry))].join(', ') || 'none'}.
Allowed formats with allowed sizes:\n${formats.map(([f, s]) => `${f.id} (${f.name_vi}): ${s.join('|')}`).join('\n')}\n\nIndustries:\n${list('industry')}\n\nProducts:\n${list('product')}\n\nAudiences:\n${list('audience')}\n\nOutput ONLY the JSON array.`, process.env.VI_JUDGE || 'anthropic/claude-opus-5-5', '[');
  for (const t of r) { try { resolveVoice(t); out.push({ id: `h${String(out.length + 1).padStart(2, '0')}`, ...t }); } catch (e) { console.error('skip', e.message); } }
}
console.log(JSON.stringify(out, null, 1));
