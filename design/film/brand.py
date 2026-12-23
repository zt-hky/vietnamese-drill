# Builds the README stills as pure vector SVG: banner (animated with CSS), logo, social card, 21-industry sheet.
# Usage: python3 brand.py   (needs fonttools, uharfbuzz)
import json, os, re
from glyphs import line

OUT = '../../assets/'
COBALT, PINK, MIST, INK, LEAF, SOFT = '#2b3ff2', '#ff7aa8', '#eef0fb', '#12103a', '#0b7a5e', '#55527e'

def at(x, y, text, size, wdth, wght, fill, mark=None):
    svg, w = line(text, size, wdth, wght)
    svg = re.sub(r'<svg [^>]*>', f'<g transform="translate({x} {y})" fill="{fill}" style="--m:{mark or fill}">', svg).replace('</svg>', '</g>')
    return svg, w

def doc(w, h, label, body, style='', rx=36):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">'
            f'<style>.m{{fill:var(--m)}}{style}</style><clipPath id="r"><rect width="{w}" height="{h}" rx="{rx}"/></clipPath><g clip-path="url(#r)">{body}</g></svg>')

def save(name, s):
    open(OUT + name, 'w', encoding='utf8').write(s); print(name, len(s) // 1024, 'KB')

def mark(x, y, s, fill, k):
    """The "ệ" of the logo, optically centred in a square of side s."""
    size = s * k
    _, w = line('ệ', size, 110, 850)
    return at(round(x + (s - w) / 2, 1), round(y + s / 2 - size * .744, 1), 'ệ', size, 110, 850, fill, PINK)[0]

ICON = lambda x, y, s: f'<rect x="{x}" y="{y}" width="{s}" height="{s}" rx="{s*.26:.1f}" fill="#fff"/>' + mark(x, y, s, COBALT, .8)

# --- banner: letters wait, marks land once, then stay. No motion for people who ask for none.
def banner():
    W, H = 1600, 664
    a, _ = at(84, 150, 'Viết tiếng Việt', 188, 106, 800, '#fff', PINK)
    b, _ = at(84, 384, 'như người Việt', 188, 106, 800, '#fff', PINK)
    name, _ = at(172, 62, 'vietnamese-drill', 46, 100, 650, '#fff')
    n = [0]
    def anim(m):
        i = n[0]; n[0] += 1
        return f'<path class="m f" style="--d:{.35 + i * .11:.2f}s;--t:{(-1) ** i * (24 + i * 13 % 40)}deg"'
    head = re.sub(r'<path class="m"', anim, a + b)
    css = ('.f{transform-box:fill-box;transform-origin:center;animation:f .5s cubic-bezier(.55,.06,.68,.19) var(--d) both,s .34s ease-out calc(var(--d) + .5s)}'
           '@keyframes f{0%{transform:translateY(-620px) rotate(var(--t));opacity:0}25%{opacity:1}100%{transform:none}}'
           '@keyframes s{0%{transform:scaleY(.7)}55%{transform:scaleY(1.1)}100%{transform:none}}'
           '@media (prefers-reduced-motion:reduce){.f{animation:none}}')
    save('banner.svg', doc(W, H, 'vietnamese-drill: Viết tiếng Việt như người Việt', f'<rect width="{W}" height="{H}" fill="{COBALT}"/>{ICON(84, 56, 68)}{name}{head}', css))

def logo():
    save('logo.svg', doc(512, 512, 'vietnamese-drill', f'<rect width="512" height="512" fill="{COBALT}"/>' + mark(0, 0, 512, '#fff', .74), rx=132))
    a, _ = at(76, 214, 'Viết tiếng Việt', 146, 106, 800, '#fff', PINK)
    b, _ = at(76, 392, 'như người Việt', 146, 106, 800, '#fff', PINK)
    name, _ = at(172, 72, 'vietnamese-drill', 48, 100, 650, '#fff')
    save('social.svg', doc(1280, 640, 'vietnamese-drill', f'<rect width="1280" height="640" fill="{COBALT}"/>{ICON(80, 66, 72)}{name}{a}{b}', rx=0))

# --- 21 industries: every term is checked against its glossary pack
def industries():
    rows = json.load(open('industries.json', encoding='utf8'))
    pack = '../../skills/vietnamese/glossary/domains/'
    for k, (_, terms) in rows.items():
        text = open(f'{pack}{k}.tsv', encoding='utf8').read().lower()
        for t in terms.split(', '): assert t in text, f'{k}: "{t}" is not in the pack'
    W, top, step, cols = 1600, 64, 146, [84, 594, 1104]
    H = top * 2 + step * 7 - 18
    body = f'<rect width="{W}" height="{H}" fill="{MIST}"/>'
    for i, (name, terms) in enumerate(rows.values()):
        x, y = cols[i % 3], top + i // 3 * step
        body += at(x, y - 6, name, 58, 104, 780, INK, '#f0337a')[0] + at(x, y + 70, terms, 29, 100, 480, SOFT)[0]
    save('industries.svg', doc(W, H, '21 ngành có bộ thuật ngữ riêng: ' + ', '.join(n for n, _ in rows.values()), body))

os.chdir(os.path.dirname(os.path.abspath(__file__)))
banner(); logo(); industries()
