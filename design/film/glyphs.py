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

_ids = [0]
def glass(size):
    """A tone mark drawn as a drop of glass: tinted body, lit bevel, dark rim, split-colour fringe and a soft caustic shadow."""
    _ids[0] += 1; fid, s = f'gl{_ids[0]}', size / 100
    n = lambda v: f'{v * s:.2f}'
    return fid, (f'<defs><filter id="{fid}" x="-80%" y="-80%" width="260%" height="300%" color-interpolation-filters="sRGB">'
        # soft shadow and a caustic: light focused by the drop lands below it
        f'<feGaussianBlur in="SourceAlpha" stdDeviation="{n(5)}" result="sb"/><feOffset in="sb" dy="{n(12)}" result="so"/>'
        f'<feFlood flood-color="#0a0930" flood-opacity=".09"/><feComposite in2="so" operator="in" result="shadow"/>'
        f'<feMorphology in="SourceAlpha" operator="erode" radius="{n(2)}" result="e0"/><feGaussianBlur in="e0" stdDeviation="{n(2.2)}" result="cb"/>'
        f'<feOffset in="cb" dx="{n(2)}" dy="{n(11)}" result="co"/><feFlood flood-color="#ff7aa8" flood-opacity=".22"/><feComposite in2="co" operator="in" result="caustic"/>'
        # thin split-colour fringe: cool on the lit side, warm on the far side
        f'<feOffset in="SourceAlpha" dx="{n(-.9)}" dy="{n(-.5)}" result="l1"/><feComposite in="l1" in2="SourceAlpha" operator="out" result="l2"/>'
        f'<feFlood flood-color="#bcc6ff" flood-opacity=".75"/><feComposite in2="l2" operator="in" result="fl"/>'
        f'<feOffset in="SourceAlpha" dx="{n(.9)}" dy="{n(.5)}" result="r1"/><feComposite in="r1" in2="SourceAlpha" operator="out" result="r2"/>'
        f'<feFlood flood-color="#ff2f7d" flood-opacity=".6"/><feComposite in2="r2" operator="in" result="fr"/>'
        f'<feMerge result="fringe"><feMergeNode in="fl"/><feMergeNode in="fr"/></feMerge><feGaussianBlur in="fringe" stdDeviation="{n(.35)}" result="fringeb"/>'
        # pillow shading from a blurred height field
        f'<feGaussianBlur in="SourceAlpha" stdDeviation="{n(2.6)}" result="bump"/>'
        f'<feDiffuseLighting in="bump" surfaceScale="{n(5)}" diffuseConstant="1.5" lighting-color="#fff" result="dif"><feDistantLight azimuth="235" elevation="42"/></feDiffuseLighting>'
        f'<feComponentTransfer in="dif" result="dif2"><feFuncR type="linear" slope=".16" intercept=".82"/><feFuncG type="linear" slope=".16" intercept=".82"/><feFuncB type="linear" slope=".16" intercept=".82"/></feComponentTransfer>'
        f'<feBlend in="SourceGraphic" in2="dif2" mode="multiply" result="sh"/><feComposite in="sh" in2="SourceAlpha" operator="in" result="body"/>'
        # light leaving the far edge, inside the drop
        f'<feOffset in="e0" dx="{n(2.4)}" dy="{n(2.4)}" result="g1"/><feComposite in="e0" in2="g1" operator="out" result="g2"/><feGaussianBlur in="g2" stdDeviation="{n(1)}" result="g3"/>'
        f'<feFlood flood-color="#fff" flood-opacity=".55"/><feComposite in2="g3" operator="in" result="glow"/>'
        f'<feSpecularLighting in="bump" surfaceScale="{n(6)}" specularConstant="1.3" specularExponent="38" lighting-color="#fff" result="spec"><feDistantLight azimuth="235" elevation="50"/></feSpecularLighting>'
        f'<feComposite in="spec" in2="SourceAlpha" operator="in" result="lit"/>'
        f'<feMerge result="m1"><feMergeNode in="shadow"/><feMergeNode in="caustic"/><feMergeNode in="fringeb"/><feMergeNode in="body"/><feMergeNode in="glow"/></feMerge>'
        f'<feComposite in="lit" in2="m1" operator="arithmetic" k2="1" k3="1"/>'
        f'</filter></defs>')

def line(text, size, wdth=100, wght=700, cls='', base='currentColor', track=0, glassy=True):
    """Returns (svg, width). Baseline sits at 1.02em, height is 1.36em: room for stacked marks."""
    text = unicodedata.normalize('NFC', text)
    f, gs, font = face(wdth, wght)
    k = size / f['head'].unitsPerEm
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font, buf, {'liga': False, 'ccmp': False})
    x, by, out = 0, size * 1.02, []
    fid, defs = glass(size) if glassy and size >= 100 else ('', '')
    fa = f' filter="url(#{fid})"' if fid else ''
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
        if d or ms: out.append(f'<g class="ch"><path class="b" d="{d}"/>' + ''.join(f'<path class="m" d="{m}"{fa}/>' for m in ms) + '</g>')
        x += pos.x_advance * k + track * size
    w = x - track * size
    return f'<svg class="ln {cls}" role="img" aria-label="{html.escape(text)}" width="{w:.0f}" height="{size*1.36:.0f}" viewBox="0 0 {w:.1f} {size*1.36:.1f}" overflow="visible">{defs}{"".join(out)}</svg>', w

def fit(text, width, wdth, wght):
    return width / line(text, 100, wdth, wght)[1] * 100

# {{T|size|wdth|wght|class|text}} in the template becomes a drawn line. --still: no background drift (README clips).
if __name__ == '__main__':
    src = open('index.src.html', encoding='utf8').read()
    def sub(m):
        size, wd, wg, cls, text = m.group(1).split('|', 4)
        svg, w = line(text, float(size), float(wd), float(wg), cls)
        print(f'{text[:44]:46} {w:.0f}px', file=sys.stderr)
        return svg
    if '--still' in sys.argv: src = src.replace('const DRIFT = 1;', 'const DRIFT = 0;')
    open('index.html', 'w', encoding='utf8').write(re.sub(r'\{\{T\|(.*?)\}\}', sub, src))
