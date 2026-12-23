// Documents and voice: content formats (glossary/formats.tsv) × size × product, industry and audience (glossary/voices/*.tsv).
// brief() resolves them into one short writing brief; checkDoc() measures a finished text against it. No dependencies, no network.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { norm, wordRe } from './glossary.mjs';

const DIR = fileURLToPath(new URL('../glossary/', import.meta.url));
export const SIZES = ['xs', 's', 'm', 'l', 'xl'];
const FILES = { format: 'formats.tsv', product: 'voices/products.tsv', industry: 'voices/industries.tsv', audience: 'voices/audiences.tsv' };
const LISTS = ['aliases', 'sections', 'avoid', 'prefer', 'do', 'dont', 'must'];
const NUMS = ['title_max', 'sent_max', 'para_max', 'formality', 'energy'];
const slug = s => String(s).toLowerCase().trim().replace(/[\s-]+/g, '_');

const cache = {};
function table(kind) {
  if (cache[kind]) return cache[kind];
  const byKey = new Map(), rows = [];
  const lines = readFileSync(DIR + FILES[kind], 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
  const head = lines.shift().split('\t');
  for (const l of lines) {
    const cells = l.split('\t'), r = Object.fromEntries(head.map((h, i) => [h, (cells[i] ?? '').trim()]));
    for (const k of LISTS) if (k in r) r[k] = r[k].split(';').map(x => x.trim()).filter(Boolean);
    for (const k of NUMS) if (k in r) r[k] = Number(r[k]) || null;
    if (kind === 'format') for (const s of SIZES) r[s] = r[s] ? r[s].split('-').map(Number) : null;
    rows.push(r); byKey.set(r.id, r);
  }
  for (const r of rows) for (const a of r.aliases) if (!byKey.has(slug(a))) byKey.set(slug(a), r);
  return cache[kind] = { rows, byKey };
}
export const voiceRows = kind => table(kind).rows;
export const voiceIds = kind => table(kind).rows.map(r => r.id);
function pick(kind, id) {
  if (!id) return null;
  const r = table(kind).byKey.get(slug(id));
  if (!r) throw new Error(`unknown ${kind} "${id}"; known: ${voiceIds(kind).join(', ')}`);
  return r;
}

let clicheRows;
export function cliches() {
  return clicheRows ??= readFileSync(`${DIR}cliches.tsv`, 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#')).slice(1).map(l => { const [phrase, kind, instead] = l.split('\t'); return { phrase, kind, instead, re: wordRe(norm(phrase)) }; });
}

const EASY = new Set(['older_adults', 'low_digital_literacy', 'vietnamese_learners', 'gen_alpha_teens']); // long sentences are a real barrier
const PERSONAL = new Set(['cover_letter', 'cv']); // one person writes, not a company
const uniq = a => [...new Set(a)];
const minOf = a => { const v = a.filter(Boolean); return v.length ? Math.min(...v) : null; };

// Merge rules. Address and jargon follow the reader (audience > product > industry); self follows the speaker (product > industry > audience).
// Formality: audience first, but never below what the industry needs by more than one step. Limits and emoji: the strictest wins.
// Sentence length: voice rows hold limits for UI strings. In a document the format decides, and only readers who struggle with long text lower it;
// people write 18-19 chữ per sentence in published Vietnamese docs (evals/README.md), so UI limits there produce clipped prose.
// Locked formats (contracts, official documents) keep their own register; voice only narrows them.
export function resolveVoice(ctx = {}) {
  const f = pick('format', ctx.format), p = pick('product', ctx.product), i = pick('industry', ctx.industry), a = pick('audience', ctx.audience);
  const order = [a, p, i].filter(Boolean), locked = f?.register === 'locked_formal';
  const first = (k, by = order) => by.map(r => r[k]).find(Boolean) || null;
  const formality = locked ? 5 : Math.max(first('formality') ?? { formal: 4, neutral: 3, casual: 2 }[f?.register] ?? 3, (i?.formality ?? 1) - 1);
  const size = ctx.size ? slug(ctx.size) : f?.default || null;
  if (size && !SIZES.includes(size)) throw new Error(`unknown size "${ctx.size}"; known: ${SIZES.join(', ')}`);
  let words = Array.isArray(ctx.words) ? ctx.words.map(Number) : ctx.words ? [Math.round(ctx.words * 0.9), Math.round(ctx.words * 1.1)] : null;
  if (words && (words.length !== 2 || words.some(n => !(n > 0)) || words[0] > words[1])) throw new Error('words must be a positive number or [min, max]');
  if (!words && f && size) {
    words = f[size];
    if (!words) throw new Error(`format "${f.id}" has no size "${size}"; available: ${SIZES.filter(s => f[s]).join(', ')}. Pass words to force a length`);
  }
  return {
    format: f, product: p, industry: i, audience: a, locked, size, words, formality,
    energy: locked ? 1 : first('energy'),
    address: ctx.address || (locked ? null : first('address')), self: ctx.self || (locked ? null : PERSONAL.has(f?.id) ? 'tôi' : first('self', [p, i, a].filter(Boolean))),
    emoji: (!locked && order.length && ['none', 'rare', 'ok'].find(e => order.some(r => r.emoji === e))) || 'none', jargon: first('jargon'),
    sentMax: ctx.sentMax || (f ? (!locked && EASY.has(a?.id) ? Math.max(14, Math.min(f.sent_max, a.sent_max)) : f.sent_max) : minOf(order.map(r => r.sent_max))), paraMax: f?.para_max ?? null, titleMax: f?.title_max ?? null,
    hardChars: ctx.max || Number(f?.hard_chars) || null,
    do: locked ? [] : uniq(order.flatMap(r => r.do)), dont: uniq(order.flatMap(r => r.dont)),
    prefer: locked ? [] : uniq(order.flatMap(r => r.prefer)), must: uniq(order.flatMap(r => r.must)),
    avoid: uniq([f, ...order].filter(Boolean).flatMap(r => r.avoid)),
  };
}

const JARGON = { explain: 'plain words; explain a term only if this reader would not know it' };
// A sentence may run past the target now and then; past this it is hard to read.
const longest = max => Math.round(max * 1.6);
// First items of each voice row in turn, reader before product before industry.
function spread(v, key, n) {
  const lists = [key === 'avoid' ? v.format : null, v.audience, v.product, v.industry].map(r => r?.[key] ?? []), out = [];
  for (let i = 0; out.length < n && lists.some(l => i < l.length); i++) for (const l of lists) if (l[i] && !out.includes(l[i]) && out.length < n) out.push(l[i]);
  return out;
}

// Compact prompt text. Everything a writer needs for one piece, nothing else.
export function brief(ctx = {}) {
  if (!['format', 'product', 'industry', 'audience'].some(k => ctx[k])) throw new Error('give at least one of format, product, industry, audience');
  const v = resolveVoice(ctx), f = v.format, L = [];
  const who = [['product', v.product], ['industry', v.industry], ['audience', v.audience]].filter(x => x[1]).map(([k, r]) => `${k} ${r.name_vi}`).join(' · ');
  if (f) L.push(`Format: ${f.name_vi} (${f.id}). ${f.pattern}`);
  if (v.words) L.push(`Length: ${v.words[0]}–${v.words[1]} chữ${v.size && !ctx.words ? ` (size ${v.size})` : ''}${v.titleMax ? `, title ≤${v.titleMax} chars` : ''}`);
  if (v.hardChars) L.push(`Hard limit: ${v.hardChars} characters`);
  const rhythm = [v.sentMax && `most sentences ≤${v.sentMax} chữ, none over ${longest(v.sentMax)}`, v.paraMax && `≤${v.paraMax} sentences per paragraph`].filter(Boolean);
  if (rhythm.length) L.push(`Rhythm: ${rhythm.join(', ')}; let short and long sentences alternate naturally`);
  if (f?.sections.length) L.push(`${v.locked ? 'Parts, in order' : 'Usual order of content (these are not headings; skip any part you have no facts for)'}, ? = optional: ${f.sections.join(' → ')}`);
  if (who) L.push(`Voice for: ${who}`);
  L.push(v.locked ? 'Register: fixed by the document type (formal, impersonal). Product and audience voice must not change it.'
    : `Register: formality ${v.formality}/5${v.energy ? `, energy ${v.energy}/5` : ''}${v.address ? `; address the reader as "${v.address}"${v.address.includes('/') ? ` ("${v.address.replace('/', ' ')}" in warm copy)` : ''}` : ''}${v.self ? `; the writer is "${v.self}"` : ''}; emoji ${v.emoji}${v.jargon ? `; jargon: ${JARGON[v.jargon] ?? v.jargon}` : ''}`);
  // The long checklists are opt-in: tested blind, they made writers pad the text with warnings and claims nobody asked for.
  for (const [k, label, n] of [...(ctx.full ? [['do', 'Do', 6], ['dont', "Don't", 6], ['must', 'Check afterwards and tell the user if unclear (do not add these yourself)', 8], ['prefer', 'Vocabulary, only where natural', 8]] : []), ['avoid', 'Never write', 8]]) if (v[k].length) L.push(`${label}: ${spread(v, k, n).join('; ')}`);
  for (const r of [v.audience, v.product, v.industry]) if (r?.ok && !v.locked) { L.push(`Example (${r.id}): "${r.ok}"${r.bad ? ` not "${r.bad}"` : ''}`); break; }
  if (f?.ok) L.push(`Opening example (${f.id}): "${f.ok}"`);
  if (f && !v.locked) L.push('Write it the way a good Vietnamese writer in this field would, with the parts readers expect of the genre (greeting and signature in letters and emails, a hook in social posts, lists for steps and documents).');
  L.push(`Facts: use the ones given, exactly as given; add none (no warnings, causes, totals or judgements of your own)${v.locked ? '; number, date and signature lines stay blank as in "Số: …/TB"' : ''}. The document holds only text for its reader: no placeholders, no notes. A project style guide beats this brief.`);
  return { text: L.join('\n'), voice: { size: v.size, words: v.words, formality: v.formality, energy: v.energy, address: v.address, self: v.self, emoji: v.emoji, jargon: v.jargon, sentMax: v.sentMax, paraMax: v.paraMax, titleMax: v.titleMax, hardChars: v.hardChars, sections: f?.sections ?? [] } };
}

// ---- measuring a finished text ----
const plain = s => s.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/```[\s\S]*?```/g, '\n').replace(/<!--[\s\S]*?-->/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`([^`\n]*)`/g, '$1').replace(/<[^>\n]+>/g, '');
const HEADING = /^#{1,6}\s+(.+)$/;
export const countWords = s => (s.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}.,:/%₫$@_+’'-]*/gu) || []).length;
// A period inside a number, abbreviation or domain does not end a sentence: require whitespace plus an upper-case letter, digit or quote.
const ABBR = /(?:^|[\s(])(?:TP|TS|ThS|PGS|GS|BS|KS|CN|Q|P|Tr|tr|vs|v\.v|VD|St|Mr|Ms|Mrs|Dr|No)\.$/u;
export function sentences(text) {
  const out = []; let cur = '';
  for (const part of text.split(/(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[\p{Lu}\p{N}])/u)) {
    cur = cur ? `${cur} ${part}` : part;
    if (!ABBR.test(cur)) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out.map(s => s.trim()).filter(s => countWords(s));
}
export function measure(text) {
  const body = plain(text.normalize('NFC')), heads = [], paras = [], sents = [];
  for (const block of body.split(/\n\s*\n/)) {
    const run = [];
    const flush = () => { const t = run.splice(0).join(' ').trim(); if (countWords(t)) { const s = sentences(t); paras.push({ text: t, sentences: s.length }); sents.push(...s); } };
    for (const raw of block.split('\n')) {
      const line = raw.trim(), h = HEADING.exec(line);
      if (h) { flush(); heads.push(h[1].replace(/[*_]/g, '').trim()); }
      else if (/^(?:[-*+•]|\d+[.)])\s+/.test(line)) { flush(); sents.push(...sentences(line.replace(/^(?:[-*+•]|\d+[.)])\s+/, ''))); }
      else if (/^\|.*\|$/.test(line)) flush();
      else if (line) run.push(line);
    }
    flush();
  }
  const lens = sents.map(countWords), total = lens.reduce((a, b) => a + b, 0);
  return { words: countWords(body), chars: [...body.trim()].length, headings: heads, paragraphs: paras.length, sentences: sents.length, avgSentence: lens.length ? +(total / lens.length).toFixed(1) : 0, longestSentence: Math.max(0, ...lens), _sents: sents, _paras: paras, _body: body };
}

const cut = s => (s.length > 70 ? `${s.slice(0, 67)}…` : s);
const EMOJI = /\p{Extended_Pictographic}/gu;
// Reader terms. "anh/chị", "ông/bà" and "cô/chú" are written with a slash when they address an unknown reader, so kin terms in stories do not trip this.
const ADDRESS = [['quý khách', /quý khách(?: hàng)?/giu], ['quý vị', /quý vị/giu], ['anh/chị', /anh\s*\/\s*chị/giu], ['ông/bà', /ông\s*\/\s*bà/giu], ['cô/chú', /cô\s*\/\s*chú/giu], ['bạn', /(?<![\p{L}])bạn(?!\s+(?:bè|đời|học|đọc|trai|gái|thân|hàng))(?![\p{L}])/giu]];
const NOTE = /^[^\p{L}\n]*(?:ghi chú|lưu ý)[^\n]*(?:không thuộc|ngoài (?:văn bản|bài|nội dung)|dữ kiện)[^\n]*/imu;
const PLACEHOLDER = /lorem ipsum|\bTODO\b|\bTBD\b|\bXXX+\b/iu;

export function checkDoc(text, ctx = {}) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('doc text must be a non-empty string');
  const v = resolveVoice(ctx), m = measure(text), out = [], t = norm(m._body);
  const add = (code, severity, message) => out.push({ code, severity, message });
  if (v.words) {
    const [lo, hi] = v.words, forced = !!ctx.words;
    if (m.words > hi) add('DOC_LONG', forced || m.words > hi * 1.25 ? 'error' : 'warning', `${m.words} chữ > ${hi}; cut ${m.words - hi}: repeated ideas first, then adjectives, then secondary examples`);
    if (m.words < lo) add('DOC_SHORT', forced || m.words < lo * 0.75 ? 'error' : 'warning', `${m.words} chữ < ${lo}; add ${lo - m.words}: a concrete example, condition or step, not filler`);
  }
  if (v.hardChars && m.chars > v.hardChars) add('DOC_CHARS', 'error', `${m.chars} characters > hard limit ${v.hardChars}`);
  if (v.titleMax && m.headings[0] && [...m.headings[0]].length > v.titleMax) add('TITLE_LONG', 'warning', `title ${[...m.headings[0]].length} chars > ${v.titleMax}`);
  if (v.sentMax) {
    const over = n => m._sents.filter(s => countWords(s) > n).sort((a, b) => countWords(b) - countWords(a)), top = over(longest(v.sentMax)), many = over(v.sentMax);
    if (top.length) add('SENTENCE_LONG', 'warning', `${top.length} sentence(s) > ${longest(v.sentMax)} chữ; split e.g. "${cut(top[0])}" (${countWords(top[0])})`);
    else if (many.length > 2 && many.length > m.sentences * 0.4) add('SENTENCE_LONG', 'warning', `${many.length}/${m.sentences} sentences > ${v.sentMax} chữ; shorten a few, e.g. "${cut(many[0])}"`);
  }
  // Splitting everything to satisfy a length rule is as bad as long sentences.
  const prose = m._paras.flatMap(p => p.sentences > 1 ? sentences(p.text).map(countWords) : []), clipped = prose.filter(n => n < 8).length;
  if (prose.length >= 6 && clipped > prose.length * 0.6) add('CHOPPY', 'warning', `${clipped}/${prose.length} sentences in paragraphs are under 8 chữ; join related ideas with nên, vì, để, khi, còn`);
  if (v.paraMax) { const n = m._paras.filter(p => p.sentences > v.paraMax); if (n.length) add('PARAGRAPH_LONG', 'warning', `${n.length} paragraph(s) > ${v.paraMax} sentences; starts "${cut(n[0].text)}"`); }
  // Headings are only comparable when the text has them; short formats carry their parts without headings.
  if (v.format && m.headings.length >= 2) {
    const heads = m.headings.map(norm), missing = v.format.sections.filter(s => !s.endsWith('?') && !heads.some(h => h.includes(norm(s)) || norm(s).includes(h)));
    if (missing.length) add('SECTION_MISSING', 'info', `no heading for: ${missing.join(', ')}; fine if the content is there under another name`);
  }
  // "cô chú" without the slash may also mean relatives, so it only counts when the brief asked for it.
  const used = ADDRESS.map(([k, re]) => [k, (m._body.match(re) || []).length + (k === v.address && k.includes('/') ? (t.match(wordRe(norm(k.replace('/', ' ')), 'gu')) || []).length : 0)]).filter(x => x[1]);
  if (used.length > 1) add('ADDRESS_MIX', 'warning', `reader addressed as ${used.map(([k, n]) => `"${k}" ×${n}`).join(', ')}; keep one`);
  if (v.address && used.length && !v.locked) {
    const want = v.address === 'quý khách hàng' ? 'quý khách' : v.address, other = used.filter(([k]) => k !== want);
    if (v.address === 'none' ? used.length : other.length && !used.some(([k]) => k === want)) add('ADDRESS_VOICE', 'warning', `brief says "${v.address}", text uses ${used.map(([k]) => `"${k}"`).join(', ')}`);
  }
  if (v.locked && used.some(([k]) => k === 'bạn')) add('REGISTER', 'warning', `"bạn" in a ${v.format.name_vi}; use the party's role or "ông/bà"`);
  const emo = (m._body.match(EMOJI) || []).length;
  if (emo && v.emoji === 'none' && (v.format || v.audience || v.product || v.industry)) add('EMOJI', 'warning', `${emo} emoji; this voice uses none`);
  else if (v.emoji === 'rare' && emo > Math.max(1, Math.floor(m.words / 150))) add('EMOJI', 'warning', `${emo} emoji; this voice uses them rarely`);
  for (const a of v.avoid) if (wordRe(norm(a)).test(t)) add('VOICE_AVOID', 'warning', `"${a}" does not fit this format or voice`);
  const seen = new Set(v.avoid.map(norm));
  for (const c of cliches()) if (!seen.has(norm(c.phrase)) && c.re.test(t)) add('CLICHE', 'warning', `"${c.phrase}" (${c.kind}): ${c.instead}`);
  if (PLACEHOLDER.test(m._body)) add('UNFINISHED', 'error', 'placeholder text left in');
  const note = NOTE.exec(m._body);
  if (note) add('UNFINISHED', 'error', `note to the editor inside the document: "${cut(note[0].trim())}"; say it outside the text`);
  const gaps = (m._body.match(/\[cần bổ sung[^\]]*\]/giu) || []).length;
  if (gaps) add('NEEDS_INPUT', 'warning', `${gaps} placeholder(s) [cần bổ sung] inside the text; drop the point or ask the user`);
  // Same opening three sentences in a row reads as machine-made in any register except numbered legal clauses.
  if (!v.locked) {
    const open = m._sents.map(s => norm(s).split(/\s+/).slice(0, 2).join(' '));
    for (let i = 2; i < open.length; i++) if (open[i] === open[i - 1] && open[i] === open[i - 2]) { add('MONOTONE', 'info', `3 sentences in a row start with "${open[i]}"`); break; }
  }
  const { _sents, _paras, _body, headings, ...stats } = m;
  return { findings: out, stats: { ...stats, headings: headings.length } };
}
