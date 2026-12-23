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
  const formality = locked ? 5 : Math.max(first('formality') ?? { formal: 4, neutral: 3, casual: 2 }[f?.register] ?? 3, (i?.formality ?? 1) - 1, f?.register === 'formal' ? 4 : 1);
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

// A sentence may run past the target now and then; past this it is hard to read. In published Vietnamese technical docs 2% of sentences pass 45 chữ,
// so that is the floor for ordinary readers. Readers who struggle with long text (EASY) keep the lower limit.
const longest = v => EASY.has(v.audience?.id) && !v.locked ? Math.round(v.sentMax * 1.6) : Math.max(45, Math.round(v.sentMax * 1.6));
// First items of each voice row in turn, reader before product before industry.
function spread(v, key, n) {
  const lists = [key === 'avoid' ? v.format : null, v.audience, v.product, v.industry].map(r => r?.[key] ?? []), out = [];
  for (let i = 0; out.length < n && lists.some(l => i < l.length); i++) for (const l of lists) if (l[i] && !out.includes(l[i]) && out.length < n) out.push(l[i]);
  return out;
}
const cut = (s, n = 70) => (s.length > n ? `${s.slice(0, n - 3)}…` : s);
const TONE = { 1: 'rất thân mật', 2: 'thân mật', 3: 'lịch sự mà gần gũi', 4: 'trang trọng', 5: 'trang trọng, đúng thể thức' };
const spoken = a => a.replace(/(?<=\p{L})\/(?=\p{L})/gu, ' ');

// Documents that describe or record something and never talk to the reader: no address term, no "chúng tôi" from the voice tables.
const THIRD_PERSON = new Set(['press_release', 'case_study', 'api_reference', 'readme', 'rfc_spec', 'incident_postmortem', 'business_plan', 'meeting_minutes', 'research_report', 'executive_summary', 'performance_review', 'cv']);

// Agents read the brief before they write, whatever they are told, and a list of limits in front of a draft gives clipped, form-like text
// (evals/README.md). So the brief is in Vietnamese, says how the piece should sound, and leaves every measurable rule to checkDoc().
// The usual parts of a format are not listed for free prose: given a list, writers fill it in like a form. One line on the shape is enough.
const DOCS = 'Chia mục, dùng danh sách, bảng hoặc lệnh ở chỗ người đọc cần tra nhanh; phần giải thích viết thành câu trọn vẹn.';
const SHAPE = {
  email: 'Có dòng tiêu đề nói rõ chuyện gì, lời chào, lời kết và tên người gửi. Vào việc ngay sau lời chào, viết thành đoạn ngắn như thư gửi một người. Người ký tự xưng "tôi" hoặc "chúng tôi", không gọi mình là "ông", "bà".',
  web: 'Mở bằng điều người đọc đang cần, nói sản phẩm giúp họ thế nào, kết bằng một việc làm được ngay. Tiêu đề và đoạn ngắn để dễ lướt.',
  marketing: 'Mở bằng điều người đọc đang cần, ưu đãi và điều kiện nói rõ, kết bằng một việc làm được ngay và chỗ để làm.',
  social: 'Dòng đầu đủ hay để dừng lại đọc, ngắt dòng cho dễ lướt, kết bằng lời mời; hashtag nếu nền tảng quen dùng.',
  media: 'Viết để nghe hoặc đăng được ngay: kịch bản thì chia cảnh và lời nói đọc lên trôi miệng, tin thì đoạn đầu trả lời ai, việc gì, khi nào, ở đâu.',
  product_docs: DOCS, business: DOCS, report: DOCS, people: DOCS, legal: DOCS,
};
// Where the group's line is too general, the format says what its readers look for first.
const GENRE = {
  landing_hero: 'Tiêu đề là một câu có động từ, một câu phụ, rồi nút hành động đứng riêng một dòng.',
  landing_page: 'Tiêu đề chính, câu phụ, vài mục ngắn có tiêu đề riêng nói lợi ích trước rồi mới tới thông số; giá và ưu đãi nổi bật, nút hành động đứng riêng một dòng.',
  landing_faq: 'Mỗi mục là một câu hỏi đủ ý, đúng như người đọc sẽ hỏi, trả lời thẳng ngay câu đầu. Cách liên hệ là một câu hỏi riêng, không ghép vào câu khác.',
  about_page: 'Câu đầu nói mình là ai, làm gì, cho ai. Kể một chi tiết có thật (nơi chốn, năm, con người, cách làm) thay cho lời tự khen, rồi kết bằng một lời mời giản dị.',
  restaurant_menu: 'Chia theo nhóm món như khách vẫn gọi. Mỗi món: tên món, một câu ngắn nói nguyên liệu chính, cách nấu, ăn kèm gì, rồi giá; các món viết cùng một kiểu. Món cay, món chay thì ghi rõ.',
  product_description: 'Mỗi tính năng đi kèm điều nó giúp người dùng; thông số để thành danh sách.',
  email_sales_outreach: 'Có dòng tiêu đề, lời chào đúng người hoặc bộ phận nhận. Người ký tự giới thiệu mình là ai và viết vì sao, xưng "tôi" hoặc "chúng tôi", không gọi mình là "ông", "bà"; kết bằng một lời mời nhẹ nhàng, dễ nhận lời.',
  email_internal: 'Có dòng tiêu đề, lời chào, việc cần làm và hạn nói ngay ở đầu, các bước để thành danh sách, kết bằng người liên hệ. Gửi cả công ty thì lịch sự, không thêm "nhé", "nha".',
  api_reference: 'Tách riêng endpoint, xác thực, tham số, phản hồi, mã lỗi và giới hạn; dùng bảng và khối mã, mỗi ý một dòng để tra nhanh.',
  rfc_spec: 'Tách mục, mỗi yêu cầu một dòng, nói rõ hệ thống làm gì khi đúng và khi lỗi; bảng và khối mã ở chỗ cần tra.',
  tutorial: 'Các bước đánh số, mỗi thao tác một dòng, bắt đầu bằng động từ, đủ để làm theo mà không phải đoán; cuối bài nhắc lại ngắn gọn.',
  howto_article: 'Các bước đánh số, mỗi thao tác một dòng, đủ để làm theo mà không phải đoán.',
  runbook: 'Nói thẳng với người đang xử lý: các bước đánh số, mỗi bước một hành động bắt đầu bằng động từ; nếu không được thì làm gì, gọi ai.',
  sop: 'Nói thẳng với người làm: các bước đánh số, mỗi bước một hành động bắt đầu bằng động từ.',
  release_notes: 'Nhóm theo mới, sửa lỗi, cần chú ý khi nâng cấp; mỗi thay đổi một dòng nói người dùng được gì hoặc phải làm gì.',
  store_release_notes: 'Một câu mở gần gũi, rồi mỗi thay đổi một dòng nói người dùng được gì, không chép lại dữ kiện.',
  press_release: 'Mở bằng "THÔNG CÁO BÁO CHÍ", tiêu đề như một tin, đoạn đầu trả lời ai, việc gì, khi nào, ở đâu; cuối bài giới thiệu ngắn về đơn vị và người liên hệ báo chí. Chỉ trích lời khi được cho sẵn lời đó.',
  quotation: 'Đầu bài ghi bên gửi, bên nhận, ngày và hạn hiệu lực; hạng mục trong bảng có đơn giá và thành tiền; rồi điều kiện, người liên hệ và chữ ký.',
  job_description: 'Tách công việc, yêu cầu, quyền lợi và cách ứng tuyển, mỗi mục là danh sách ngắn.',
  tiktok_script: 'Chia cảnh; lời nói đọc lên trôi miệng, số đọc được thành lời ("300 triệu", không phải "300.000.000 đồng"), câu đầu giữ người xem.',
  voiceover_script: 'Lời đọc lên trôi miệng, câu ngắn vừa hơi, số viết sao cho đọc được thành lời.',
};
const CONVERSATIONAL = new Set(['email', 'web', 'marketing', 'social', 'media']);
const PROSE = new Set(['cover_letter', 'case_study', 'customer_notice']);
// Kept to what blind comparisons showed writers lose with a brief in hand. A longer list of style rules made texts softer but vaguer.
const flow = formal => [
  formal ? '- Câu trọn vẹn và lịch sự: "Mọi thắc mắc, xin liên hệ số 1900 1234." chứ không phải "Hỗ trợ: 1900 1234."; "Quý khách có thể đóng phí qua ứng dụng." chứ không phải "Đóng phí qua ứng dụng."'
    : '- Câu trọn vẹn, như đang nói với họ: "Cần hỗ trợ, bạn gọi 1900 1234 nhé." chứ không phải "Hỗ trợ: 1900 1234."; "Bạn có thể đổi hàng trong 7 ngày." chứ không phải "Đổi hàng: 7 ngày."',
  '- Tên pháp nhân đầy đủ, mã số, giờ làm việc để ở chữ ký hoặc cuối bài, đừng chen giữa câu.',
];
export function brief(ctx = {}) {
  if (!['format', 'product', 'industry', 'audience'].some(k => ctx[k])) throw new Error('give at least one of format, product, industry, audience');
  const v = resolveVoice(ctx), f = v.format, L = [], portal = f?.id === 'gov_thong_bao' && v.product?.id === 'gov_portal';
  const reader = v.audience?.name_vi, about = [v.product?.name_vi, v.industry && `ngành ${v.industry.name_vi}`].filter(Boolean).join(', ');
  if (f) {
    L.push(`Viết ${f.name_vi}${reader ? ` cho ${reader}` : ''}${about ? ` (${about})` : ''}, như một người trong nghề viết cho chính người đọc này, không phải điền biểu mẫu.`);
    if (v.words) L.push(`Độ dài ${v.words[0]}–${v.words[1]} chữ, nhắm khoảng ${Math.round(v.words[0] + (v.words[1] - v.words[0]) * 0.5)}.${v.titleMax ? ` Tiêu đề tối đa ${v.titleMax} ký tự.` : ''}${v.hardChars ? ` Cả bài không quá ${v.hardChars} ký tự.` : ''}`);
    // A notice posted on a portal is read by citizens on a phone; the paper letterhead belongs to the signed copy.
    if (portal) L.push('Đây là bản đăng trên cổng hoặc ứng dụng cho người dân đọc, không phải bản giấy có chữ ký: tên cơ quan, tiêu đề, rồi việc cần biết; hồ sơ và các bước để thành danh sách. Không có quốc hiệu, số hiệu, nơi nhận hay ô ký tên. Lịch sự: "trân trọng thông báo", "người dân vui lòng…", không xưng "bạn".');
    else if (v.locked) L.push(`Đúng thể thức: ${f.pattern} Các phần theo thứ tự (tên phần mô tả nội dung, không in ra; ? = tùy): ${f.sections.join(' → ')}. Giọng trang trọng, không xưng "bạn"; số, ngày và chữ ký chưa có thì để trống như "Số: …/TB".`);
    else L.push(PROSE.has(f.id) ? 'Viết thành bài văn xuôi liền mạch, có mở, có kết, không chia vụn thành mục.' : GENRE[f.id] ?? (f.id.endsWith('_faq') ? GENRE.landing_faq : SHAPE[f.group]));
  } else L.push(`Giọng văn${reader ? ` cho ${reader}` : ''}${about ? ` (${about})` : ''}: mỗi câu trên giao diện tối đa ${v.sentMax} chữ, emoji ${v.emoji === 'none' ? 'không dùng' : v.emoji === 'rare' ? 'rất ít' : 'được dùng'}. Tránh: ${spread(v, 'avoid', 8).join('; ')}.`);
  if (THIRD_PERSON.has(f?.id)) L.push('Viết ở ngôi thứ ba, gọi tên đơn vị; không gọi người đọc, không xưng "chúng tôi" trừ trong lời trích dẫn.');
  else if (!v.locked) L.push(`Giọng ${TONE[v.formality]}.${v.address && v.address !== 'none' ? ` Thường gọi người đọc là "${spoken(v.address)}", thống nhất cả bài; người nhận có tên hoặc là một đơn vị thì gọi đúng như thế ("ông Nguyễn Văn Bình", "Quý công ty").` : ''}${v.self ? ` Xưng ${v.self === 'brand' ? 'bằng tên thương hiệu' : `"${v.self}"`} khi cần.` : ''}${v.audience?.ok ? ` Nghe như: "${spoken(v.audience.ok)}"` : ''}`);
  if (f) {
    if (CONVERSATIONAL.has(f.group) && !THIRD_PERSON.has(f.id) && f.id !== 'restaurant_menu') L.push(...flow(v.formality >= 4));
    L.push('Dùng dữ kiện được giao và nói đúng ý, không thêm điều mình đoán. Thiếu chỗ thì bỏ hẳn một ý phụ; đừng cắt cụt câu, đừng bỏ từ nối và lời mời lịch sự cho vừa.');
    const c = Object.fromEntries(['format', 'size', 'words', 'product', 'industry', 'audience', 'address'].filter(k => ctx[k]).map(k => [k, ctx[k]]));
    L.push(`Viết xong, trước khi giao, bắt buộc kiểm tra bằng vi_check: {"docs":[{"id":"1","text":"<bài viết>","facts":["<từng dữ kiện được giao>"],"ctx":${JSON.stringify(c)}}]}. Chỉ sửa chỗ bị báo, các câu khác giữ nguyên từng chữ, sửa xong kiểm tra lại một lần. Tin nhắn giao bài bắt đầu bằng chữ đầu tiên của bài, không có lời dẫn, ghi chú hay lời tự nhắc mình đang sửa gì.`);
  }
  return { text: L.join('\n'), voice: { size: v.size, words: v.words, formality: v.formality, energy: v.energy, address: v.address, self: v.self, emoji: v.emoji, jargon: v.jargon, sentMax: v.sentMax, paraMax: v.paraMax, titleMax: v.titleMax, hardChars: v.hardChars, sections: f?.sections ?? [] } };
}

// ---- facts ----
// What a machine can compare without understanding the text: numbers (dates, prices, phones), addresses on the web, and proper names.
const LINK = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/)?(?:[\w-]+\.)+(?:vn|com|net|org|io|dev|app|edu|gov)(?:\/[\w./-]*)?/giu;
// "1.500.000" is one number; "15/09/2027" and "8:00" are several, so 8h00, 08:00 and 8 giờ 00 compare equal.
const numbers = s => (s.replace(LINK, ' ').match(/\d+(?:[.,]\d{3})+(?!\d)|\d+(?:,\d+)?/g) || []).map(n => n.replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(/^0+(?=\d)/, ''));
const names = s => s.match(/(?<![\p{L}])\p{Lu}[\p{L}\d]*(?:\s+\p{Lu}[\p{L}\d]*)+|(?<![\p{L}])\p{Lu}?\p{Ll}+\p{Lu}[\p{L}\d]*/gu) || [];
export function checkFacts(text, facts, src = '') {
  const t = norm(text), have = new Set(numbers(text)), given = new Set(numbers(`${facts.join(' ')} ${src}`)), out = [], missing = [];
  for (const f of facts) {
    const lost = [...(f.match(LINK) || []).filter(l => !t.includes(norm(l))), ...numbers(f).filter(n => !have.has(n)),
      // A long name counts as present when its last two words are ("Công ty TNHH Phần mềm Mây Trắng" → "Mây Trắng").
      ...names(f).filter(n => !t.includes(norm(n.split(/\s+/).slice(-2).join(' '))))];
    if (lost.length) missing.push(`"${cut(f, 60)}" (${[...new Set(lost)].slice(0, 3).join(', ')})`);
  }
  if (missing.length) out.push({ code: 'FACT_MISSING', severity: 'warning', message: `not found in the text: ${missing.slice(0, 8).join('; ')}. Work them in where they fit (a company's full legal name goes in the signature or last line, not mid-sentence). In a short text leave a minor one out rather than clip other sentences to make room` });
  const extra = [...have].filter(n => !given.has(n) && Number(n.replace(',', '.')) > 12);
  if (extra.length) out.push({ code: 'FACT_NEW', severity: 'warning', message: `numbers that are not in the facts: ${extra.slice(0, 8).join(', ')}; remove them unless they come from the user` });
  return out;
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
  const body = plain(text.normalize('NFC')), heads = [], paras = [], items = [], sents = [];
  for (const block of body.split(/\n\s*\n/)) {
    const run = [];
    const flush = () => { const t = run.splice(0).join(' ').trim(); if (countWords(t)) { const s = sentences(t); paras.push({ text: t, sentences: s.length }); sents.push(...s); } };
    for (const raw of block.split('\n')) {
      const line = raw.trim(), h = HEADING.exec(line);
      if (h) { flush(); heads.push(h[1].replace(/[*_]/g, '').trim()); }
      else if (/^(?:[-*+•]|\d+[.)])\s+/.test(line)) { flush(); const it = line.replace(/^(?:[-*+•]|\d+[.)])\s+/, ''); items.push(it); sents.push(...sentences(it)); }
      else if (/^\|.*\|$/.test(line)) flush();
      else if (line) run.push(line);
    }
    flush();
  }
  const lens = sents.map(countWords), total = lens.reduce((a, b) => a + b, 0);
  return { words: countWords(body), chars: [...body.trim()].length, headings: heads, paragraphs: paras.length, sentences: sents.length, avgSentence: lens.length ? +(total / lens.length).toFixed(1) : 0, longestSentence: Math.max(0, ...lens), _sents: sents, _paras: paras, _body: body, _blocks: [...paras.map(p => p.text), ...items].sort((a, b) => countWords(b) - countWords(a)).slice(0, 4) };
}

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
    // Size ranges are editorial, so a near miss is not worth a rewrite; a length the user asked for is.
    const [lo, hi] = v.words, forced = !!ctx.words;
    if (m.words > hi) add('DOC_LONG', forced || m.words > hi * 1.25 ? 'error' : m.words > hi * 1.1 ? 'warning' : 'info', `${m.words} chữ > ${hi}; remove about ${m.words - hi} by dropping whole secondary ideas or sentences. Longest blocks: ${m._blocks.map(b => `"${cut(b, 40)}" (${countWords(b)})`).join(', ')}`);
    if (m.words < lo) add('DOC_SHORT', forced || m.words < lo * 0.75 ? 'error' : m.words < lo * 0.9 ? 'warning' : 'info', `${m.words} chữ < ${lo}; add ${lo - m.words}: a concrete example, condition or step, not filler`);
  }
  if (v.hardChars && m.chars > v.hardChars) add('DOC_CHARS', 'error', `${m.chars} characters > hard limit ${v.hardChars}`);
  if (v.titleMax && m.headings[0] && [...m.headings[0]].length > v.titleMax) add('TITLE_LONG', 'warning', `title ${[...m.headings[0]].length} chars > ${v.titleMax}`);
  if (v.sentMax) {
    const over = n => m._sents.filter(s => countWords(s) > n).sort((a, b) => countWords(b) - countWords(a)), top = over(longest(v)), many = over(v.sentMax);
    if (top.length) add('SENTENCE_LONG', 'warning', `${top.length} sentence(s) > ${longest(v)} chữ; split e.g. "${cut(top[0])}" (${countWords(top[0])})`);
    else if (many.length > 2 && many.length > m.sentences * 0.4) add('SENTENCE_LONG', EASY.has(v.audience?.id) ? 'warning' : 'info', `${many.length}/${m.sentences} sentences > ${v.sentMax} chữ; shorten a few, e.g. "${cut(many[0])}"`);
  }
  // Splitting everything to satisfy a length rule is as bad as long sentences.
  const prose = m._paras.flatMap(p => p.sentences > 1 ? sentences(p.text).map(countWords) : []), clipped = prose.filter(n => n < 8).length;
  if (prose.length >= 6 && clipped > prose.length * 0.6) add('CHOPPY', 'warning', `${clipped}/${prose.length} sentences in paragraphs are under 8 chữ; join related ideas with nên, vì, để, khi, còn`);
  if (v.paraMax) { const n = m._paras.filter(p => p.sentences > v.paraMax); if (n.length) add('PARAGRAPH_LONG', n.some(p => p.sentences > Math.max(6, v.paraMax * 2)) ? 'warning' : 'info', `${n.length} paragraph(s) > ${v.paraMax} sentences; starts "${cut(n[0].text)}"`); }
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
    if (v.address === 'none' ? used.length : other.length && !used.some(([k]) => k === want)) add('ADDRESS_VOICE', ctx.address ? 'warning' : 'info', `${ctx.address ? 'the project says' : 'usual for this reader:'} "${v.address}", text uses ${used.map(([k]) => `"${k}"`).join(', ')}`);
  }
  if (v.locked && used.some(([k]) => k === 'bạn')) add('REGISTER', 'warning', `"bạn" in a ${v.format.name_vi}; use the party's role or "ông/bà"`);
  const emo = (m._body.match(EMOJI) || []).length;
  if (emo && v.emoji === 'none' && (v.format || v.audience || v.product || v.industry)) add('EMOJI', 'warning', `${emo} emoji; this voice uses none`);
  else if (v.emoji === 'rare' && emo > Math.max(1, Math.floor(m.words / 150))) add('EMOJI', 'warning', `${emo} emoji; this voice uses them rarely`);
  for (const a of v.avoid) if (wordRe(norm(a)).test(t)) add('VOICE_AVOID', 'warning', `"${a}" does not fit this format or voice`);
  const seen = new Set(v.avoid.map(norm));
  for (const c of cliches()) if (!seen.has(norm(c.phrase)) && c.re.test(t)) add('CLICHE', 'warning', `"${c.phrase}" (${c.kind}): ${c.instead}`);
  // "Hỗ trợ: 1900…" is a form field. In text that talks to someone it is the most common thing readers find unnatural.
  if (v.format && CONVERSATIONAL.has(v.format.group) && !THIRD_PERSON.has(v.format.id)) {
    const label = /(?:^|[.!?]\s+|\n\s*(?:[-*•]\s*)?)((?:Hỗ trợ|Hotline|Liên hệ|Tổng đài|CSKH|Đăng ký|Thắc mắc)[^:.\n]{0,24}:\s*[^\n]{0,30})/u.exec(m._body.replace(/[*_]/g, ''));
    if (label) add('LABEL', 'warning', `"${cut(label[1], 50)}" reads like a form field; write a sentence: "Cần hỗ trợ, bạn gọi 1900 1234 nhé." or "Mọi thắc mắc, xin liên hệ số 1900 1234."`);
  }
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
  const { _sents, _paras, _body, _blocks, headings, ...stats } = m;
  return { findings: out, stats: { ...stats, headings: headings.length } };
}
