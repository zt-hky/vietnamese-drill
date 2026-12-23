// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, checkDocs, checkItems, lookupRequest } from '../skills/vietnamese/scripts/vi.mjs';
import { domainIds } from '../skills/vietnamese/scripts/glossary.mjs';
import { brief, measure, resolveVoice, voiceIds, voiceRows, SIZES } from '../skills/vietnamese/scripts/voice.mjs';

const codes = x => check(x).findings.map(f => f.code);
const itemCodes = (items, id) => checkItems({ items }).findings.filter(f => f.path === id).map(f => f.code);

test('placeholder and JSON contracts are errors', () => {
  assert.equal(check({ text: 'Xin chào {user}', sourceText: 'Hello {name}' }).status, 'error');
  assert.equal(check({ text: '{}', sourceText: '{"x":"Hello"}', mode: 'json' }).findings[0].code, 'MISSING_KEY');
});

test('avoid forms: core and auto-routed industry pack', () => {
  assert.ok(codes({ text: 'Học thêm', sourceText: 'Learn more' }).includes('GLOSSARY_AVOID'));
  assert.ok(codes({ text: 'Gửi tiền cho bạn bè', sourceText: 'Send money to friends' }).includes('GLOSSARY_AVOID'));
  assert.ok(!codes({ text: 'Gửi tiền cho bạn bè', sourceText: 'Send money to friends', domains: ['none'] }).includes('GLOSSARY_AVOID'));
});

test('matching does not invent terms', () => {
  assert.ok(!lookupRequest({ strings: [{ id: '1', src: 'Delete this card' }] }).text.includes('ô tô'), '"card" must not match "car"');
  assert.ok(!lookupRequest({ strings: [{ id: '1', src: 'Pay {biller} now' }] }).text.includes('biller'), 'placeholders are not terms');
});

test('conflicting senses are both shown, never silently overridden', () => {
  const ext = lookupRequest({ strings: [{ id: '1', src: 'Edit profile' }], domains: ['none'] }).text;
  assert.ok(ext.includes('Hồ sơ') && ext.includes('cấu hình'));
  assert.ok(lookupRequest({ strings: [{ id: '1', src: 'Open profile' }], domains: ['dev'] }).text.includes('Hồ sơ'));
});

test('generic UI strings are not routed to an industry pack', () => {
  const r = lookupRequest({ strings: ['Save changes', 'Cancel', 'Settings', 'Sign out'].map((src, i) => ({ id: String(i), src })) });
  assert.deepEqual(r.domains, []);
});

test('surface rules: length, punctuation, redundancy, SMS', () => {
  assert.ok(itemCodes([{ id: 'b', src: 'Save', tgt: 'Lưu.', ctx: { surface: 'button' } }], 'b').includes('END_PUNCT'));
  assert.ok(itemCodes([{ id: 'd', src: 'Delete', tgt: 'Xóa tệp này', ctx: { surface: 'dialog_button', near: 'Xóa tệp này?' } }], 'd').includes('REDUNDANT_CONTEXT'));
  assert.ok(itemCodes([{ id: 's', src: 'x', tgt: 'Mã OTP của bạn là 123456. Mã hết hạn sau 5 phút. Không chia sẻ mã này với bất kỳ ai.', ctx: { surface: 'sms' } }], 's').includes('SMS_SEGMENTS'));
  const m = checkItems({ items: [{ id: 'm', src: 'Top up', tgt: 'Nạp tiền vào ví ngay bây giờ', ctx: { surface: 'button', max: 12 } }] }).findings.find(f => f.code === 'LENGTH_OVER');
  assert.equal(m?.severity, 'error', 'ctx.max is a hard requirement');
  assert.ok(itemCodes([{ id: 't', src: 'x', tgt: 'a'.repeat(31), ctx: { surface: 'store_title' } }], 't').includes('LENGTH_HARD'));
});

test('lookup carries the spec of surfaces used in the batch', () => {
  assert.ok(lookupRequest({ items: [{ id: '1', src: 'Save', ctx: { surface: 'button' } }] }).text.includes('# surfaces'));
});

test('a clean check on generic surface defaults says so; a project max silences the hint and enforces the limit', () => {
  const tgt = 'Gửi yêu cầu bồi thường'; // 22 chars: under the generic button default, over an 16-char project limit
  const loose = checkItems({ items: [{ id: 'b', src: 'File a claim', tgt, ctx: { surface: 'button' } }] });
  assert.equal(loose.status, 'clean');
  assert.match(loose.hint, /GENERIC surface defaults.*\bb\b/);
  const strict = checkItems({ items: [{ id: 'b', src: 'File a claim', tgt, ctx: { surface: 'button', max: 16 } }] });
  assert.equal(strict.hint, undefined);
  assert.ok(strict.findings.some(f => f.code === 'LENGTH_OVER' && f.severity === 'error'));
});

const doc = (text, ctx, id = 'd') => checkDocs({ docs: [{ id, text, ctx }] });
const docCodes = (text, ctx) => doc(text, ctx).findings.map(f => f.code);

test('voice tables are well formed: every row resolves, sizes ascend, industries match the glossary packs', () => {
  for (const f of voiceRows('format')) {
    let prev = 0;
    for (const s of SIZES) if (f[s]) { assert.ok(f[s][0] > prev && f[s][1] >= f[s][0], `${f.id} ${s}`); prev = f[s][1]; assert.ok(brief({ format: f.id, size: s }).text.includes(f.name_vi)); }
    assert.ok(f[f.default], `${f.id}: default size exists`);
  }
  assert.deepEqual(voiceIds('industry').sort(), domainIds().sort());
  for (const k of ['product', 'industry', 'audience']) for (const r of voiceRows(k)) {
    const hit = doc(r.ok, { [k]: r.id }).findings.filter(f => ['VOICE_AVOID', 'CLICHE', 'ADDRESS_MIX', 'ADDRESS_VOICE', 'EMOJI'].includes(f.code));
    assert.deepEqual(hit, [], `${k} ${r.id}: its own good example must pass`);
  }
});

test('the stricter side wins when voices disagree: money copy stays plain for Gen Z', () => {
  const v = resolveVoice({ format: 'email_transactional', product: 'e_wallet', industry: 'fintech', audience: 'gen_z' });
  assert.equal(v.address, 'bạn');
  assert.equal(v.emoji, 'none');
  assert.equal(v.self, 'chúng tôi');
  assert.ok(v.formality >= 3);
  assert.ok(resolveVoice({ product: 'e_wallet', audience: 'gen_z' }).sentMax <= 14, 'UI strings: strictest limit');
  assert.ok(v.sentMax >= 20, 'documents: the format sets the sentence length');
  assert.ok(resolveVoice({ format: 'email_transactional', audience: 'older_adults' }).sentMax <= 14, 'readers who struggle still get short sentences');
});

test('contracts and official documents keep their register whatever the voice', () => {
  const v = resolveVoice({ format: 'gov_cong_van', product: 'mobile_game', audience: 'gen_z' });
  assert.equal(v.formality, 5);
  assert.equal(v.address, null);
  assert.ok(docCodes('Kính gửi bạn 🎉', { format: 'gov_cong_van', audience: 'gen_z' }).includes('REGISTER'));
});

test('document length: a requested word count is a hard requirement, a size bucket warns first', () => {
  const words = n => Array.from({ length: n }, () => 'chữ').join(' ') + '.';
  assert.equal(doc(words(100), { words: 100 }).status, 'clean');
  assert.equal(doc(words(130), { words: 100 }).findings[0].severity, 'error');
  const [lo, hi] = resolveVoice({ format: 'email_transactional', size: 's' }).words;
  const over = n => doc(words(n), { format: 'email_transactional', size: 's' }).findings.find(f => f.code === 'DOC_LONG')?.severity;
  assert.equal(over(hi), undefined);
  assert.equal(over(hi + 1), 'info');
  assert.equal(over(Math.ceil(hi * 1.15)), 'warning');
  assert.equal(over(hi * 2), 'error');
  assert.ok(docCodes(words(Math.floor(lo / 2)), { format: 'email_transactional', size: 's' }).includes('DOC_SHORT'));
});

test('facts: lost names, numbers and contacts are named; a reworded fact is not', () => {
  const run = (text, facts) => checkDocs({ docs: [{ id: 'd', text, facts, ctx: { words: [1, 200] } }] }).findings.filter(f => f.code.startsWith('FACT'));
  const facts = ['Giảm 1.500.000 đồng khi đặt trước 15/01/2027', 'Hỗ trợ: 0909 123 456', 'Người phụ trách: Trần Minh Khoa'];
  assert.deepEqual(run('Đặt trước ngày 15/01/2027, bạn được giảm 1.500.000 đồng. Cần hỗ trợ, bạn gọi anh Trần Minh Khoa theo số 0909 123 456 nhé.', facts), []);
  const lost = run('Đặt sớm, bạn được giảm 1.500.000 đồng. Cần hỗ trợ, bạn gọi anh Khoa nhé.', facts);
  assert.deepEqual(lost.map(f => f.code), ['FACT_MISSING']);
  assert.match(lost[0].message, /0909 123 456/);
  assert.ok(run('Đặt trước 15/01/2027, bạn được giảm 1.500.000 đồng. Gọi Trần Minh Khoa, 0909 123 456. Hơn 98.000 khách đã đặt.', facts).some(f => f.code === 'FACT_NEW'));
});

test('a contact label is flagged where the text talks to someone, not in reference documents', () => {
  const t = 'Đơn hàng của bạn đã được giao sáng nay. Hỗ trợ: 1900 1234.';
  assert.ok(docCodes(t, { format: 'email_transactional', size: 's' }).includes('LABEL'));
  assert.ok(!docCodes(t, { format: 'runbook', size: 's' }).includes('LABEL'));
  assert.ok(!docCodes('Đơn hàng của bạn đã được giao sáng nay. Cần hỗ trợ, bạn gọi 1900 1234 nhé.', { format: 'email_transactional', size: 's' }).includes('LABEL'));
});

test('the bundled UI glossary does not bind running text, a project glossary does', () => {
  assert.ok(!docCodes('Anh chị được miễn phí giao hàng và kích hoạt bảo hành tại cửa hàng.', { words: [1, 60] }).includes('GLOSSARY_AVOID_TARGET'));
});

test('unknown ids and missing sizes are reported per document, not thrown', () => {
  const r = checkDocs({ docs: [{ id: 'a', text: 'Xin chào.', ctx: { format: 'nope' } }, { id: 'b', text: 'Xin chào.', ctx: { format: 'landing_hero', size: 'xl' } }, { id: 'c', text: '' }] });
  assert.deepEqual(r.findings.map(f => [f.path, f.code]).sort(), [['a', 'CTX'], ['b', 'CTX'], ['c', 'MISSING_TEXT']]);
});

test('sentence split: numbers, abbreviations and lists do not break the count', () => {
  const m = measure('Phí là 1.500.000 ₫ tại TP. Hồ Chí Minh. Trả trước 23:00!\n\n- Bước một\n- Bước hai\n\n```\nnpm run x. Y.\n```');
  assert.equal(m.sentences, 4);
  assert.equal(m.paragraphs, 1);
});

test('prose is not flagged for syllables inside other words, but stock phrases are', () => {
  assert.ok(!docCodes('Nhóm nghiên cứu đã công bố kết quả.', { words: [1, 50] }).includes('GLOSSARY_AVOID_TARGET'));
  const c = docCodes('Trong thời đại công nghệ số, hãy cùng khám phá tính năng này.', { words: [1, 50] });
  assert.equal(c.filter(x => x === 'CLICHE').length, 2);
});

test('address term: mixing is flagged, "bạn bè" is not an address', () => {
  assert.ok(docCodes('Quý khách vui lòng chờ. Bạn sẽ nhận tin nhắn.', { words: [1, 50] }).includes('ADDRESS_MIX'));
  assert.ok(!docCodes('Quý khách mời bạn bè cùng tham gia.', { words: [1, 50] }).includes('ADDRESS_MIX'));
});

test('brief speaks Vietnamese only: no table value such as "brand" reaches the writer', () => {
  assert.ok(!brief({ format: 'restaurant_menu', industry: 'food' }).text.includes('"brand"'));
});
