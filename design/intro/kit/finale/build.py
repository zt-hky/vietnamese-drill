# Builds compositions/s8-many.html and compositions/s9-mark.html from the sources in this folder.
# The two scenes share tunnel.js (pasted into both), so the cut at 52.0 s draws the same frame on both sides.
#   python3 build.py           rebuild the two scenes
#   python3 build.py --cards   also re-extract cards.json from the skill's glossary first
import csv, json, os, re, sys, unicodedata

D = os.path.dirname(os.path.abspath(__file__))
INTRO = os.path.normpath(os.path.join(D, '..', '..'))
REPO = os.path.normpath(os.path.join(INTRO, '..', '..'))
OUT = os.path.join(INTRO, 'compositions')


def extract_cards():
    """One card per text kind (70), reader group (31) and industry (21): its Vietnamese name and the first sentence(s) of its good example."""
    def rows(p):
        r = [x for x in csv.reader(open(p, encoding='utf8'), delimiter='\t') if x and not x[0].startswith('#')]
        return [dict(zip(r[0], x)) for x in r[1:]]

    def pick(s):
        s = unicodedata.normalize('NFC', s.strip()).replace('**', '').replace('<order_code>', 'A1024')
        t = ''
        for x in re.findall(r'.+?(?:[.!?](?=\s|$)|$)', s):
            x = x.strip()
            if not x: continue
            t = (t + ' ' + x).strip()
            if len(t) >= 26: break
        if len(t) > 66: t = t[:64].rsplit(' ', 1)[0].rstrip(',;:') + '…'
        return t

    g = os.path.join(REPO, 'skills', 'vietnamese', 'glossary')
    out = []
    for kind, p in [('f', 'formats.tsv'), ('a', 'voices/audiences.tsv'), ('i', 'voices/industries.tsv')]:
        for r in rows(os.path.join(g, p)):
            out.append([kind, re.sub(r'\s*\(.*?\)', '', unicodedata.normalize('NFC', r['name_vi'])), pick(r['ok'])])
    json.dump(out, open(os.path.join(D, 'cards.json'), 'w', encoding='utf8'), ensure_ascii=False)


COUNTS_CSS = '''
    .@P@-cnts { position: absolute; inset: 0; transform-origin: 960px 540px; }
    .@P@-scrim { position: absolute; left: 160px; top: 120px; width: 1600px; height: 840px; background: radial-gradient(50% 50% at 50% 50%, rgba(8, 10, 60, .78) 0%, rgba(8, 10, 60, .55) 50%, rgba(8, 10, 70, 0) 100%); }
    .@P@-row { position: absolute; left: 0; top: 0; width: 1920px; height: 230px; transform-origin: 960px 115px; color: #fff; }
    .@P@-row b { position: absolute; right: 1110px; top: 0; font-size: 220px; line-height: 230px; font-weight: 800; letter-spacing: -.04em; }
    .@P@-row span { position: absolute; left: 850px; top: 0; font-size: 84px; line-height: 230px; padding-top: 34px; font-weight: 560; letter-spacing: -.02em; white-space: nowrap; }
'''
COUNTS_HTML = '''<div class="@P@-cnts" id="@P@-cnts"><div class="@P@-scrim" id="@P@-scrim"></div>
        <div class="@P@-row" id="@P@-c0" style="top: 200px"><b>70</b><span>loại văn bản</span></div>
        <div class="@P@-row" id="@P@-c1" style="top: 425px"><b>21</b><span>ngành</span></div>
        <div class="@P@-row" id="@P@-c2" style="top: 650px"><b>31</b><span>nhóm người đọc</span></div></div>'''
COUNTS_JS = '''// The three counts land on beats 49.5, 50.25, 51.0 (film time), rolling up as they arrive out of depth; s9 pulls them into the point.
        const CNT = [[49.5, 70], [50.25, 21], [51.0, 31]], cntEl = (p) => ({ box: $(p + "-counts"), wrap: $(p + "-cnts"), scrim: $(p + "-scrim"), rows: CNT.map((_, i) => $(p + "-c" + i)) });
        const cntCache = {};
        function counts(f, p) {
          const c = cntCache[p] || (cntCache[p] = cntEl(p)), eo = E("expo.out"), p3 = E("power3.in");
          c.box.style.visibility = f >= CNT[0][0] - 0.34 && f < 53.5 ? "inherit" : "hidden";
          const k = p3(clamp((f - 52.1) / 1.25));
          c.wrap.style.transform = k > 0 ? `rotate(${(-k * 50).toFixed(2)}deg) scale(${Math.max(0.001, 1 - k).toFixed(4)})` : "none";
          c.wrap.style.filter = k > 0 ? `blur(${(k * 12).toFixed(1)}px)` : "none";
          c.wrap.style.opacity = (1 - k * k).toFixed(3);
          c.scrim.style.opacity = clamp((f - 49.1) / 0.4).toFixed(3);
          CNT.forEach(([b, n], i) => {
            const u = clamp((f - (b - 0.34)) / 0.34), e = eo(u), el = c.rows[i];
            el.style.visibility = f >= b - 0.34 ? "inherit" : "hidden";
            el.firstChild.textContent = String(Math.round(n * E("power2.out")(u)));
            el.style.transform = `scale(${mix(1.9, 1, e).toFixed(4)})`;
            el.style.filter = u < 1 ? `blur(${((1 - e) * 18).toFixed(1)}px)` : "none";
            el.style.opacity = Math.min(1, u * 2.5).toFixed(3);
          });
        }'''

if __name__ == '__main__':
    if '--cards' in sys.argv: extract_cards()
    cards = json.load(open(os.path.join(D, 'cards.json'), encoding='utf8'))
    tunnel = open(os.path.join(D, 'tunnel.js'), encoding='utf8').read().replace('/*@CARDS@*/', json.dumps(cards, ensure_ascii=False))
    logo = open(os.path.join(REPO, 'assets', 'logo.svg'), encoding='utf8').read()
    body, dot, hat = [m.group(1) for m in re.finditer(r'<path class="\w" d="([^"]+)"', logo)]
    filt = re.search(r'<filter.*?</filter>', logo).group(0)
    for name, src, p in [('s8-many', 's8.src.html', 's8'), ('s9-mark', 's9.src.html', 's9')]:
        s = open(os.path.join(D, src), encoding='utf8').read()
        s = s.replace('/*@BODY@*/', body).replace('/*@DOT@*/', dot).replace('/*@HAT@*/', hat)
        s = re.sub(r'/\*@FILTER:([\w-]+)@\*/', lambda m: filt.replace('id="gl2"', 'id="%s"' % m.group(1)), s)
        s = s.replace('/*@TUNNEL@*/', tunnel).replace('/*@COUNTS_CSS@*/', COUNTS_CSS.replace('@P@', p))
        s = s.replace('<!--@COUNTS_HTML@-->', COUNTS_HTML.replace('@P@', p)).replace('/*@COUNTS_JS@*/', COUNTS_JS)
        for a in re.findall(r'assets/img/[\w./-]+', s):
            if not os.path.exists(os.path.join(INTRO, a)): print('MISSING', a)
        open(os.path.join(OUT, name + '.html'), 'w', encoding='utf8').write(s)
        print('wrote', name, len(s))
