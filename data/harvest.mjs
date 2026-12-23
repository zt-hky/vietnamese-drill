#!/usr/bin/env node
// Harvest: download source files into data/cache/ and extract raw aligned pairs.
//   node data/harvest.mjs [--only id,id] [--offline] [--refresh] [--plan]
// Idempotent: files already in cache/ are never downloaded again; extraction always reruns from cache.
// No dependencies. GitHub trees via `gh api` when available, else the unauthenticated REST API.
import { readFileSync, writeFileSync, mkdirSync, existsSync, createWriteStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as P from './lib/parse.mjs';
import { custom } from './lib/custom.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CACHE = join(ROOT, 'cache');
const argv = process.argv.slice(2);
const flag = n => argv.includes(`--${n}`);
const only = (argv.find(a => a.startsWith('--only=')) || '').slice(7) || (argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : '');
const ONLY = only ? new Set(only.split(',')) : null;
const OFFLINE = flag('offline'), REFRESH = flag('refresh'), PLAN = flag('plan');
const cfg = JSON.parse(readFileSync(join(ROOT, 'sources.json'), 'utf8'));

const slug = repo => repo.replace('/', '__');
const ensure = p => mkdirSync(dirname(p), { recursive: true });
const readJson = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : d);
const writeJson = (p, o) => { ensure(p); writeFileSync(p, JSON.stringify(o)); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function http(url, opts = {}) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'vietnamese-drill-harvest (https://github.com/zt-hky/vietnamese-drill)', ...(opts.headers || {}) }, redirect: 'follow' });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue; }
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r;
    } catch (e) { if (i === 3) throw e; await sleep(1000 * (i + 1)); }
  }
  return null;
}
function gh(path) {
  try { return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'pipe'] })); } catch { return null; }
}
async function ghApi(path) {
  const j = gh(path);
  if (j) return j;
  const r = await http(`https://api.github.com/${path}`, { headers: { accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) } });
  return r ? r.json() : null;
}

async function getTree(repo) {
  const f = join(CACHE, 'trees', `${slug(repo)}.json`);
  const have = readJson(f);
  if (have && !REFRESH) return have;
  if (OFFLINE) return null;
  const c = await ghApi(`repos/${repo}/commits/HEAD`);
  if (!c) return null;
  const t = await ghApi(`repos/${repo}/git/trees/${c.sha}?recursive=1`);
  if (!t) return null;
  if (t.truncated) console.warn(`  ! tree truncated for ${repo}`);
  const out = { repo, sha: c.sha, date: c.commit?.committer?.date, paths: t.tree.filter(x => x.type === 'blob').map(x => x.path) };
  writeJson(f, out);
  return out;
}

async function fetchRaw(tree, path) {
  const f = join(CACHE, 'raw', slug(tree.repo), path);
  if (existsSync(f)) return readFileSync(f, 'utf8');
  if (OFFLINE) return null;
  const url = `https://raw.githubusercontent.com/${tree.repo}/${tree.sha}/${path.split('/').map(encodeURIComponent).join('/')}`;
  const r = await http(url);
  if (!r) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  ensure(f); writeFileSync(f, buf);
  return buf.toString('utf8');
}
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k], k); } catch (e) { console.warn(`  ! ${e.message}`); } } }));
}

const LIC_CAND = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENSE-DOCS.md', 'LICENCE', 'COPYING', 'COPYING.txt', 'MIT-LICENSE.txt', 'license.txt', 'NOTICE'];
async function verifyLicence(s, tree) {
  if (s.licence === 'NONE') {
    const has = tree.paths.filter(p => !p.includes('/') && /^(licen[cs]e|copying|unlicense)/i.test(p));
    return { ok: has.length === 0, evidence: has.length ? `found ${has.join(',')}` : 'no LICENSE/COPYING file in repository root' };
  }
  const roots = tree.paths.filter(p => !p.includes('/') && /^(licen[cs]e|copying|notice)/i.test(p));
  const names = [s.licenceFile, ...LIC_CAND, ...roots].filter(Boolean).filter(n => tree.paths.includes(n));
  const re = new RegExp(s.licenceRe, 'i');
  for (const n of new Set(names)) {
    const t = await fetchRaw(tree, n);
    if (t && re.test(t)) return { ok: true, evidence: `${n}@${tree.sha.slice(0, 10)} matches /${s.licenceRe.slice(0, 60)}/` };
  }
  return { ok: false, evidence: `no licence file matched /${s.licenceRe}/ (tried ${[...new Set(names)].join(',') || 'none found'})` };
}

// ---- extraction -----
const EXT = { ftl: 'ftl', properties: 'properties', json: 'json', xml: 'android', po: 'po', xlf: 'xlf', ts: 'ts-object', yml: 'yaml', yaml: 'yaml', strings: 'strings' };
function monoParse(fmt, text, file) {
  switch (fmt) {
    case 'ftl': return P.parseFtl(text);
    case 'properties': return P.parseProperties(text);
    case 'json': return P.parseJson(text);
    case 'json-id-array': return P.parseJsonIdArray(text);
    case 'android': return P.parseAndroid(text);
    case 'yaml': return P.parseYaml(text);
    case 'strings': return P.parseStrings(text);
    case 'ts-object': return P.parseTsObject(text);
    default: throw new Error(`no mono parser for ${fmt} (${file})`);
  }
}
const PAIR_FORMATS = new Set(['po', 'qt-ts', 'xlf', 'json-en-key', 'organicmaps']);
function pairParse(fmt, text) {
  switch (fmt) {
    case 'po': return P.parsePo(text);
    case 'qt-ts': return P.parseQtTs(text);
    case 'xlf': return P.parseXlf(text);
    case 'json-en-key': return P.parseJsonEnKey(text);
    case 'organicmaps': return P.parseOrganicMaps(text);
  }
}

const mdInline = s => s
  .replace(/\{\{[<%]\s*glossary_tooltip\s+text="([^"]+)"[^}]*[>%]\}\}/g, '$1')
  .replace(/\{\{[<%][^}]*[>%]\}\}/g, '')
  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
  .replace(/<\/?(?:a|b|i|em|strong|br|span|sup|sub|code|p|div)\b[^>]*>/gi, '')
  .replace(/\{#[^}]*\}|\{\/\*.*?\*\/\}/g, '')
  .replace(/(\*\*|__)(.+?)\1/g, '$2')
  .replace(/(?<![\w*])\*(?!\s)([^*\n]+?)\*(?![\w*])/g, '$1')
  .replace(/(?<![\w_])_(?!\s)([^_\n]+?)_(?![\w_])/g, '$1')
  .replace(/\s+/g, ' ').trim();

function alignMd(enMd, viMd) {
  const a = P.stripFrontMatter(enMd), b = P.stripFrontMatter(viMd);
  const pairs = [];
  const fmGet = (fm, k) => (fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.replace(/^["']|["']$/g, '');
  for (const k of ['title', 'description']) { const e = fmGet(a.fm, k), v = fmGet(b.fm, k); if (e && v) pairs.push({ en: e, vi: v, mdType: 'fm' }); }
  const A = P.mdBlocks(a.body), B = P.mdBlocks(b.body);
  if (A.length !== B.length) return { pairs, aligned: false, reason: 'blockcount' };
  let bad = 0;
  const ta = A.map(P.mdType), tb = B.map(P.mdType);
  for (let i = 0; i < A.length; i++) if (ta[i] !== tb[i]) bad++;
  if (bad > Math.max(1, A.length * 0.1)) return { pairs, aligned: false, reason: 'typemismatch' };
  const docEn = [], docVi = [];
  for (let i = 0; i < A.length; i++) {
    if (ta[i] !== tb[i]) continue;
    const t = ta[i];
    if (t === 'h') {
      const e = mdInline(A[i].replace(/^#{1,6}\s+/, '')), v = mdInline(B[i].replace(/^#{1,6}\s+/, ''));
      if (e && v) { pairs.push({ en: e, vi: v, mdType: 'h' }); docEn.push(e); docVi.push(v); }
    } else if (t === 'p' || t === 'quote') {
      const e = mdInline(A[i].replace(/^\s*>\s?/gm, '')), v = mdInline(B[i].replace(/^\s*>\s?/gm, ''));
      if (e && v) { pairs.push({ en: e, vi: v, mdType: 'p' }); docEn.push(e); docVi.push(v); }
    } else if (t === 'list') {
      const ia = A[i].split(/\n(?=\s*(?:[-*+]|\d+[.)])\s)/), ib = B[i].split(/\n(?=\s*(?:[-*+]|\d+[.)])\s)/);
      if (ia.length !== ib.length) continue;
      for (let j = 0; j < ia.length; j++) {
        const e = mdInline(ia[j].replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')), v = mdInline(ib[j].replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ''));
        if (e && v) { pairs.push({ en: e, vi: v, mdType: 'li' }); docEn.push(e); docVi.push(v); }
      }
    }
  }
  return { pairs, aligned: true, docEn: docEn.join('\n\n'), docVi: docVi.join('\n\n') };
}

const docUrl = (s, file) => {
  const base = s.docUrl;
  if (s.id === 'k8s-docs') return base.replace(/docs\/$/, '') + file.replace(/^content\/vi\//, '').replace(/\/?(_index|index)\.md$/, '/').replace(/\.md$/, '/');
  if (s.id === 'react-docs') return base + file.replace(/^src\/content\//, '').replace(/\/?index\.md$/, '').replace(/\.md$/, '');
  if (s.id === 'vue-docs') return base + file.replace(/^src\//, '').replace(/\/?index\.md$/, '/').replace(/\.md$/, '.html');
  return base + file;
};

async function harvestGithub(s) {
  const tree = await getTree(s.repo);
  if (!tree) { console.warn(`  ! no tree for ${s.repo}`); return { error: 'tree-unavailable' }; }
  const enTree = s.enRepo ? await getTree(s.enRepo) : tree;
  if (!enTree) return { error: 'en-tree-unavailable' };
  const perFile = s.licenceFile === '@file';
  const lic = perFile ? { ok: true, evidence: 'checked per file header' } : await verifyLicence(s, tree);
  const meta = { id: s.id, repo: s.repo, commit: tree.sha, commitDate: tree.date, enRepo: s.enRepo, enCommit: s.enRepo ? enTree.sha : undefined, licence: s.licence, licenceVerified: lic.ok, licenceEvidence: lic.evidence, files: 0, missingEn: 0 };
  if (!lic.ok) { console.warn(`  ! licence NOT verified for ${s.id}: ${lic.evidence}`); return { meta }; }
  const jobs = [];
  for (const r of s.paths) {
    const re = new RegExp(r.vi);
    for (const p of tree.paths) {
      const m = p.match(re);
      if (!m) continue;
      let en = null;
      if (Array.isArray(r.en)) en = r.en; else if (r.en) en = r.en.replace(/\$(\d)/g, (_, n) => m[+n] ?? '');
      let domain = r.domain;
      if (r.odooModules) { const mod = p.split('/')[1]; domain = r.odooModules.find(([rx]) => new RegExp(rx).test(mod))[1]; }
      jobs.push({ vi: p, en, domain, format: r.format || s.format, enFormat: r.enFormat });
    }
  }
  meta.matched = jobs.length;
  if (perFile) meta.licenceVerified = false;
  if (PLAN) return { meta };
  await pool(jobs, 12, async j => {
    j.viText = await fetchRaw(tree, j.vi);
    if (Array.isArray(j.en)) j.enTexts = await Promise.all(j.en.filter(p => enTree.paths.includes(p)).map(p => fetchRaw(enTree, p)));
    else if (j.en) j.enText = enTree.paths.includes(j.en) ? await fetchRaw(enTree, j.en) : null;
  });
  const out = [], docs = [];
  const stats = { aligned: 0, misaligned: 0 };
  for (const j of jobs) {
    if (!j.viText) continue;
    let fmt = j.format;
    if (fmt === 'auto') fmt = EXT[j.vi.split('.').pop()] || 'json';
    if (perFile) {
      if (!new RegExp(s.licenceRe, 'i').test(j.viText.slice(0, 4000))) { meta.licenceFileMisses = (meta.licenceFileMisses || 0) + 1; continue; }
      meta.licenceVerified = true; meta.licenceEvidence = `Apache-2.0 header in each strings.xml (${s.licenceRe}); files without header skipped`;
    }
    meta.files++;
    try {
      if (fmt === 'md') {
        const { body, fm } = P.stripFrontMatter(j.viText);
        const title = (fm.match(/^title:\s*(.+)$/m) || body.match(/^#\s+(.+)$/m) || [])[1]?.replace(/^["']|["']$/g, '').replace(/\{[#/].*$/, '').trim() || j.vi;
        if (s.docs) docs.push({ file: j.vi, title, vi: body.trim(), url: docUrl(s, j.vi), format: 'markdown' });
        if (!j.enText) { meta.missingEn++; continue; }
        const al = alignMd(j.enText, j.viText);
        if (!al.aligned) stats.misaligned++; else stats.aligned++;
        for (const p of al.pairs) out.push({ ...p, domain: j.domain, file: j.vi, kind: p.mdType === 'h' || p.mdType === 'fm' ? 'ui' : undefined, md: true });
        if (al.aligned && al.docVi.split(/\s+/).length >= 30) out.push({ en: al.docEn, vi: al.docVi, domain: j.domain, file: j.vi, kind: 'doc', md: true });
        continue;
      }
      if (PAIR_FORMATS.has(fmt)) {
        for (const p of pairParse(fmt, j.viText)) out.push({ en: p.en, vi: p.vi, key: p.key || undefined, domain: j.domain, file: j.vi });
        continue;
      }
      if (!j.enText && !j.enTexts?.length) { meta.missingEn++; continue; }
      const v = unwrapLocale(monoParse(fmt, j.viText, j.vi));
      const e = j.enTexts ? new Map(j.enTexts.flatMap(t => [...unwrapLocale(monoParse(fmt, t, j.vi))])) : unwrapLocale(monoParse(j.enFormat || fmt, j.enText, j.en));
      for (const [k, vi] of v) { const en = e.get(k); if (en !== undefined && !k.startsWith('@')) out.push({ en, vi, key: k, domain: j.domain, file: j.vi }); }
    } catch (e) { console.warn(`  ! parse ${j.vi}: ${e.message}`); }
  }
  meta.pairs = out.length; meta.docs = docs.length; meta.md = stats;
  return { meta, out, docs };
}

// yaml files wrap everything in a top-level locale key (vi: / en:)
function unwrapLocale(m) {
  const tops = new Set([...m.keys()].map(k => k.split('.')[0]));
  if (tops.size !== 1) return m;
  const t = [...tops][0];
  if (!/^[a-z]{2,3}(?:[-_][A-Za-z]+)?$/.test(t)) return m;
  return new Map([...m].map(([k, v]) => [k.slice(t.length + 1), v]));
}
const writeJsonl = (f, rows) => { ensure(f); writeFileSync(f, rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '')); };

async function main() {
  mkdirSync(join(CACHE, 'extract'), { recursive: true });
  for (const s of cfg.sources) {
    if (ONLY && !ONLY.has(s.id)) continue;
    process.stdout.write(`${s.id} (${s.tier}, ${s.licence}) ... `);
    let res;
    try {
      res = s.repo && !s.custom ? await harvestGithub(s) : await custom(s, { CACHE, http, OFFLINE, PLAN, ensure, pool, readJson, writeJson, P });
    } catch (e) { console.log(`FAILED ${e.message}`); res = { error: e.message }; }
    if (!res) { console.log('skipped'); continue; }
    if (res.error) { console.log(`error: ${res.error}`); writeJson(join(CACHE, 'extract', `${s.id}.meta.json`), { id: s.id, error: res.error }); continue; }
    writeJson(join(CACHE, 'extract', `${s.id}.meta.json`), res.meta);
    if (res.out) writeJsonl(join(CACHE, 'extract', `${s.id}.jsonl`), res.out);
    if (res.docs) writeJsonl(join(CACHE, 'extract', `${s.id}.docs.jsonl`), res.docs);
    console.log(`${res.meta.matched ?? '-'} files, ${res.out?.length ?? 0} raw pairs, ${res.docs?.length ?? 0} docs${res.meta.licenceVerified === false ? ' [LICENCE NOT VERIFIED]' : ''}`);
  }
}
main().catch(e => { console.error(e); process.exit(1); });
