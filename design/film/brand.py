# Builds the README brand assets in the film's look: living light, glass, glass tone marks.
#   logo.svg          vector, written here
#   banner.html       1920x800, 5 s loop; render it to assets/banner.webp (see README.md)
#   social.html       1280x640 still; snapshot it to assets/social.png
#   industries.html   1600x1156 still of the 21 glossary packs; snapshot at 2x to assets/industries.webp
# Usage: python3 brand.py   (needs fonttools, uharfbuzz; every industry term is checked against its glossary pack)
import json, os, re
from glyphs import line

COBALT, PINK, MIST, INK, LEAF, SOFT = '#2b3ff2', '#ff7aa8', '#eef0fb', '#12103a', '#0b7a5e', '#4d4a78'

def at(x, y, text, size, wdth, wght, fill, mark=None):
    svg, w = line(text, size, wdth, wght)
    svg = re.sub(r'<svg [^>]*>', f'<g transform="translate({x} {y})" fill="{fill}" style="--m:{mark or fill}">', svg).replace('</svg>', '</g>')
    return svg, w

def doc(w, h, label, body, rx=36):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">'
            f'<style>.m{{fill:var(--m)}}</style><clipPath id="r"><rect width="{w}" height="{h}" rx="{rx}"/></clipPath><g clip-path="url(#r)">{body}</g></svg>')

def save(path, s):
    open(path, 'w', encoding='utf8').write(s); print(path, len(s) // 1024, 'KB')

def logo():
    size = 512 * .74
    _, w = line('ệ', size, 110, 850)
    e = at(round((512 - w) / 2, 1), round(256 - size * .744, 1), 'ệ', size, 110, 850, '#fff', PINK)[0]
    save('../../assets/logo.svg', doc(512, 512, 'vietnamese-drill', f'<rect width="512" height="512" fill="{COBALT}"/>{e}', rx=132))

# --- HTML compositions, rendered by HyperFrames like the film.
HEAD = '''<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>{title}</title>
    <script src="assets/gsap.min.js"></script>
    <style>
      @font-face {{ font-family: "Mona Sans"; font-weight: 200 900; font-stretch: 75% 125%; src: url("assets/MonaSans.woff2") format("woff2"); }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: {W}px; height: {H}px; overflow: hidden; background: {base}; }}
      #root {{ position: relative; width: {W}px; height: {H}px; overflow: hidden; font-family: "Mona Sans"; color: {INK}; }}
      .abs {{ position: absolute; }}
      .ln {{ display: block; }}
      .ln .b {{ fill: currentColor; }}
      .ln .m {{ fill: var(--mark, currentColor); }}
      .sky {{ position: absolute; inset: 0; background: {base}; overflow: hidden; }}
      .sky i {{ position: absolute; border-radius: 50%; background: radial-gradient(closest-side, var(--c) 0%, color-mix(in srgb, var(--c) 62%, transparent) 38%, color-mix(in srgb, var(--c) 24%, transparent) 68%, transparent 100%); }}
      #grain {{ position: absolute; inset: 0; pointer-events: none; opacity: .09; mix-blend-mode: overlay; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='256' height='256'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1'/%3E%3C/filter%3E%3Crect width='256' height='256' filter='url(%23n)'/%3E%3C/svg%3E"); }}
      /* The heavy dot as a glass lens: clear body, lit rim, split fringe, caustic below. */
      .orb {{ border-radius: 50%; backdrop-filter: blur(6px) saturate(1.7) brightness(1.12); -webkit-backdrop-filter: blur(6px) saturate(1.7) brightness(1.12);
        background: radial-gradient(circle at 31% 24%, rgba(255, 255, 255, .5), rgba(255, 255, 255, .1) 24%, rgba(255, 255, 255, .03) 52%, rgba(255, 255, 255, .12) 100%);
        box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, .85), inset calc(var(--s) * .07) calc(var(--s) * .1) calc(var(--s) * .16) calc(var(--s) * -.06) rgba(255, 255, 255, .55),
          inset calc(var(--s) * -.08) calc(var(--s) * -.11) calc(var(--s) * .2) calc(var(--s) * -.06) rgba(10, 9, 48, .34), 0 calc(var(--s) * .1) calc(var(--s) * .22) rgba(10, 9, 48, .3); }}
      .orb::before, .orb::after {{ content: ""; position: absolute; inset: -2px; border-radius: 50%; border: 2.5px solid rgba(176, 188, 255, .6); transform: translate(-2px, -2px); filter: blur(1px); }}
      .orb::after {{ border-color: rgba(255, 64, 136, .5); transform: translate(2px, 2px); }}
      .orb .ln {{ position: absolute; }}
      .cau {{ border-radius: 50%; background: radial-gradient(closest-side, rgba(255, 122, 168, .55), rgba(255, 122, 168, .18) 55%, transparent); filter: blur(14px); }}
      .glass {{ position: absolute; isolation: isolate; border-radius: 30px; backdrop-filter: blur(22px) saturate(1.5); -webkit-backdrop-filter: blur(22px) saturate(1.5);
        background: linear-gradient(160deg, rgba(255, 255, 255, .8), rgba(255, 255, 255, .56));
        box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, .95), 0 1px 2px rgba(18, 16, 58, .06), 0 12px 24px -10px rgba(18, 16, 58, .16), 0 36px 70px -30px rgba(18, 16, 58, .3); }}
      .glass .ln {{ position: absolute; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{dur}" data-width="{W}" data-height="{H}">
'''
TAIL = '''      <div id="grain"></div>
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
{script}
      tl.seek(0, false);
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
'''

def svg(text, size, wdth, wght, x, y, cls=''):
    s, w = line(text, size, wdth, wght, cls)
    return s.replace('<svg class="ln', f'<svg style="left:{x}px;top:{y}px" class="abs ln', 1), w

def sky(glows):
    return '<div class="sky">' + ''.join(f'<i style="left:{x}px;top:{y}px;width:{d}px;height:{d}px;--c:{c}"></i>' for x, y, d, c in glows) + '</div>'

def hero(W, H, k, dur, script):
    """Banner and social card: name, two-line title, and the ệ inside a glass lens. k scales the 1920x800 layout."""
    L, ts, oy = round(110 * k), 176 * k, round((H - 800 * k) / 2)
    name, _ = svg('vietnamese-drill', 56 * k, 100, 650, L, round(70 * k) + oy)
    a, _ = svg('Viết tiếng Việt', ts, 106, 800, L - round(6 * k), round(206 * k) + oy)
    b, _ = svg('như người Việt', ts, 106, 800, L - round(6 * k), round(418 * k) + oy)
    s, cx, cy = round(350 * k), round(1622 * k), round(392 * k) + oy
    es = s * .72
    _, ew = line('ệ', es, 110, 850)
    e, _ = svg('ệ', es, 110, 850, round((s - ew) / 2), round(s / 2 - es * .744), 'e')
    glows = [(-420 * k, -760 * k, 1700 * k, '#4d66ff'), (1060 * k, -260 * k, 1500 * k, '#1b27c4'), (480 * k, 420 * k, 1300 * k, 'rgba(255,122,168,.36)')]
    body = (sky(glows) + f'<div class="abs" style="left:0;top:0;width:{W}px;height:{H}px;color:#fff;--mark:{PINK}">{name}{a}{b}</div>'
            f'<div id="cau" class="abs cau" style="left:{cx - s * .42:.0f}px;top:{cy + s * .5:.0f}px;width:{s * .84:.0f}px;height:{s * .3:.0f}px"></div>'
            f'<div id="orb" class="abs orb" style="--s:{s}px;left:{cx - s / 2:.0f}px;top:{cy - s / 2:.0f}px;width:{s}px;height:{s}px;color:#fff;--mark:{PINK}">{e}</div>')
    return HEAD.format(W=W, H=H, title='vietnamese-drill', base=COBALT, INK=INK, dur=dur) + '      ' + body + '\n' + TAIL.format(script=script)

# Loop: frame 0 is the finished title. The marks lift and land again in a wave, the lens breathes, and at 5 s everything is back where it began.
BANNER_JS = '''      const marks = [...document.querySelectorAll("#root .m")];
      gsap.set(marks, { transformOrigin: "50% 50%" });
      marks.forEach((m, i) => {
        const t = 0.7 + i * 0.085, lift = m.closest("#orb") ? 26 : 54;
        tl.to(m, { y: -lift, rotation: i % 2 ? 8 : -8, duration: 0.34, ease: "power2.out" }, t);
        tl.to(m, { y: 0, rotation: 0, duration: 0.3, ease: "power2.in" }, t + 0.34);
        tl.to(m, { scaleY: 0.72, scaleX: 1.16, duration: 0.07, ease: "power1.out" }, t + 0.64);
        tl.to(m, { scaleY: 1, scaleX: 1, duration: 0.5, ease: "elastic.out(1, .45)" }, t + 0.71);
      });
      tl.to("#orb", { y: -14, duration: 2.5, ease: "sine.inOut", yoyo: true, repeat: 1 }, 0);
      tl.to("#cau", { scale: 0.9, opacity: 0.75, duration: 2.5, ease: "sine.inOut", yoyo: true, repeat: 1 }, 0);
      tl.set({}, {}, 5);'''

def industries():
    rows = json.load(open('industries.json', encoding='utf8'))
    pack = '../../skills/vietnamese/glossary/domains/'
    for k, (_, terms) in rows.items():
        text = open(f'{pack}{k}.tsv', encoding='utf8').read().lower()
        for t in terms.split(', '): assert t in text, f'{k}: "{t}" is not in the pack'
    W, H, cw, ch, gx, gy, x0, y0 = 1600, 1156, 470, 128, 30, 22, 65, 64
    cards = ''
    for i, (name, terms) in enumerate(rows.values()):
        x, y = x0 + i % 3 * (cw + gx), y0 + i // 3 * (ch + gy)
        n, _ = svg(name, 54, 104, 780, 34, 4)
        t, _ = svg(terms, 28, 100, 480, 36, 74)
        cards += f'<div class="glass" style="left:{x}px;top:{y}px;width:{cw}px;height:{ch}px">{n}<div style="color:{SOFT}">{t}</div></div>'
    glows = [(-500, -600, 1500, '#ffffff'), (900, -300, 1300, '#bfc8ff'), (-300, 520, 1200, '#bfe5d6'), (800, 600, 1300, '#ffcadc')]
    label = '21 ngành có bộ thuật ngữ riêng: ' + ', '.join(n for n, _ in rows.values())
    body = sky(glows) + f'<div class="abs" role="img" aria-label="{label}" style="inset:0;--mark:#e8216b">{cards}</div>'
    save('industries.html', HEAD.format(W=W, H=H, title='21 ngành', base=MIST, INK=INK, dur=1) + '      ' + body + '\n' + TAIL.format(script='      tl.set({}, {}, 1);'))

os.chdir(os.path.dirname(os.path.abspath(__file__)))
logo()
save('banner.html', hero(1920, 800, 1, 5, BANNER_JS))
save('social.html', hero(1280, 640, 2 / 3, 1, '      tl.set({}, {}, 1);'))
industries()
