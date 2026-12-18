# Outlines the Fortheon masters (brand/fortheon-f.svg, brand/fortheon-wordmark.svg)
# from a static Playfair Display Bold TTF, with HarfBuzz kerning.
#   pip install fonttools uharfbuzz
#   python3 scripts/outline-brand.py PlayfairDisplay-Bold.ttf brand
# Then run node scripts/make-brand.mjs.
import sys
from fontTools.ttLib import TTFont

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
f = TTFont(sys.argv[1])  # static Bold instance
import uharfbuzz as hb
_font = hb.Font(hb.Face(hb.Blob.from_file_path(sys.argv[1])))
go = f.getGlyphOrder()
def shaped(text):
    b = hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(_font, b, {"kern": True})
    return [(go[i.codepoint], p.x_advance) for i, p in zip(b.glyph_infos, b.glyph_positions)]
gs = f.getGlyphSet(); cmap = f.getBestCmap(); hmtx = f['hmtx']
cap = f['OS/2'].sCapHeight
k = 1000 / cap
def fmt(v): 
    s = f"{v:.1f}"; return s[:-2] if s.endswith('.0') else s
def path_for(text, kern=True):
    # simple advance layout (no GPOS kerning)
    bp = BoundsPen(gs); x = 0
    for g, adv in shaped(text):
        gs[g].draw(TransformPen(bp, (1,0,0,1,x,0))); x += adv
    xmin,ymin,xmax,ymax = bp.bounds
    return xmin,ymin,xmax,ymax
def svgpath(text, tx, ty):
    pen = SVGPathPen(gs, ntos=fmt); x = 0
    for g, adv in shaped(text):
        # map font units -> output: X = (x+gx)*k + tx ; Y = ty - gy*k
        gs[g].draw(TransformPen(pen, (k,0,0,-k,x*k+tx,ty))); x += adv
    return pen.getCommands()
def svgglyphs(text, tx, ty):
    # One path per letter, same coordinates as svgpath (for letter-by-letter motion).
    out = []; x = 0
    for g, adv in shaped(text):
        pen = SVGPathPen(gs, ntos=fmt)
        gs[g].draw(TransformPen(pen, (k,0,0,-k,x*k+tx,ty))); x += adv
        out.append(pen.getCommands())
    return out
# Monogram F: cap height 0..1000, centred horizontally
xmin,ymin,xmax,ymax = path_for("F")
w = (xmax-xmin)*k
mono = svgpath("F", 500 - w/2 - xmin*k + 31, 1000)  # +31: optical nudge, the F carries its weight on the stem
print("F width", w, "ymin", ymin, "ymax", ymax, "cap", cap)
open(sys.argv[2]+"/fortheon-f.svg","w").write('<!-- Fortheon F. Optically centred (shifted 31 units right). Outlined from Playfair Display Bold (SIL Open Font License 1.1). Master for scripts/make-brand.mjs. -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><path d="%s"/></svg>\n' % mono)
xmin,ymin,xmax,ymax = path_for("Fortheon")
W = (xmax-xmin)*k; H = (ymax-ymin)*k
word = svgpath("Fortheon", -xmin*k, ymax*k)
open(sys.argv[2]+"/fortheon-wordmark.svg","w").write('<!-- "Fortheon" outlined from Playfair Display Bold (SIL Open Font License 1.1). Master for scripts/make-brand.mjs. -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"><path d="%s"/></svg>\n' % (round(W), round(H), word))
import json
open(sys.argv[2]+"/fortheon-wordmark-glyphs.json","w").write(json.dumps(svgglyphs("Fortheon", -xmin*k, ymax*k)) + "\n")
print("word", W, H)
