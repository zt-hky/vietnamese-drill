// Format parsers for the harvest. Each mono parser returns Map<key, string>.
// Pair-in-file parsers (po, ts, xlf, json-en-key, organicmaps, md blocks) return [{key,en,vi}].
// Zero dependencies.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
export const xmlDecode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
  }
  return ENT[e.toLowerCase()] ?? m;
});

// ---------- gettext .po ----------
function poUnq(s) {
  return s.replace(/\\(n|t|r|"|\\)/g, (_, c) => ({ n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\' })[c]);
}
export function parsePo(text) {
  const out = [];
  let cur = null, field = null;
  const flush = () => {
    if (cur && cur.msgid && cur.msgstr && !cur.fuzzy && !cur.obsolete) {
      out.push({ key: cur.ctx ? `${cur.ctx}|${cur.msgid}` : null, en: cur.msgid, vi: cur.msgstr, ref: cur.ref });
    }
    cur = null; field = null;
  };
  const start = () => (cur ||= { ctx: '', msgid: '', msgstr: '', plural: false, fuzzy: false, obsolete: false, ref: '' });
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith('#~')) { start().obsolete = true; continue; }
    if (line.startsWith('#,')) { if (cur && (cur.msgid || cur.msgstr)) flush(); start(); if (/\bfuzzy\b/.test(line)) cur.fuzzy = true; continue; }
    if (line.startsWith('#:')) { if (cur && cur.msgstr) flush(); start(); cur.ref = line.slice(2).trim().split(/\s+/)[0] || ''; continue; }
    if (line.startsWith('#')) { if (cur && cur.msgstr) flush(); start(); continue; }
    let m;
    if ((m = line.match(/^msgctxt\s+"(.*)"$/))) { if (cur && cur.msgstr) flush(); start().ctx = poUnq(m[1]); field = 'ctx'; }
    else if ((m = line.match(/^msgid\s+"(.*)"$/))) { if (cur && cur.msgstr) flush(); start().msgid = poUnq(m[1]); field = 'msgid'; }
    else if ((m = line.match(/^msgid_plural\s+"(.*)"$/))) { start().plural = true; field = 'pl'; }
    else if ((m = line.match(/^msgstr(?:\[(\d+)\])?\s+"(.*)"$/))) {
      start();
      const idx = m[1] === undefined ? 0 : +m[1];
      // vi has one plural form: take msgstr[0] and the plural msgid is ignored (en = singular msgid).
      if (idx === 0) { cur.msgstr = poUnq(m[2]); field = 'msgstr'; } else field = 'skip';
    } else if ((m = line.match(/^"(.*)"$/))) {
      if (field === 'msgid') cur.msgid += poUnq(m[1]);
      else if (field === 'msgstr') cur.msgstr += poUnq(m[1]);
      else if (field === 'ctx') cur.ctx += poUnq(m[1]);
    }
  }
  flush();
  return out;
}

// ---------- JSON ----------
export function flattenJson(obj, prefix = '', out = new Map()) {
  if (typeof obj === 'string') { out.set(prefix, obj); return out; }
  if (Array.isArray(obj)) { obj.forEach((v, i) => flattenJson(v, `${prefix}[${i}]`, out)); return out; }
  if (obj && typeof obj === 'object') {
    // saleor/lingui style {context,string}; i18next plural leaves handled by key suffix
    if (typeof obj.string === 'string' && Object.keys(obj).every(k => k === 'string' || k === 'context')) { out.set(prefix, obj.string); return out; }
    for (const [k, v] of Object.entries(obj)) {
      if (k === '$schema') continue;
      flattenJson(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}
export const parseJson = text => {
  let o = JSON.parse(text.replace(/^\uFEFF/, ''));
  const ks = o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o) : [];
  if (ks.length === 1 && /^[a-z]{2,3}(?:[-_][A-Za-z]+)?$/.test(ks[0]) && typeof o[ks[0]] === 'object') o = o[ks[0]];
  return flattenJson(o);
};
// {"translations": {"English": "vi"}} (nextcloud) or {"English": "vi"} (syncthing) -> pairs
export function parseJsonEnKey(text) {
  let o = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (o.translations && typeof o.translations === 'object') o = o.translations;
  const out = [];
  for (const [k, v] of Object.entries(o)) {
    const vi = Array.isArray(v) ? v[0] : v;
    if (typeof vi === 'string') out.push({ key: null, en: k, vi });
  }
  return out;
}
// Mattermost: [{id, translation}] where translation is a string or {one, other}
export function parseJsonIdArray(text) {
  const out = new Map();
  for (const e of JSON.parse(text)) {
    const t = e.translation;
    if (typeof t === 'string') out.set(e.id, t);
    else if (t && typeof t === 'object' && typeof t.other === 'string') out.set(e.id, t.other);
  }
  return out;
}

// ---------- Android strings.xml ----------
function androidVal(s) {
  s = s.trim();
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = s.replace(/<\/?xliff:g[^>]*>/g, '');
  s = xmlDecode(s);
  if (/^".*"$/s.test(s)) s = s.slice(1, -1);
  s = s.replace(/\\(u[0-9a-fA-F]{4}|n|t|'|"|@|\?|\\)/g, (_, c) => (c[0] === 'u' ? String.fromCharCode(parseInt(c.slice(1), 16)) : ({ n: '\n', t: ' ', "'": "'", '"': '"', '@': '@', '?': '?', '\\': '\\' })[c]));
  return s;
}
export function parseAndroid(text) {
  const out = new Map();
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of text.matchAll(/<string\s+([^>]*?)(\/)?>(?:([\s\S]*?)<\/string>)?/g)) {
    if (m[2]) continue;
    if (/translatable\s*=\s*"false"/.test(m[1])) continue;
    const name = (m[1].match(/name\s*=\s*"([^"]+)"/) || [])[1];
    if (name && m[3] !== undefined) out.set(name, androidVal(m[3]));
  }
  for (const m of text.matchAll(/<plurals\s+([^>]*?)>([\s\S]*?)<\/plurals>/g)) {
    if (/translatable\s*=\s*"false"/.test(m[1])) continue;
    const name = (m[1].match(/name\s*=\s*"([^"]+)"/) || [])[1];
    const it = m[2].match(/<item\s+quantity\s*=\s*"other"\s*>([\s\S]*?)<\/item>/);
    if (name && it) out.set(`${name}#other`, androidVal(it[1]));
  }
  return out;
}

// ---------- .properties ----------
export function parseProperties(text) {
  const out = new Map();
  const lines = text.replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i];
    if (/^\s*[#!]/.test(l) || !l.trim()) continue;
    while (/(^|[^\\])(\\\\)*\\$/.test(l) && i + 1 < lines.length) l = l.slice(0, -1) + lines[++i].replace(/^\s+/, '');
    const m = l.match(/^\s*((?:\\.|[^=:\s\\])+)\s*[=:]?\s*(.*)$/);
    if (!m) continue;
    const v = m[2].replace(/\\(u[0-9a-fA-F]{4}|n|t|r|.)/g, (_, c) => (c[0] === 'u' && c.length === 5 ? String.fromCharCode(parseInt(c.slice(1), 16)) : ({ n: '\n', t: ' ', r: '' })[c] ?? c));
    out.set(m[1], v);
  }
  return out;
}

// ---------- Fluent .ftl ----------
export function parseFtl(text) {
  const out = new Map();
  let id = null, attr = null, buf = [];
  const commit = () => {
    if (id !== null) {
      const v = buf.join(' ').replace(/\s+/g, ' ').trim();
      if (v && !/->/.test(v)) out.set(attr ? `${id}.${attr}` : id, v);
    }
    buf = [];
  };
  for (const l of text.replace(/\r/g, '').split('\n')) {
    let m;
    if (/^#/.test(l)) { commit(); id = null; attr = null; continue; }
    if ((m = l.match(/^(-?[A-Za-z][\w-]*)\s*=\s?(.*)$/))) {
      commit(); attr = null;
      if (m[1][0] === '-') { id = null; continue; }
      id = m[1]; buf = m[2] ? [m[2]] : [];
    } else if (id !== null && (m = l.match(/^\s+\.([A-Za-z][\w-]*)\s*=\s?(.*)$/))) {
      commit(); attr = m[1]; buf = m[2] ? [m[2]] : [];
    } else if (id !== null && /^\s+\S/.test(l)) buf.push(l.trim());
    else if (!l.trim()) continue;
    else { commit(); id = null; attr = null; }
  }
  commit();
  return out;
}

// ---------- Qt .ts ----------
export function parseQtTs(text) {
  const out = [];
  for (const m of text.matchAll(/<message\b[^>]*>([\s\S]*?)<\/message>/g)) {
    const b = m[1];
    const src = (b.match(/<source>([\s\S]*?)<\/source>/) || [])[1];
    const tr = b.match(/<translation([^>]*)>([\s\S]*?)<\/translation>/);
    if (!src || !tr) continue;
    if (/type\s*=\s*"(unfinished|vanished|obsolete)"/.test(tr[1])) continue;
    let v = tr[2];
    const nf = v.match(/<numerusform>([\s\S]*?)<\/numerusform>/);
    if (nf) v = nf[1];
    out.push({ key: null, en: xmlDecode(src), vi: xmlDecode(v) });
  }
  return out;
}

// ---------- XLIFF 1.2 / 2.0 ----------
export function parseXlf(text) {
  const out = [];
  for (const m of text.matchAll(/<(?:trans-unit|unit)\b[^>]*>([\s\S]*?)<\/(?:trans-unit|unit)>/g)) {
    const b = m[1];
    const s = (b.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1];
    const t = b.match(/<target([^>]*)>([\s\S]*?)<\/target>/);
    if (!s || !t) continue;
    if (/state\s*=\s*"(needs|new|initial|translated-unreviewed)/.test(t[1]) && /needs/.test(t[1])) continue;
    out.push({ key: null, en: xmlDecode(s), vi: xmlDecode(t[2]) });
  }
  return out;
}

// ---------- YAML (i18n subset) ----------
function yamlScalar(v) {
  v = v.trim();
  if (v.startsWith('"')) { const m = v.match(/^"((?:\\.|[^"\\])*)"/); return m ? m[1].replace(/\\(u[0-9a-fA-F]{4}|n|t|r|.)/g, (_, c) => (c[0] === 'u' && c.length === 5 ? String.fromCharCode(parseInt(c.slice(1), 16)) : ({ n: '\n', t: ' ', r: '' })[c] ?? c)) : null; }
  if (v.startsWith("'")) { const m = v.match(/^'((?:''|[^'])*)'/); return m ? m[1].replace(/''/g, "'") : null; }
  v = v.replace(/\s+#.*$/, '');
  return v;
}
export function parseYaml(text) {
  const out = new Map();
  const lines = text.replace(/\r/g, '').split('\n');
  const stack = []; // {indent, key}
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || /^\s*#/.test(l) || l.startsWith('---')) continue;
    const m = l.match(/^(\s*)(?:- )?("[^"]+"|'[^']+'|[^\s:#][^:]*?)\s*:(?:\s+(.*)|\s*)$/);
    if (!m) {
      const lm = l.match(/^(\s*)- (.+)$/);
      if (lm && stack.length) {
        const key = stack.map(s => s.key).join('.');
        const idx = [...out.keys()].filter(k => k.startsWith(`${key}[`)).length;
        const v = yamlScalar(lm[2]);
        if (v) out.set(`${key}[${idx}]`, v);
      }
      continue;
    }
    const indent = m[1].length;
    const key = m[2].replace(/^["']|["']$/g, '');
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const rest = m[3];
    if (rest === undefined || rest === '' || rest.startsWith('#')) { stack.push({ indent, key }); continue; }
    const path = [...stack.map(s => s.key), key].join('.');
    if (/^[|>][+-]?\d*$/.test(rest.trim())) {
      const fold = rest.trim()[0] === '>';
      const parts = [];
      let bi = null;
      while (i + 1 < lines.length) {
        const n = lines[i + 1];
        if (n.trim() === '') { parts.push(''); i++; continue; }
        const ind = n.match(/^\s*/)[0].length;
        if (bi === null) bi = ind;
        if (ind < bi || ind <= indent) break;
        parts.push(n.slice(bi)); i++;
      }
      while (parts.length && parts[parts.length - 1] === '') parts.pop();
      out.set(path, parts.join(fold ? ' ' : '\n').trim());
      continue;
    }
    let val = rest;
    // multi-line plain/quoted scalars
    if ((val.startsWith('"') && !/^"((?:\\.|[^"\\])*)"/.test(val)) || (val.startsWith("'") && !/^'((?:''|[^'])*)'/.test(val))) {
      let j = i + 1;
      while (j < lines.length && j < i + 40) { val += ' ' + lines[j].trim(); j++; if (yamlScalar(val) !== null) break; }
      i = j - 1;
    } else if (!val.startsWith('"') && !val.startsWith("'") && !/^[\[{]/.test(val)) {
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]) && lines[i + 1].match(/^\s*/)[0].length > indent && !/^\s*[^\s:]+:(\s|$)/.test(lines[i + 1]) && !/^\s*- /.test(lines[i + 1])) val += ' ' + lines[++i].trim();
    }
    if (/^[\[{]/.test(val) || val === '~' || val === 'null') continue;
    const s = yamlScalar(val);
    if (s) out.set(path, s);
  }
  return out;
}

// ---------- iOS .strings ----------
export function parseStrings(text) {
  const out = new Map();
  text = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const m of text.matchAll(/"((?:\\.|[^"\\])*)"\s*=\s*"((?:\\.|[^"\\])*)"\s*;/g)) {
    const u = s => s.replace(/\\(n|t|"|\\|U[0-9a-fA-F]{4})/g, (_, c) => (c[0] === 'U' ? String.fromCharCode(parseInt(c.slice(1), 16)) : ({ n: '\n', t: ' ', '"': '"', '\\': '\\' })[c]));
    out.set(u(m[1]), u(m[2]));
  }
  return out;
}

// ---------- TS/JS locale objects (ant-design, element-plus, mui) ----------
export function parseTsObject(text) {
  const out = new Map();
  const stack = [];
  for (const raw of text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')) {
    const l = raw.replace(/^\s+/, '');
    if (!l || l.startsWith('//')) continue;
    let m;
    if ((m = l.match(/^['"]?([\w.\-$ ]+?)['"]?\s*:\s*\{\s*(\},?)?$/))) { if (!m[2]) stack.push(m[1]); continue; }
    if ((m = l.match(/^['"]?([\w.\-$ ]+?)['"]?\s*:\s*(['"`])((?:\\.|(?!\2).)*)\2\s*,?\s*(?:\/\/.*)?$/))) {
      out.set([...stack, m[1]].join('.'), m[3].replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n'));
      continue;
    }
    if (/^\}/.test(l)) stack.pop();
  }
  return out;
}

// ---------- Organic Maps strings.txt ----------
export function parseOrganicMaps(text) {
  const out = [];
  let key = null, en = null, vi = null;
  const flush = () => { if (key && en && vi) out.push({ key, en, vi }); key = en = vi = null; };
  for (const l of text.split(/\r?\n/)) {
    let m;
    if ((m = l.match(/^\s*\[([^\]]+)\]\s*$/))) { flush(); key = m[1]; }
    else if ((m = l.match(/^\s*en\s*=\s*(.*)$/))) en = m[1].trim();
    else if ((m = l.match(/^\s*vi\s*=\s*(.*)$/))) vi = m[1].trim();
  }
  flush();
  return out;
}

// ---------- Markdown blocks ----------
export function stripFrontMatter(md) {
  md = md.replace(/^\uFEFF/, '');
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  return m ? { fm: m[1], body: md.slice(m[0].length) } : { fm: '', body: md };
}
export function mdBlocks(body) {
  const blocks = [];
  let cur = [], fence = null;
  const push = () => { if (cur.length) { blocks.push(cur.join('\n')); cur = []; } };
  for (const l of body.replace(/\r/g, '').split('\n')) {
    const f = l.match(/^\s*(`{3,}|~{3,})/);
    if (fence) { cur.push(l); if (f && f[1][0] === fence[0] && f[1].length >= fence.length) { fence = null; push(); } continue; }
    if (f) { push(); fence = f[1]; cur.push(l); continue; }
    if (!l.trim()) { push(); continue; }
    cur.push(l);
  }
  push();
  return blocks;
}
export function mdType(b) {
  if (/^\s*(`{3,}|~{3,})/.test(b)) return 'code';
  if (/^#{1,6}\s/.test(b)) return 'h';
  if (/^\s*\|.*\|\s*$/m.test(b) && /^\s*\|?\s*:?-{2,}/m.test(b)) return 'table';
  if (/^\s*([-*+]|\d+[.)])\s/.test(b)) return 'list';
  if (/^\s*(\{\{[<%]|<\/?[A-Za-z]|import |export |\{\/\*)/.test(b)) return 'raw';
  if (/^\s*>/.test(b)) return 'quote';
  return 'p';
}
