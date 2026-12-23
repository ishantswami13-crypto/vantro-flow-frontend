# Outlines a brand's masters (brand/<slug>-<letter>.svg, brand/<slug>-wordmark.svg)
# from a static Playfair Display Bold TTF, with HarfBuzz kerning.
#   pip install fonttools uharfbuzz
#   python3 scripts/outline-brand.py PlayfairDisplay-Bold.ttf brand            # Halvor (product)
#   python3 scripts/outline-brand.py PlayfairDisplay-Bold.ttf brand Fortheon   # Fortheon (company)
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
NAME = sys.argv[3] if len(sys.argv) > 3 else "Halvor"
LETTER = NAME[0]
SLUG = NAME.lower()
# Optical nudge: an F carries its weight on the stem, so it sits 31 units right
# of centre; a symmetric letter such as H needs none.
NUDGE = {"F": 31}.get(LETTER, 0)
# Monogram: cap height 0..1000, centred horizontally
xmin,ymin,xmax,ymax = path_for(LETTER)
w = (xmax-xmin)*k
mono = svgpath(LETTER, 500 - w/2 - xmin*k + NUDGE, 1000)
print(LETTER, "width", w, "ymin", ymin, "ymax", ymax, "cap", cap)
open(sys.argv[2]+"/%s-%s.svg" % (SLUG, LETTER.lower()),"w").write('<!-- %s %s. Optically centred (shifted %d units right). Outlined from Playfair Display Bold (SIL Open Font License 1.1). Master for scripts/make-brand.mjs. -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><path d="%s"/></svg>\n' % (NAME, LETTER, NUDGE, mono))
xmin,ymin,xmax,ymax = path_for(NAME)
W = (xmax-xmin)*k; H = (ymax-ymin)*k
word = svgpath(NAME, -xmin*k, ymax*k)
open(sys.argv[2]+"/%s-wordmark.svg" % SLUG,"w").write('<!-- "%s" outlined from Playfair Display Bold (SIL Open Font License 1.1). Master for scripts/make-brand.mjs. -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"><path d="%s"/></svg>\n' % (NAME, round(W), round(H), word))
print("word", W, H)
