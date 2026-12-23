#!/usr/bin/env node
// Build: filter, dedupe, split and write data/pairs, data/docs, data/local, data/stats.json from data/cache/extract.
//   node data/build.mjs                 full build
//   node data/build.mjs --sample id [n] print n (default 30) seeded random kept pairs of a source for review
//   node data/build.mjs --ui-ext        also mine consensus rows and append new ones to skills/vietnamese/glossary/ui-ext.tsv
// No dependencies.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, appendFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = join(ROOT, '..');
const EXTRACT = join(ROOT, 'cache', 'extract');
const argv = process.argv.slice(2);
const cfg = JSON.parse(readFileSync(join(ROOT, 'sources.json'), 'utf8'));
const SRC = new Map(cfg.sources.map(s => [s.id, s]));

const INDUSTRIES = 'fintech ecommerce healthcare education logistics hr accounting insurance legal realestate travel food telecom saas dev gaming transport erp media gov security'.split(' ');
const DOMAINS = new Set([...INDUSTRIES, 'general']);
const CAP_PER_SOURCE = 300000;
const BUDGET_TOTAL = 40 * 1024 * 1024 * 0.97;   // pairs + docs, with margin
const BUDGET_DOCS = 8 * 1024 * 1024;
const MAX_FILE = 19 * 1024 * 1024;

// ---------- helpers ----------
const sha = s => createHash('sha1').update(s).digest('hex');
const hnum = s => parseInt(sha(s).slice(0, 8), 16);
const words = s => (s.match(/\S+/g) || []).length;
const sizePair = w => (w <= 4 ? 'xs' : w <= 15 ? 's' : w <= 40 ? 'm' : w <= 120 ? 'l' : 'xl');
const sizeDoc = w => (w <= 60 ? 'xs' : w <= 200 ? 's' : w <= 600 ? 'm' : w <= 1500 ? 'l' : 'xl');
const normEn = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const normViKey = s => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const splitOf = en => { const b = hnum(normEn(en)) % 100; return b < 90 ? 'train' : b < 95 ? 'dev' : 'test'; };
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

const VI_DIAC = /[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;
const VI_ONLY = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const FOREIGN = /[\u0400-\u04ff\u0590-\u06ff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const MOJI = /Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â€|Ä[\u0080-\u00bf]|Æ°|á»[\u0080-\u00bf]|áº|\uFFFD|Ã©|Ã¡/;
const INVIS = /[\u200b-\u200f\u202a-\u202e\u2060\ufeff\u00ad]/g;
const EN_STOP = new Set('the and of to is you your are for with this that not can will be from have has was or on in it as at by an'.split(' '));

// Traditional tone placement on open syllables ending in oa/oe/uy: hòa, hóa, khỏe, thủy, hủy.
// Closed syllables (hoạt, ngoài, khoảng) and "qu" syllables (quý, quỳ) are left alone.
const TONE_MAP = new Map([['oà', 'òa'], ['oá', 'óa'], ['oả', 'ỏa'], ['oã', 'õa'], ['oạ', 'ọa'], ['oè', 'òe'], ['oé', 'óe'], ['oẻ', 'ỏe'], ['oẽ', 'õe'], ['oẹ', 'ọe'], ['uý', 'úy'], ['uỳ', 'ùy'], ['uỷ', 'ủy'], ['uỹ', 'ũy'], ['uỵ', 'ụy']]);
const TONE_RE = new RegExp(`(?<![qQ])(?:${[...TONE_MAP.keys()].join('|')})(?![\\p{L}])`, 'giu');
function fixTone(s) {
  return s.replace(TONE_RE, (m, off, str) => {
    // skip "qu" + tone vowel (quý): the u belongs to qu
    if (/^u/i.test(m) && /q$/i.test(str.slice(Math.max(0, off - 1), off))) return m;
    const low = m.toLowerCase();
    const to = TONE_MAP.get(low);
    return [...to].map((c, i) => (m[i] !== low[i] ? c.toUpperCase() : c)).join('');
  });
}

function phTokens(s) {
  const t = [];
  s = s.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, x) => (t.push(`{{${x}}}`), ' '));
  s = s.replace(/\$\{\s*([^{}]+?)\s*\}/g, (_, x) => (t.push(`\${${x}}`), ' '));
  s = s.replace(/\{\s*([^{}]*?)\s*\}/g, (_, x) => (t.push(`{${x}}`), ' '));
  s = s.replace(/%\([^)]+\)[sdif]|%(?:\d+\$)?[-+0#]*\d*(?:\.\d+)?[sdifuxXoeEgGc@]/g, m => (t.push(m.replace(/^%\d+\$/, '%')), ' '));
  s = s.replace(/<\/?\d+>/g, m => (t.push(m), ' '));
  return t.sort().join('\u0001');
}
function tagList(s) {
  const out = [];
  for (const m of s.matchAll(/<(\/?)([A-Za-z][\w:-]*)\b[^<>]*?(\/?)>/g)) {
    if (m[3] || /^(br|hr|img|input|wbr)$/i.test(m[2])) continue;
    out.push(`${m[1]}${m[2].toLowerCase()}`);
  }
  return out;
}
function tagsBalanced(list) {
  const st = [];
  for (const t of list) { if (t[0] !== '/') st.push(t); else if (st.pop() !== t.slice(1)) return false; }
  return st.length === 0;
}
const sentences = s => (s.match(/[.!?…]["')\]”’]?(?:\s|$)/g) || []).length;
const capTok = t => /^\p{Lu}/u.test(t);

// ---------- eval exclusion ----------
function loadEvalSet() {
  const set = new Set();
  const dir = join(REPO, 'evals');
  const walk = v => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'en' && typeof x === 'string') set.add(normEn(x)); else walk(x); }
  };
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) continue;
    if (f.endsWith('.json')) { try { walk(JSON.parse(readFileSync(p, 'utf8'))); } catch { /* not json data */ } }
    else if (f.endsWith('.txt')) for (const l of readFileSync(p, 'utf8').split(/\r?\n/)) if (l.trim()) set.add(normEn(l));
  }
  set.delete('');
  return set;
}

const WIKI = new Set(['wikimedia', 'wikimatrix', 'elrc-wikipedia-health']);
// ---------- pair filters ----------
function cleanPair(rec, st, src) {
  const rej = reason => { inc(st.filters, reason); inc(src.filters, reason); return null; };
  let { en, vi } = rec;
  if (typeof en !== 'string' || typeof vi !== 'string') return rej('not_string');
  const note = (name) => { inc(st.fixes, name); inc(src.fixes, name); };
  if (INVIS.test(en + vi)) { en = en.replace(INVIS, ''); vi = vi.replace(INVIS, ''); note('invisible_removed'); }
  INVIS.lastIndex = 0;
  if (en !== en.normalize('NFC') || vi !== vi.normalize('NFC')) { en = en.normalize('NFC'); vi = vi.normalize('NFC'); note('nfc_normalised'); }
  const vt = fixTone(vi);
  if (vt !== vi) { vi = vt; note('tone_normalised'); }
  // Footnote numbers never line up between language editions.
  if (src.wiki && /\[(?:\d+|[a-z ]*needed|cần [^\]]*)\]/i.test(en + vi)) { [en, vi] = [en, vi].map(s => s.replace(/\s*\[\s*(?:\d+|[a-z ]*needed|cần [^\]]*)\s*\]/gi, '')); note('footnotes_removed'); }
  en = en.replace(/\s+/g, ' ').trim(); vi = vi.replace(/\s+/g, ' ').trim();
  if (src.wiki && /Personal information|Full name|Date of birth|Background information|Thông tin cá nhân/.test(en + vi)) return rej('infobox');
  if (!en || !vi) return rej('empty');
  if (MOJI.test(en) || MOJI.test(vi)) return rej('mojibake');
  if (FOREIGN.test(vi)) return rej('vi_foreign_script');
  if (FOREIGN.test(en)) return rej('en_foreign_script');
  if (!/\p{L}/u.test(en)) return rej('no_letters');
  if (/^https?:\/\/\S+$/.test(en)) return rej('url_only');
  if (/(^|\s)\^\s/.test(en + vi) || /^(Retrieved|Archived)\b/.test(en)) return rej('citation_artifact');
  if (/^[a-z]{2}(?:[-_][A-Za-z]{2})?$/.test(en) && /^[a-z]{2}(?:[-_][A-Za-z]{2})?$/.test(vi)) return rej('locale_code');
  if (/^:[a-z_]+$/i.test(vi) || !/[\p{L}]/u.test(en.replace(/%[-\w]/g, ''))) return rej('format_string');
  if (VI_ONLY.test(en)) return rej('en_has_vietnamese');
  if (normViKey(vi) === normViKey(en)) return rej('vi_equals_en');
  const wv = words(vi), we = words(en);
  if (/(?<![\p{L}\d./])\p{L}{1,3}\.\p{L}{2,}/u.test(vi) && !/(?<![\p{L}\d./])\p{L}{1,3}\.\p{L}{2,}/u.test(en) && !/\.(?:com|org|net|io|vn|js|ts|md|json|html|css)\b/i.test(vi)) return rej('abbrev_dot');
  if (wv > 2 && !VI_DIAC.test(vi)) return rej('no_diacritics');
  if (we > 400 && rec.kind !== 'doc') return rej('too_long');
  if (rec.kind !== 'doc' && (/^[\w.-]*_[\w.-]*$/.test(en) || /^[\w-]+(?:\.[\w-]+)+$/.test(en) || /^[a-z]+(?:[A-Z][a-z0-9]+)+$/.test(en))) return rej('en_is_key');
  // length ratios
  const rw = wv / we, rc = vi.length / en.length;
  if (we >= 4 ? (rw < 0.45 || rw > 3.2) : (rw < 0.2 || rw > 6)) return rej('length_ratio');
  if (en.length >= 12 && (rc < 0.4 || rc > 3.2)) return rej('length_ratio');
  // placeholders
  if (/\{[^{}]*,\s*(plural|select|selectordinal)\s*,/.test(en + vi)) return rej('icu_complex');
  if (phTokens(en) !== phTokens(vi)) return rej('placeholder_mismatch');
  // html
  const te = tagList(en), tv = tagList(vi);
  if (te.length || tv.length) { if (te.slice().sort().join() !== tv.slice().sort().join() || !tagsBalanced(tv)) return rej('html_imbalance'); }
  const lt = s => (s.match(/</g) || []).length - (s.match(/>/g) || []).length;
  if (lt(en) !== lt(vi) && !rec.md) return rej('html_imbalance');
  if (/&(?:[a-z]{2,8}|#\d+);/i.test(vi) && !/&(?:[a-z]{2,8}|#\d+);/i.test(en)) return rej('html_entities');
  if (/\\[nrt"]|\\u[0-9a-f]{4}/i.test(vi) && !/\\[nrt"]|\\u[0-9a-f]{4}/i.test(en)) return rej('escape_leftover');
  if (rec.md) {
    const cs = s => (s.match(/`[^`]+`/g) || []).length;
    if (cs(en) !== cs(vi)) return rej('code_span_mismatch');
  }
  // vi still mostly English
  if (wv >= 5) { const toks = vi.toLowerCase().match(/[a-z']+/g) || []; const sw = toks.filter(t => EN_STOP.has(t)).length; if (sw >= 3 && sw / wv > 0.25) return rej('vi_looks_english'); }
  // title-case vi where English is not
  const vtok = vi.split(' ').filter(t => /\p{L}/u.test(t));
  if (vtok.length >= 2 && vtok.every(capTok) && rec.kind !== 'doc') {
    const etok = en.split(' ').filter(t => /\p{L}/u.test(t));
    const enTitle = etok.length >= 2 && etok.every(capTok);
    if (!enTitle || vtok.length >= 3) return rej('title_case_vi');
  }
  return { ...rec, en, vi };
}

function kindOf(rec, source) {
  if (rec.kind) return rec.kind;
  const we = words(rec.en), sc = sentences(rec.en);
  if (sc >= 2 || we > 60) return 'paragraph';
  if (source.kind === 'ui') return we <= 12 ? 'ui' : 'sentence';
  return we <= 4 && !/[.!?]$/.test(rec.en) ? 'ui' : 'sentence';
}

// ---------- main ----------
function loadSources() {
  const out = [];
  for (const s of cfg.sources) {
    const mf = join(EXTRACT, `${s.id}.meta.json`);
    if (!existsSync(mf)) { out.push({ s, skipped: 'not harvested' }); continue; }
    const meta = JSON.parse(readFileSync(mf, 'utf8'));
    if (meta.error) { out.push({ s, meta, skipped: `harvest error: ${meta.error}` }); continue; }
    if (meta.licenceVerified === false) { out.push({ s, meta, skipped: 'licence not verified' }); continue; }
    if (s.review?.verdict === 'reject') { out.push({ s, meta, skipped: `review reject: ${s.review.note || ''}` }); continue; }
    out.push({ s, meta });
  }
  return out;
}
const readJsonl = f => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);

const familyOf = s => (/^aosp-/.test(s.id) ? 'A' : /^dhis2-/.test(s.id) ? 'DH' : /^openmrs-/.test(s.id) ? 'OMR' : /^(frappe|erpnext)/.test(s.id) ? 'FP' : /^(firefox|www-l10n|pdfjs)/.test(s.id) ? 'MOZ' : /^(wikipedia-|translatewiki|wikimedia|wikimatrix)/.test(s.id) ? 'WIKI' : s.key);
const labelKey = en => en.toLowerCase().replace(/^[+\-\s"'“‘]+|[\s"'”’]+$/g, '').replace(/[:.…!?]+$/u, '').replace(/\s+/g, ' ').trim();

function pipeline(only = null) {
  const evalSet = loadEvalSet();
  const occ = new Map();
  const st = { filters: {}, fixes: {}, perSource: {}, excluded: [] };
  const seen = new Set();
  const kept = [];
  const loaded = loadSources().sort((a, b) => (a.s.tier === b.s.tier ? 0 : a.s.tier === 'open' ? -1 : 1));
  for (const { s, meta, skipped } of loaded) {
    if (only && !only.has(s.id)) continue;
    if (skipped) { st.excluded.push({ id: s.id, reason: skipped }); continue; }
    const src = { tier: s.tier, licence: s.licence, ...(WIKI.has(s.id) && { wiki: true }), raw: 0, kept: 0, filters: {}, fixes: {}, commit: meta.commit };
    st.perSource[s.id] = src;
    const rows = readJsonl(join(EXTRACT, `${s.id}.jsonl`));
    const mine = [];
    for (const r of rows) {
      src.raw++; inc(st.filters, 'raw_in');
      const rec = cleanPair(r, st, src);
      if (!rec) continue;
      const ne = normEn(rec.en);
      if (!ne) { inc(st.filters, 'empty_after_norm'); inc(src.filters, 'empty_after_norm'); continue; }
      if (evalSet.has(ne)) { inc(st.filters, 'eval_overlap'); inc(src.filters, 'eval_overlap'); continue; }
      if (s.kind === 'ui' && words(rec.en) <= 4) {
        const lk = labelKey(rec.en);
        if (lk && !/[\d{}<>%$@_]/.test(lk)) {
          const mixed = (() => { const t = rec.en.split(' ').slice(1); return t.some(x => /^\p{Lu}/u.test(x)) && t.some(x => /^\p{Ll}/u.test(x)); })();
          if (!mixed && !/[a-z][A-Z]/.test(rec.en)) {
            const vk = normViKey(rec.vi.replace(/[:.…!?]+$/u, ''));
            if (!occ.has(lk)) occ.set(lk, new Map());
            const m = occ.get(lk);
            if (!m.has(vk)) m.set(vk, { n: 0, keys: new Set(), surface: new Map() });
            const o = m.get(vk); o.n++; o.keys.add(familyOf(s)); o.surface.set(rec.vi, (o.surface.get(rec.vi) || 0) + 1);
          }
        }
      }
      const dk = `${ne}\u0002${normViKey(rec.vi)}`;
      if (seen.has(dk)) { inc(st.filters, 'duplicate'); inc(src.filters, 'duplicate'); continue; }
      seen.add(dk);
      mine.push({ rec, s });
    }
    if (mine.length > (s.cap || CAP_PER_SOURCE)) {
      const cap = s.cap || CAP_PER_SOURCE;
      mine.sort((a, b) => hnum(a.rec.en + a.rec.vi) - hnum(b.rec.en + b.rec.vi));
      const drop = mine.length - cap;
      mine.length = cap;
      inc(st.filters, 'cap_sampled', drop); inc(src.filters, 'cap_sampled', drop);
    }
    src.kept = mine.length;
    for (const m of mine) kept.push(m);
  }
  return { st, kept, evalSet, occ };
}

// Keyword inference for the industries no source covers directly. Only applied to strings tagged "general"; the English side decides.
const DOMAIN_TERMS = [
  ['legal', /\b(court|lawsuit|plaintiff|defendant|attorney|lawyer|legislation|statute|verdict|jurisdiction|tribunal|prosecut\w+|litigation|notary|arbitration|copyright law|criminal law|supreme court)\b/gi],
  ['accounting', /\b(accounting|accountant|invoice|invoices|ledger|balance sheet|tax return|audit|auditor|depreciation|accounts payable|accounts receivable|bookkeeping|income statement|general ledger|journal entr\w+)\b/gi],
  ['insurance', /\b(insurance|insurer|insured|policyholder|underwriting|actuarial|reinsurance|claimant|insurance claim)\b/gi],
  ['realestate', /\b(real estate|mortgage|landlord|tenant|apartment|realtor|housing market|rental property|property developer|lease agreement|condominium)\b/gi],
  ['hr', /\b(employee|employees|payroll|recruitment|recruiter|hiring|human resources|salary|salaries|job applicant|job candidate|timesheet|leave request|onboarding|workforce)\b/gi],
  ['logistics', /\b(logistics|shipment|shipments|warehouse|freight|supply chain|cargo|courier|fulfillment|fulfilment|inventory|stock transfer|delivery order|pick up|packing slip)\b/gi],
  ['food', /\b(recipe|recipes|restaurant|restaurants|cuisine|ingredient|ingredients|cooking|chef|dish|dishes|meal|meals|bakery|cookbook|grocery)\b/gi],
  ['transport', /\b(railway|railroad|train station|airport|airline|bus route|metro|subway|highway|public transport|public transit|traffic|ferry|tram|taxi|bus stop|commuter)\b/gi],
  ['gov', /\b(ministry|municipal|municipality|public administration|civil servant|e-government|passport|identity card|local government|city council|tax authority|national assembly|public service)\b/gi],
  ['fintech', /\b(bank|banks|banking|loan|loans|credit card|debit card|interest rate|e-wallet|wallet|cryptocurrency|money transfer|bank account|payment gateway|stock exchange)\b/gi],
  ['healthcare', /\b(patient|patients|hospital|clinic|clinical|physician|surgery|diagnosis|vaccine|therapy|medication|disease|nurse|medical)\b/gi],
  ['telecom', /\b(telecommunication|telecom|mobile network|sim card|roaming|carrier|broadband|data plan|cellular|mobile operator)\b/gi],
  ['education', /\b(student|students|teacher|teachers|curriculum|classroom|university|school|syllabus|homework|lecture|semester|examination)\b/gi],
  ['travel', /\b(hotel|hotels|tourist|tourism|booking|itinerary|resort|flight booking|sightseeing|travel agency|check-in|passenger)\b/gi],
  ['security', /\b(vulnerability|malware|ransomware|phishing|encryption|authentication|firewall|cybersecurity|two-factor|intrusion)\b/gi],
  ['gaming', /\b(video game|gameplay|multiplayer|gamer|esports|console game|game developer|game engine)\b/gi],
  ['media', /\b(newspaper|magazine|broadcast|film festival|television series|podcast|journalist|publisher|documentary)\b/gi],
];
function inferDomain(en) {
  let best = 'general', bestN = 0;
  for (const [d, re] of DOMAIN_TERMS) { const n = (en.match(re) || []).length; if (n > bestN) { best = d; bestN = n; } }
  return best;
}

function finalise({ rec, s }) {
  const vw = words(rec.vi);
  const kind = kindOf(rec, s);
  let domain = DOMAINS.has(rec.domain) ? rec.domain : 'general';
  // Keywords say little about running text ("bank" of a river), so only product strings get an industry from them.
  if (domain === 'general' && !WIKI.has(s.id) && s.id !== 'tatoeba') { const d = inferDomain(rec.en); if (d !== 'general') { domain = d; inferredCount.n++; } }
  const o = {
    id: `${s.key.toLowerCase()}-${sha(`${s.id}|${rec.file || ''}|${rec.key || ''}|${rec.en}|${rec.vi}`).slice(0, 10)}`,
    en: rec.en, vi: rec.vi, src: s.id, licence: s.licence, domain, kind,
  };
  if (rec.key) o.key = rec.key;
  o.words = vw; o.size = sizePair(vw); o.split = splitOf(rec.en);
  return o;
}

const inferredCount = { n: 0 };
const jl = rows => rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
const bytes = r => Buffer.byteLength(JSON.stringify(r)) + 1;

function buildDocs(st) {
  const docs = [];
  const seen = new Set();
  const rejects = {};
  for (const { s, meta, skipped } of loadSources()) {
    if (skipped || s.tier !== 'open') continue;
    for (const d of readJsonl(join(EXTRACT, `${s.id}.docs.jsonl`))) {
      let vi = d.vi.normalize('NFC').replace(INVIS, '');
      vi = vi.split('\n').map(l => fixTone(l.replace(/\s+$/, ''))).join('\n').trim();
      const k = sha(vi);
      if (seen.has(k)) { inc(rejects, 'duplicate'); continue; }
      const toks = (vi.replace(/```[\s\S]*?```/g, ' ').match(/\p{L}{2,}/gu) || []);
      const share = toks.length ? toks.filter(t => VI_DIAC.test(t)).length / toks.length : 0;
      if (share < 0.2) { inc(rejects, 'not_vietnamese'); continue; }
      if (MOJI.test(vi)) { inc(rejects, 'mojibake'); continue; }
      seen.add(k);
      const prose = vi.replace(/```[\s\S]*?```/g, ' ');
      const w = words(prose);
      if (w < 10) { inc(rejects, 'too_short'); continue; }
      docs.push({
        id: `${s.key.toLowerCase()}-${sha(d.url).slice(0, 10)}`, title: d.title, vi, src: s.id, url: d.url, licence: s.licence, format: d.format || 'text',
        words: w, sentences: Math.max(1, sentences(prose)), paragraphs: Math.max(1, (prose.split(/\n\s*\n/).filter(x => x.trim()).length)),
        size: sizeDoc(w), split: splitOf(d.url + d.title),
      });
    }
  }
  st.docFilters = rejects;
  return docs;
}

// Choose records fitting a byte budget, spread evenly across (domain,size) cells; deterministic by id hash.
function fit(recs, budget) {
  let total = recs.reduce((a, r) => a + r._b, 0);
  if (total <= budget) return { kept: recs, dropped: 0 };
  const cells = new Map();
  for (const r of recs) { const k = `${r.domain || r.src}|${r.size}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); }
  for (const c of cells.values()) c.sort((a, b) => hnum(a.id) - hnum(b.id));
  const cellBytes = [...cells.values()].map(c => c.reduce((a, r) => a + r._b, 0));
  // water-filling on bytes: each cell gets min(its size, level)
  let lo = 0, hi = Math.max(...cellBytes);
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; const used = cellBytes.reduce((a, b) => a + Math.min(b, mid), 0); if (used > budget) hi = mid; else lo = mid; }
  const out = [];
  for (const c of cells.values()) { let acc = 0; for (const r of c) { if (acc + r._b > lo) break; acc += r._b; out.push(r); } }
  return { kept: out, dropped: recs.length - out.length };
}

function sampleMode(ids, n) {
  const want = new Set(ids.split(','));
  const { kept } = pipeline(want);
  for (const id of want) {
    const rows = kept.filter(k => k.s.id === id).map(finalise);
    if (!rows.length) { console.log(`# ${id}: no kept rows`); continue; }
    const pick = rows.map(r => [hnum(`sample|${r.id}`), r]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
    console.log(`# ${id}: ${rows.length} kept`);
    for (const r of pick) console.log(`${r.domain.slice(0, 4)}/${r.kind[0]} | ${r.en.slice(0, 38)} | ${r.vi.slice(0, 46)}`);
  }
}

async function main() {
  if (argv[0] === '--sample') return sampleMode(argv[1], +argv[2] || 30);
  const { st, kept, evalSet, occ } = pipeline();
  const recs = kept.map(k => ({ ...finalise(k), _tier: k.s.tier, _sa: /-SA-/.test(k.s.licence), _src: k.s.id }));
  const docs = buildDocs(st);

  // route
  const open = recs.filter(r => r._tier === 'open' && !r._sa);
  const sa = recs.filter(r => r._tier === 'open' && r._sa);
  const local = recs.filter(r => r._tier !== 'open');
  for (const r of recs.concat(docs)) r._b = bytes(Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith('_'))));

  // budgets: docs first, then pairs (open + SA share the remainder)
  const fitDocs = fit(docs, BUDGET_DOCS);
  const docBytes = fitDocs.kept.reduce((a, r) => a + r._b, 0);
  const pairBudget = BUDGET_TOTAL - docBytes;
  const okRecs = open.concat(sa).filter(r => SRC.get(r._src).review?.verdict !== 'weak');
  const weakRecs = open.concat(sa).filter(r => SRC.get(r._src).review?.verdict === 'weak');
  const f1 = fit(okRecs, pairBudget);
  const left = Math.min(pairBudget - f1.kept.reduce((a, r) => a + r._b, 0), pairBudget * 0.2);
  const f2 = fit(weakRecs, Math.max(0, left));
  const fitPairs = { kept: f1.kept.concat(f2.kept), dropped: f1.dropped + f2.dropped };
  const keepSet = new Set(fitPairs.kept.map(r => r.id));
  const overflow = open.concat(sa).filter(r => !keepSet.has(r.id));

  // write
  const pdir = join(ROOT, 'pairs'), ddir = join(ROOT, 'docs'), ldir = join(ROOT, 'local');
  for (const d of [pdir, ddir]) { mkdirSync(d, { recursive: true }); for (const f of readdirSync(d)) if (f.endsWith('.jsonl')) rmSync(join(d, f)); }
  mkdirSync(ldir, { recursive: true });
  for (const f of readdirSync(ldir)) if (f.endsWith('.jsonl')) rmSync(join(ldir, f));
  const strip = r => { const o = {}; for (const [k, v] of Object.entries(r)) if (!k.startsWith('_')) o[k] = v; return o; };
  const written = [];
  const writeChunked = (dir, base, rows) => {
    rows.sort((a, b) => (a.id < b.id ? -1 : 1));
    let part = 0, buf = [], size = 0;
    const flush = () => { if (!buf.length) return; const name = `${base}${part ? `-${part + 1}` : ''}.jsonl`; writeFileSync(join(dir, name), jl(buf)); written.push([dir, name, buf.length, size]); buf = []; size = 0; part++; };
    for (const r of rows) { const l = strip(r); const b = Buffer.byteLength(JSON.stringify(l)) + 1; if (size + b > MAX_FILE) flush(); buf.push(l); size += b; }
    flush();
  };
  const byDomain = new Map();
  for (const r of fitPairs.kept.filter(r => !r._sa)) { if (!byDomain.has(r.domain)) byDomain.set(r.domain, []); byDomain.get(r.domain).push(r); }
  for (const [d, rows] of byDomain) writeChunked(pdir, d, rows);
  writeChunked(pdir, 'cc-by-sa', fitPairs.kept.filter(r => r._sa));
  const docsBySrc = new Map();
  for (const r of fitDocs.kept) { const k = /-SA-/.test(r.licence) ? 'cc-by-sa' : r.src; if (!docsBySrc.has(k)) docsBySrc.set(k, []); docsBySrc.get(k).push(r); }
  for (const [s, rows] of docsBySrc) writeChunked(ddir, s, rows);
  const localBySrc = new Map();
  for (const r of local) { if (!localBySrc.has(r._src)) localBySrc.set(r._src, []); localBySrc.get(r._src).push(r); }
  for (const [s, rows] of localBySrc) writeChunked(ldir, s, rows);
  if (overflow.length) writeChunked(ldir, 'overflow-open', overflow);
  const droppedDocs = docs.filter(r => !fitDocs.kept.includes(r));
  if (droppedDocs.length) writeChunked(ldir, 'overflow-docs', droppedDocs);

  // stats
  const agg = rows => {
    const a = { total: rows.length, byLicence: {}, byDomain: {}, byKind: {}, bySize: {}, bySplit: {}, bySource: {} };
    for (const r of rows) { inc(a.byLicence, r.licence); inc(a.byDomain, r.domain); inc(a.byKind, r.kind); inc(a.bySize, r.size); inc(a.bySplit, r.split); inc(a.bySource, r.src); }
    return a;
  };
  const sortObj = o => Object.fromEntries(Object.entries(o).sort((x, y) => y[1] - x[1]));
  const sortAgg = a => { for (const k of Object.keys(a)) if (typeof a[k] === 'object') a[k] = sortObj(a[k]); return a; };
  const committed = fitPairs.kept;
  const stats = {
    generated: 'deterministic from data/cache/extract (no timestamp)',
    note: 'tier=local aggregates only: running text of local sources lives in data/local (gitignored).',
    evalExcludedStrings: evalSet.size,
    pairs: {
      committed: sortAgg(agg(committed)),
      committedByFile: Object.fromEntries(written.filter(w => w[0] === pdir).map(w => [w[1], { rows: w[2], bytes: w[3] }])),
      local: sortAgg(agg(local)),
      budgetOverflowOpen: overflow.length,
    },
    docs: {
      committed: sortAgg((() => { const a = { total: fitDocs.kept.length, byLicence: {}, bySize: {}, bySplit: {}, bySource: {}, byFormat: {}, words: 0 }; for (const r of fitDocs.kept) { inc(a.byLicence, r.licence); inc(a.bySize, r.size); inc(a.bySplit, r.split); inc(a.bySource, r.src); inc(a.byFormat, r.format); a.words += r.words; } return a; })()),
      committedByFile: Object.fromEntries(written.filter(w => w[0] === ddir).map(w => [w[1], { rows: w[2], bytes: w[3] }])),
      rejected: st.docFilters, overflowToLocal: droppedDocs.length,
    },
    bytes: {
      pairsAndDocsCommitted: written.filter(w => w[0] !== ldir).reduce((a, w) => a + w[3], 0),
      budget: 40 * 1024 * 1024,
      largestFile: Math.max(...written.filter(w => w[0] !== ldir).map(w => w[3])),
    },
    filters: sortObj(st.filters),
    fixes: sortObj({ ...st.fixes, domain_inferred_from_keywords: inferredCount.n }),
    perSource: Object.fromEntries(Object.entries(st.perSource).map(([id, v]) => [id, { ...v, filters: sortObj(v.filters), fixes: sortObj(v.fixes), committed: committed.filter(r => r.src === id).length, local: v.tier === 'local' ? v.kept : 0 }])),
    excludedSources: st.excluded,
  };
  writeFileSync(join(ROOT, 'stats.json'), JSON.stringify(stats, null, 1) + '\n');
  console.log(`committed pairs: ${stats.pairs.committed.total}, local pairs: ${stats.pairs.local.total}, docs: ${stats.docs.committed.total}, bytes: ${stats.bytes.pairsAndDocsCommitted}`);
  if (argv.includes('--ui-ext')) {
    const u = await import('./lib/uiext.mjs');
    const rows = u.mine({ recs, occ, REPO });
    if (argv.includes('--write')) u.append(rows, REPO);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
