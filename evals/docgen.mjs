// Document writer for the A/B eval (docs.mjs).
import { call } from './lib.mjs';
import { brief, resolveVoice, voiceRows } from '../skills/vietnamese/scripts/voice.mjs';
import { checkDocs } from '../skills/vietnamese/scripts/vi.mjs';

const name = (k, id) => voiceRows(k).find(r => r.id === id)?.name_vi ?? id;
// The plain request already states format, length, reader and facts, so A/B measures the brief and the checker, not missing information.
export function request(t) {
  const [lo, hi] = resolveVoice(t).words;
  return [`Viết bằng tiếng Việt: ${name('format', t.format)}.`, `Độ dài: ${lo}–${hi} chữ (đếm theo tiếng, cách nhau bằng dấu cách).`,
    `Ngành: ${name('industry', t.industry)}.`, t.product && `Loại sản phẩm: ${name('product', t.product)}.`, `Người đọc: ${name('audience', t.audience)}.`,
    `Mục đích: ${t.goal}`, `Dữ kiện (chỉ dùng những dữ kiện này, không thêm số liệu khác):\n${t.facts.map(f => `- ${f}`).join('\n')}`].filter(Boolean).join('\n');
}
const ONLY = 'Chỉ trả về nội dung hoàn chỉnh (Markdown nếu cần tiêu đề), không giải thích, không đặt trong khối code.';
const clean = s => s.replace(/^```(?:markdown|md)?\n([\s\S]*?)\n```$/, '$1').trim();
const ctxOf = ({ format, size, product, industry, audience }) => ({ format, size, product, industry, audience });

export const writePlain = async (t, model) => clean(await call(`${request(t)}\n\n${ONLY}`, model));
export const writeBrief = async (t, model) => clean(await call(`${request(t)}\n\nBrief:\n${brief(ctxOf(t)).text}\n\n${ONLY}`, model));

export const inspect = (t, text) => checkDocs({ docs: [{ id: t.id, text: text || '-', ctx: ctxOf(t) }], limit: 200 });
const real = r => r.findings.filter(f => f.severity !== 'info');
// The skill's workflow: the draft is written freely, then edited against the checker's findings with the brief as reference.
// A rewrite is kept only if it does not add findings, so editing can never make a draft worse by the checker's own measure.
export async function edit(t, draft, model, rounds = 2) {
  let best = { text: draft, res: inspect(t, draft) };
  for (let i = 0; i < rounds && real(best.res).length; i++) {
    const out = clean(await call(`${request(t)}\n\nBrief để đối chiếu khi biên tập:\n${brief(ctxOf(t)).text}\n\nDưới đây là bản nháp, hiện có ${best.res.stats[t.id].words} chữ. Biên tập lại để hết các vấn đề sau, giữ giọng văn, hơi văn và mọi dữ kiện của bản nháp; chỗ nào không có vấn đề thì để nguyên:\n${real(best.res).map(f => `- ${f.message}`).join('\n')}\n\nBản nháp:\n${best.text}\n\n${ONLY}`, model));
    if (!out) break;
    const res = inspect(t, out);
    if (real(res).length <= real(best.res).length) best = { text: out, res };
  }
  return best;
}
