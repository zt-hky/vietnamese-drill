// Non-GitHub sources: OPUS packages (zip of aligned moses files) and MediaWiki APIs (Wikisource / Wikipedia documents).
// Each handler returns { meta, out?, docs? } like harvestGithub in ../harvest.mjs.
import { existsSync, writeFileSync, renameSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readZip } from './zip.mjs';

const UA = 'vietnamese-drill-harvest/1.0 (https://github.com/zt-hky/vietnamese-drill)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const h32 = s => parseInt(createHash('sha1').update(s).digest('hex').slice(0, 8), 16);

function* lines(buf) {
  let p = 0;
  while (p < buf.length) {
    let q = buf.indexOf(10, p);
    if (q < 0) q = buf.length;
    let e = q; if (e > p && buf[e - 1] === 13) e--;
    yield buf.toString('utf8', p, e);
    p = q + 1;
  }
}

async function download(url, dest, ctx) {
  if (existsSync(dest)) return true;
  if (ctx.OFFLINE) return false;
  const r = await ctx.http(url);
  if (!r) return false;
  ctx.ensure(dest);
  writeFileSync(`${dest}.part`, Buffer.from(await r.arrayBuffer()));
  renameSync(`${dest}.part`, dest);
  return true;
}

async function opus(s, ctx) {
  const zipPath = join(ctx.CACHE, 'opus', `${s.opusCorpus}.zip`);
  if (!(await download(s.url, zipPath, ctx))) return { error: `download failed or missing in cache: ${s.url}` };
  const z = readZip(zipPath);
  const readme = z.names.includes('README') ? z.read('README').toString('utf8') : '';
  const licLine = (readme.match(/License:\s*(.*)/i) || [])[1] || '';
  const meta = { id: s.id, url: s.url, licence: s.licence, licenceEvidence: licLine.replace(/<[^>]+>/g, '').trim() || '(no licence line in README)', licenceVerified: true, matched: 1 };
  if (s.licenceRe) {
    meta.licenceVerified = new RegExp(s.licenceRe, 'i').test(readme);
    if (!meta.licenceVerified) return { meta };
  }
  const en = z.names.find(n => /\.en$/.test(n)), vi = z.names.find(n => /\.vi$/.test(n));
  if (!en || !vi) return { error: `no .en/.vi entries in ${zipPath}: ${z.names.join(',')}` };
  const A = z.read(en), B = z.read(vi);
  const la = lines(A), lb = lines(B);
  const maxRaw = s.maxRaw || 900000;
  // first pass count lines for deterministic thinning
  let total = 0; for (let p = 0; (p = A.indexOf(10, p) + 1) > 0;) total++;
  const keepP = Math.min(1, maxRaw / Math.max(1, total));
  const out = [];
  let i = 0;
  for (;;) {
    const a = la.next(), b = lb.next();
    if (a.done || b.done) { if (a.done !== b.done) meta.lineCountMismatch = true; break; }
    i++;
    if (keepP < 1 && (h32(`${s.id}|${i}`) % 1000000) / 1000000 >= keepP) continue;
    const en1 = a.value.trim(), vi1 = b.value.trim();
    if (!en1 || !vi1 || en1.length > 1500 || vi1.length > 2500) continue;
    out.push({ en: en1, vi: vi1, domain: s.paths?.[0]?.domain || s.domains[0], key: undefined, file: `${s.opusCorpus}#${i}` });
  }
  meta.totalLines = total; meta.pairs = out.length;
  return { meta, out };
}

// ---------- MediaWiki ----------
async function wikiApi(api, params, ctx) {
  const u = `${api}?format=json&formatversion=2&${new URLSearchParams(params)}`;
  for (let i = 0; i < 4; i++) {
    const r = await ctx.http(u);
    if (r) { const j = await r.json(); if (!j.error) return j; if (/ratelimit|maxlag/i.test(j.error.code)) { await sleep(3000); continue; } return null; }
    await sleep(1500);
  }
  return null;
}
function wikitextToPlain(t) {
  t = t.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '');
  for (let i = 0; i < 6; i++) { const n = t.replace(/\{\{[^{}]*\}\}/g, ''); if (n === t) break; t = n; }
  t = t.replace(/\{\|[\s\S]*?\|\}/g, '');
  t = t.replace(/\[\[(?:File|Tập tin|Hình|Image|Category|Thể loại)[^\]]*(?:\[\[[^\]]*\]\][^\]]*)*\]\]/gi, '');
  t = t.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1').replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1').replace(/\[https?:\/\/\S+\]/g, '');
  t = t.replace(/'''?/g, '').replace(/<\/?(?:center|div|span|small|big|sup|sub|u|b|i|br|p|poem|nowiki|includeonly|noinclude|onlyinclude|pages)[^>]*>/gi, ' ');
  t = t.replace(/<[^>\n]+>/g, ' ').replace(/__[A-Z]+__/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  t = t.replace(/^=+\s*(.*?)\s*=+\s*$/gm, '$1').replace(/^[*#:;]+\s*/gm, '');
  return t.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).filter((l, i, a) => l || (a[i - 1] !== '' && i > 0)).join('\n').trim();
}

async function wiki(s, ctx) {
  const dir = join(ctx.CACHE, 'wiki');
  const cf = join(dir, `${s.id}.json`);
  const meta = { id: s.id, url: s.api, licence: s.licence, licenceVerified: true, matched: 0 };
  // licence evidence from the wiki's own rightsinfo
  let docs;
  if (existsSync(cf)) {
    const c = JSON.parse(readFileSync(cf, 'utf8'));
    docs = Array.isArray(c) ? c : c.docs;
    meta.licenceEvidence = c.evidence;
    if (!meta.licenceEvidence && !ctx.OFFLINE) {
      const ri = await wikiApi(s.api, { action: 'query', meta: 'siteinfo', siprop: 'rightsinfo' }, ctx);
      meta.licenceEvidence = `${s.api} rightsinfo: ${ri?.query?.rightsinfo?.text} ${ri?.query?.rightsinfo?.url}`;
      writeFileSync(cf, JSON.stringify({ evidence: meta.licenceEvidence, docs }));
    }
  } else {
    if (ctx.OFFLINE) return { error: 'wiki cache missing and offline' };
    const ri = await wikiApi(s.api, { action: 'query', meta: 'siteinfo', siprop: 'rightsinfo' }, ctx);
    const text = ri?.query?.rightsinfo?.text || '';
    meta.licenceEvidence = `${s.api} rightsinfo: ${text} ${ri?.query?.rightsinfo?.url || ''}`;
    if (!new RegExp(s.licenceRe, 'i').test(text + (ri?.query?.rightsinfo?.url || ''))) { meta.licenceVerified = false; return { meta }; }
    docs = [];
    if (s.mode === 'wikisource') {
      // every page whose title starts with one of the prefixes, wikitext content in batches of 40
      for (const prefix of s.prefixes) {
        let cont = {};
        for (;;) {
          const j = await wikiApi(s.api, { action: 'query', generator: 'allpages', gapprefix: prefix, gaplimit: '40', gapfilterredir: 'nonredirects', prop: 'revisions', rvprop: 'content', rvslots: 'main', ...cont }, ctx);
          if (!j) break;
          for (const p of j.query?.pages || []) {
            const wt = p.revisions?.[0]?.slots?.main?.content;
            if (wt) docs.push({ title: p.title, wikitext: wt });
          }
          if (!j.continue) break;
          cont = j.continue;
          await sleep(150);
        }
      }
    } else if (s.mode === 'category-extracts') {
      const titles = [];
      let cont = {};
      for (;;) {
        const j = await wikiApi(s.api, { action: 'query', list: 'categorymembers', cmtitle: s.category, cmlimit: '500', cmnamespace: '0', ...cont }, ctx);
        if (!j) break;
        titles.push(...j.query.categorymembers.map(m => m.title));
        if (!j.continue) break;
        cont = j.continue; await sleep(150);
      }
      for (const t of titles.slice(0, s.maxPages || 600)) {
        const j = await wikiApi(s.api, { action: 'query', prop: 'extracts', explaintext: '1', exsectionformat: 'plain', titles: t }, ctx);
        const p = j?.query?.pages?.[0];
        if (p?.extract) docs.push({ title: p.title, text: p.extract });
        await sleep(120);
      }
    }
    ctx.ensure(cf); writeFileSync(cf, JSON.stringify({ evidence: meta.licenceEvidence, docs }));
  }
  const base = s.api.replace(/\/w\/api\.php$/, '/wiki/');
  const out = [];
  const tre = s.titleRe ? new RegExp(s.titleRe) : null;
  for (const d of docs) {
    if (tre && !tre.test(d.title)) continue;
    const text = d.text ?? wikitextToPlain(d.wikitext);
    if (!text || text.split(/\s+/).length < 30) continue;
    out.push({ file: d.title, title: d.title.replace(/^.*\//, (m) => m), vi: text, url: base + encodeURIComponent(d.title.replace(/ /g, '_')), format: 'text' });
  }
  meta.matched = docs.length; meta.docs = out.length;
  meta.licenceEvidence ||= 'licence verified when fetched (rightsinfo of the wiki); offline rerun';
  return { meta, docs: out, out: [] };
}

export async function custom(s, ctx) {
  if (s.type === 'opus') return opus(s, ctx);
  if (s.type === 'wiki') return wiki(s, ctx);
  return { error: `no handler for ${s.id}` };
}
