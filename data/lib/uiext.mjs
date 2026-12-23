// Consensus mining for skills/vietnamese/glossary/ui-ext.tsv.
// Rule: 1-4 word UI labels; same translation in >= 70% of occurrences; and either >= 2 independent sources or >= 3 occurrences;
// not already an alias in core, ui-ext or any domain pack; no brands, placeholders or digits. Idempotent: rows already present are skipped.
import { readFileSync, readdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BRANDS = new Set(`android firefox mozilla google facebook meta gitlab github odoo nextcloud godot wikipedia wikimedia bitcoin ethereum microsoft apple ios iphone ipad macos windows linux ubuntu kde gnome chrome chromium mastodon signal telegram whatsapp twitter youtube discord slack zulip jitsi keycloak thunderbird pocket syncthing wordpress woocommerce frappe erpnext discourse lichess plane immich jellyfin tandoor mealie directus outline strapi medusa saleor chatwoot rocket rocketchat mattermost moodle kolibri openmrs dhis2 openstreetmap osm osmand blockly pdf.js ghost payload hoppscotch sylius solidus authelia pretix gnucash electrum bluewallet ledger trezor paypal visa mastercard stripe zalo momo shopee lazada tiktok instagram linkedin amazon netflix spotify uber grab vietnam hanoi saigon`.split(/\s+/));
const STOP = new Set('a an the of to in on at by for or and is are be it its as'.split(' '));

export function mine({ recs, occ, REPO }) {
  const GL = join(REPO, 'skills/vietnamese/glossary');
  const have = new Set();
  const addAliases = f => {
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.startsWith('#') || line.startsWith('en\t')) continue;
      for (const a of line.split('\t')[0].split(';')) have.add(a.trim().toLowerCase());
    }
  };
  addAliases(join(GL, 'core.tsv')); addAliases(join(GL, 'ui-ext.tsv'));
  for (const f of readdirSync(join(GL, 'domains'))) addAliases(join(GL, 'domains', f));
  // Read by a model and rejected as wrong, odd or too narrow; do not mine them again.
  for (const l of readFileSync(join(REPO, 'data/lib/ui-ext-rejected.txt'), 'utf8').split('\n')) if (l) have.add(l);
  const sing = k => (k.endsWith('s') && k.length > 3 ? k.slice(0, -1) : k);

  const rows = [];
  const drop = {};
  const d = (r) => { drop[r] = (drop[r] || 0) + 1; };
  for (const [key, vm] of occ) {
    if (have.has(key) || have.has(sing(key))) { d('already_present'); continue; }
    const toks = key.split(' ');
    if (toks.length > 4 || toks.length < 1) continue;
    if (toks.some(t => BRANDS.has(t))) { d('brand'); continue; }
    if (toks.length === 1 && STOP.has(key)) { d('stopword'); continue; }
    let total = 0; const srcKeys = new Set();
    for (const v of vm.values()) { total += v.n; for (const k of v.keys) srcKeys.add(k); }
    const ranked = [...vm.entries()].sort((a, b) => b[1].n - a[1].n);
    const [topK, top] = ranked[0];
    if (top.n / total < 0.7) { d('no_consensus'); continue; }
    if (!(srcKeys.size >= 2 || total >= 3)) { d('too_few'); continue; }
    if (top.keys.size < 1) continue;
    if ([...srcKeys].every(k => k === 'WIKI')) { d('wiki_only'); continue; }
    // surface form
    const innerCaps = t => t.split(' ').slice(1).some(w => /^\p{Lu}\p{Ll}/u.test(w));
    const cands = [...top.surface.entries()].filter(([t]) => !innerCaps(t)).sort((a, b) => b[1] - a[1]);
    if (!cands.length) { d('inner_caps'); continue; }
    const surf = cands[0][0];
    let vi = surf.replace(/[:.…!?]+$/u, '').replace(/\.\.\.$/, '').trim();
    if (!vi) continue;
    vi = vi[0].toUpperCase() + vi.slice(1);
    if (/[{}<>%$\d()\[\]\/&|]/.test(vi) || vi.split(' ').length > 8) { d('vi_shape'); continue; }
    if (vi.toLowerCase() === key) { d('vi_eq_en'); continue; }
    const alts = ranked.slice(1).filter(([, v]) => v.n >= 2).slice(0, 2).map(([k, v]) => { const s = [...v.surface.entries()].sort((a, b) => b[1] - a[1])[0][0].replace(/[:.…!?]+$/u, '').trim(); return s[0].toUpperCase() + s.slice(1); }).filter(a => a.toLowerCase() !== vi.toLowerCase());
    rows.push({ en: key, vi, alt: alts.join(';'), src: [...srcKeys].sort().join(','), n: total });
  }
  rows.sort((a, b) => (a.en < b.en ? -1 : 1));
  const out = rows.map(r => `${r.en}\t${r.vi}\t${r.alt}\t\tui\tw\t${r.src}\t`).join('\n');
  writeFileSync(join(REPO, 'data/cache/ui-ext-candidates.tsv'), 'en\tvi\talt\tavoid\tcat\tmatch\tsrc\tnote\n' + out + '\n');
  console.log(`ui-ext candidates: ${rows.length}`, JSON.stringify(drop));
  return rows;
}

export function append(rows, REPO) {
  const f = join(REPO, 'skills/vietnamese/glossary/ui-ext.tsv');
  const txt = readFileSync(f, 'utf8');
  const lines = rows.map(r => `${r.en}\t${r.vi}\t${r.alt}\t\tui\tw\t${r.src}\t`);
  appendFileSync(f, (txt.endsWith('\n') ? '' : '\n') + lines.join('\n') + '\n');
  console.log(`appended ${lines.length} rows to ui-ext.tsv`);
}
