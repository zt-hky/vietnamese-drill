"""YouTube thumbnail (2560x1440): the heavy dot of "Việt" is a bowl of phở.
Usage: thumbnail.py OUT.html [--play]   then screenshot it at 1280x720, device scale 2.
--play adds the play button of the README cover, which links to the video."""
import html, os, sys, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
INTRO = os.path.dirname(HERE)
FILM = os.path.join(os.path.dirname(INTRO), 'film')
out = os.path.abspath(sys.argv[1])
sys.path.insert(0, FILM); os.chdir(FILM)
import glyphs, uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

def word(text, size, wdth, wght, fid):
    """SVG of the word; returns also the box of every tone mark, so a picture can stand in for one."""
    f, gs, font = glyphs.face(wdth, wght); k = size / f['head'].unitsPerEm
    buf = hb.Buffer(); buf.add_str(unicodedata.normalize('NFC', text)); buf.guess_segment_properties()
    hb.shape(font, buf, {'liga': False, 'ccmp': False})
    x, by, body, marks, order = 0, size * 1.02, [], [], f.getGlyphOrder()
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        for gn, dx, dy, mark in glyphs.parts(f, order[info.codepoint]):
            t = (k, 0, 0, -k, x + (pos.x_offset + dx) * k, by - (pos.y_offset + dy) * k)
            p, b = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'), BoundsPen(gs)
            gs[gn].draw(TransformPen(p, t)); gs[gn].draw(TransformPen(b, t))
            (marks if mark and gn != 'uni031B' else body).append((gn, p.getCommands(), b.bounds))
        x += pos.x_advance * k
    svg = lambda skip=(): (f'<svg width="{x:.0f}" height="{size*1.5:.0f}" viewBox="0 0 {x:.1f} {size*1.5:.1f}" overflow="visible" aria-label="{html.escape(text)}">'
        + ''.join(f'<path fill="#fff" d="{d}"/>' for _, d, _ in body)
        + ''.join(f'<path fill="#ff7aa8" d="{d}" filter="url(#{fid})"/>' for i, (_, d, _) in enumerate(marks) if i not in skip) + '</svg>')
    return svg, x, by, marks

img = lambda n: 'file://' + os.path.join(INTRO, 'assets/img', n)
font = 'file://' + os.path.join(INTRO, 'assets/fonts/MonaSans.woff2')
CSS = f'''@font-face{{font-family:Mona;src:url({font});font-weight:200 900;font-stretch:75% 125%}}
*{{margin:0;box-sizing:border-box}} body{{width:1280px;height:720px;overflow:hidden;position:relative;font-family:Mona;color:#fff;
background:radial-gradient(900px 620px at 62% 58%,#5b6bff 0%,#2b3ff2 46%,#1a26c4 100%)}} .a{{position:absolute}}'''

S = 438; fid, defs = glyphs.glass(S)
svg, w, by, marks = word('Việt', S, 125, 900, fid)
dot = max(range(len(marks)), key=lambda i: marks[i][2][1])  # the lowest mark
x0, y0, x1, y1 = marks[dot][2]; L, T = (1280 - w) / 2, 474 - by
D = 210; cx, cy = L + (x0 + x1) / 2, 488 + D / 2
body = f'''<svg width="0" height="0" class="a">{defs}</svg>
<div class="a" style="left:{L+2:.1f}px;top:18px;font:800 96px/1 Mona;font-stretch:112%;letter-spacing:-.03em">Viết tiếng</div>
<div class="a" style="right:{1280-(cx-D/2)+34:.1f}px;top:{cy-88:.1f}px;height:176px;padding:20px 34px 0;border-radius:34px;background:#ff7aa8;color:#12103a;font:850 62px/68px Mona;letter-spacing:-.03em;white-space:nowrap;box-shadow:0 18px 34px #060c5566">Skill cho Claude<br>và AI Agent</div>
<div class="a" style="left:{L:.1f}px;top:{T:.1f}px;filter:drop-shadow(0 18px 30px #0a127066)">{svg((dot,))}</div>
<div class="a" style="left:{cx-D/2:.1f}px;top:{cy-D/2:.1f}px;width:{D}px;height:{D}px;border-radius:50%;box-shadow:0 26px 44px #060c5599,0 6px 14px #060c5580"></div>
<img class="a" src="{img('pho-bo-1.webp')}" style="left:{cx-D/2:.1f}px;top:{cy-D/2:.1f}px;width:{D}px;height:{D}px;filter:saturate(1.3) contrast(1.06) brightness(1.06)">'''
if '--play' in sys.argv:
    body += '''
<svg class="a" style="left:962px;top:508px;filter:drop-shadow(0 16px 26px #060c5588)" width="204" height="144" viewBox="0 0 68 48"><path fill="#f03" d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.3.3 34 .3 34 .3S12.7.3 7.5 1.700a8.500 8.500 0 0 0-6 6C.1 13 .1 24 .1 24s0 11 1.400 16.300a8.500 8.500 0 0 0 6 6C12.700 47.700 34 47.700 34 47.700s21.300 0 26.500-1.400a8.500 8.500 0 0 0 6-6C67.900 35 67.900 24 67.900 24s0-11-1.400-16.300z"/><path fill="#fff" d="M27.200 34.200 45 24 27.200 13.800z"/></svg>'''
open(out, 'w', encoding='utf8').write(f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body>{body}</body>')
