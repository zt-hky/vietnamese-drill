# Turns a line of Vietnamese into SVG where letters and tone marks are separate paths, so the marks can move on their own.
# Mona Sans stores accented letters as composites: first component = letter, the rest = marks.
import functools, html, re, sys, unicodedata
import uharfbuzz as hb
from io import BytesIO
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SRC = 'assets/MonaSans[wdth,wght].ttf'

@functools.lru_cache(None)
def face(wdth, wght):
    f = instantiateVariableFont(TTFont(SRC), {'wdth': wdth, 'wght': wght})
    b = BytesIO(); f.save(b)
    return f, f.getGlyphSet(), hb.Font(hb.Face(b.getvalue()))

MARK = re.compile(r'(comb|^uni03)')
def parts(f, name):
    g = f['glyf'][name]
    if not g.isComposite(): return [(name, 0, 0, False)]
    out = []
    for c in g.components:
        mark = bool(MARK.search(c.glyphName)) and c.glyphName != 'uni0307'
        out.append((c.glyphName, c.x, c.y, mark))
    return out

def line(text, size, wdth=100, wght=700, cls='', base='currentColor', track=0):
    """Returns (svg, width). Baseline sits at 1.02em, height is 1.36em: room for stacked marks."""
    text = unicodedata.normalize('NFC', text)
    f, gs, font = face(wdth, wght)
    k = size / f['head'].unitsPerEm
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font, buf, {'liga': False, 'ccmp': False})
    x, by, out = 0, size * 1.02, []
    order = f.getGlyphOrder()
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        b, ms = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')), []
        for gn, dx, dy, mark in parts(f, name):
            t = (k, 0, 0, -k, x + (pos.x_offset + dx) * k, by - (pos.y_offset + dy) * k)
            if mark:
                p = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}'); gs[gn].draw(TransformPen(p, t)); ms.append(p.getCommands())
            else: gs[gn].draw(TransformPen(b, t))
        d = b.getCommands()
        if d or ms: out.append(f'<g class="ch"><path class="b" d="{d}"/>' + ''.join(f'<path class="m" d="{m}"/>' for m in ms) + '</g>')
        x += pos.x_advance * k + track * size
    w = x - track * size
    return f'<svg class="ln {cls}" role="img" aria-label="{html.escape(text)}" width="{w:.0f}" height="{size*1.36:.0f}" viewBox="0 0 {w:.1f} {size*1.36:.1f}" overflow="visible">{"".join(out)}</svg>', w

def fit(text, width, wdth, wght):
    return width / line(text, 100, wdth, wght)[1] * 100

# {{T|size|wdth|wght|class|text}} in the template becomes a drawn line.
if __name__ == '__main__':
    src = open('index.src.html', encoding='utf8').read()
    def sub(m):
        size, wd, wg, cls, text = m.group(1).split('|', 4)
        svg, w = line(text, float(size), float(wd), float(wg), cls)
        print(f'{text[:44]:46} {w:.0f}px', file=sys.stderr)
        return svg
    open('index.html', 'w', encoding='utf8').write(re.sub(r'\{\{T\|(.*?)\}\}', sub, src))
