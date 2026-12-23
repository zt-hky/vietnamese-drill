# Builds compositions/s1-title.html from s1.src.html: drawn title lines with separate glass marks (tagged by glyph name).
# Uses the font and glyph code of design/film. Run: python3 kit/title/build.py
import html, os, sys, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
INTRO = os.path.dirname(os.path.dirname(HERE))
FILM = os.path.join(os.path.dirname(INTRO), 'film')
sys.path.insert(0, FILM)
os.chdir(FILM)
import glyphs
import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

def line(text, size, wdth, wght, cls, fid):
    text = unicodedata.normalize('NFC', text)
    f, gs, font = glyphs.face(wdth, wght)
    k = size / f['head'].unitsPerEm
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font, buf, {'liga': False, 'ccmp': False})
    x, by, out = 0, size * 1.02, []
    order = f.getGlyphOrder()
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        b, ms = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')), []
        for gn, dx, dy, mark in glyphs.parts(f, name):
            t = (k, 0, 0, -k, x + (pos.x_offset + dx) * k, by - (pos.y_offset + dy) * k)
            if mark and gn != 'uni031B':  # the horn belongs to the letter (ư, ơ), it is not a tone mark
                p = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'); gs[gn].draw(TransformPen(p, t)); ms.append((gn, p.getCommands()))
            else: gs[gn].draw(TransformPen(b, t))
        d = b.getCommands()
        if d or ms:
            out.append(f'<g class="ch"><path class="b" d="{d}"/>' + ''.join(f'<path class="m" data-g="{gn}" d="{m}" filter="url(#{fid})"/>' for gn, m in ms) + '</g>')
        x += pos.x_advance * k
    w = x
    return f'<svg class="ln {cls}" role="img" aria-label="{html.escape(text)}" width="{w*N:.0f}" height="{size*1.36*N:.0f}" viewBox="0 0 {w:.1f} {size*1.36:.1f}" overflow="visible">{"".join(out)}</svg>', w

SIZE = 165
N = 4
fid, defs = glyphs.glass(SIZE)
fid = fid.replace('gl', 's1-gl'); defs = defs.replace('id="gl', 'id="s1-gl')
l1, w1 = line('Claude viết tiếng Việt', SIZE, 100, 800, 's1-l1', fid)
l2, w2 = line('như người Việt', SIZE, 100, 800, 's1-l2', fid)
print(w1, w2, file=sys.stderr)
src = open(os.path.join(HERE, 's1.src.html'), encoding='utf8').read()
src = src.replace('{{DEFS}}', f'<svg width="0" height="0" style="position:absolute" aria-hidden="true">{defs}</svg>').replace('{{L1}}', l1).replace('{{L2}}', l2)
src = src.replace('{{W1}}', f'{w1:.1f}').replace('{{W2}}', f'{w2:.1f}')
open(os.path.join(INTRO, 'compositions/s1-title.html'), 'w', encoding='utf8').write(src)
