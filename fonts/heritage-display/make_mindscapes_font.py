# Builds Heritage-Display-Mindscapes.woff2: Heritage Display with a few letters of "mindscapes"
# redrawn on its 25-unit pixel grid for legibility (used for the title on /mindscapes3/):
#   i  a straight foot (it curled left and read as a j)
#   d  a straight upright stroke on the right, up to the top, its bowl roofed over into it
#      (it leaned over and read as a ð)
#   m, n  no tails below the baseline;  n, a  no points above the tops of the other letters
# and the letters of the word evenly spaced (see the end)
# Usage: python make_mindscapes_font.py <dir holding glyphgrid.py>
import sys; sys.path.insert(0, sys.argv[1])
from glyphgrid import grid, U
from fontTools.ttLib import TTFont
from fontTools.pens.t2CharStringPen import T2CharStringPen

f = TTFont('Heritage-Display.otf'); gs = f.getGlyphSet()
cs = f['CFF '].cff.topDictIndex[0].CharStrings

def edit(name, fn):
    g, top = grid(gs, name)
    cells = {(c, top - r * U - U) for r, row in enumerate(g) for c, v in enumerate(row) if v}   # (column, bottom y)
    cells = fn(cells)
    # outline of the union of cells: every cell edge counter-clockwise, shared edges cancel, chain the rest
    edges = {}
    for c, y in cells:
        x0, x1, y0, y1 = c * U, c * U + U, y, y + U
        for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
            if (b, a) in edges: del edges[(b, a)]
            else: edges[(a, b)] = True
    nxt = {}
    for a, b in edges: nxt.setdefault(a, []).append(b)
    pen = T2CharStringPen(gs[name].width, gs)
    while nxt:
        start = next(iter(nxt)); p = start; loop = [p]
        while True:
            q = nxt[p].pop()
            if not nxt[p]: del nxt[p]
            if q == start: break
            loop.append(q); p = q
        # drop points in the middle of straight runs
        pts = [loop[i] for i in range(len(loop))
               if (loop[i - 1][0] - loop[i][0]) * (loop[(i + 1) % len(loop)][1] - loop[i][1]) != (loop[i - 1][1] - loop[i][1]) * (loop[(i + 1) % len(loop)][0] - loop[i][0])]
        pen.moveTo(pts[0]); [pen.lineTo(q) for q in pts[1:]]; pen.closePath()
    cs[name] = pen.getCharString(private=cs[name].private, globalSubrs=cs[name].globalSubrs)

def rows(spec):   # {bottom y: '..##..'} -> cells
    return {(c, y) for y, r in spec.items() for c, ch in enumerate(r) if ch == '#'}

edit('m', lambda s: {(c, y) for c, y in s if y >= 0})
edit('n', lambda s: {(c, y) for c, y in s if y >= 0 and not (y == 500 and c == 7)})
edit('a', lambda s: {(c, y) for c, y in s if not (y == 500 and c == 5)})
edit('i', lambda s: {(c, y) for c, y in s if y > 75} | rows({75: '...###..', 50: '...###..', 25: '...###..', 0: '....#...'}))
edit('d', lambda s: {(c, y) for c, y in s if y < 400} | rows({
    650: '.......##.', 625: '.......###', 600: '.......###', 575: '.......###', 550: '.......###',
    525: '.......###', 500: '.....#####', 475: '...#######', 450: '..####.###', 425: '..###..###', 400: '..###..###'}))

# Even spacing: Heritage leaves very different gaps between letters' main strokes (5 pixels
# between i and n, 1 between s and c). Measured between x-height and baseline, each letter's body
# here starts one pixel in from its left and ends two pixels short of its advance, so every pair
# sits 3 pixels apart. (c is measured by its arms, since it is open on the right.)
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
BODY = {'m': (3, 16), 'i': (3, 6), 'n': (3, 11), 'd': (2, 10), 's': (1, 9), 'c': (1, 9), 'a': (1, 10), 'p': (2, 11), 'e': (1, 8)}
gs = f.getGlyphSet()
for name, (left, right) in BODY.items():
    rec = DecomposingRecordingPen(gs); gs[name].draw(rec)
    width = (right - left + 3) * U
    pen = T2CharStringPen(width, gs)
    rec.replay(TransformPen(pen, (1, 0, 0, 1, (1 - left) * U, 0)))
    cs[name] = pen.getCharString(private=cs[name].private, globalSubrs=cs[name].globalSubrs)
    gs = f.getGlyphSet(); bp = BoundsPen(gs); gs[name].draw(bp)
    f['hmtx'][name] = (width, int(bp.bounds[0]))

f.flavor = 'woff2'; f.save('Heritage-Display-Mindscapes.woff2')
print('built Heritage-Display-Mindscapes.woff2')

# The title as an SVG drawing of these letters, so it looks the same in every browser (written next
# to the font as mindscapes-title.svg; the page inlines it).
from fontTools.pens.svgPathPen import SVGPathPen
f2 = TTFont('Heritage-Display-Mindscapes.woff2'); gs2 = f2.getGlyphSet(); cmap = f2.getBestCmap()
x, parts, bp = 0, [], BoundsPen(gs2)
for ch in 'mindscapes':
    name = cmap[ord(ch)]
    pen = SVGPathPen(gs2); gs2[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
    gs2[name].draw(TransformPen(bp, (1, 0, 0, -1, x, 0)))
    parts.append(pen.getCommands()); x += gs2[name].width
x0, y0, x1, y1 = bp.bounds      # trimmed to the ink
with open('mindscapes-title.svg', 'w') as out:
    out.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}" role="img" aria-label="mindscapes"><path fill="currentColor" d="{" ".join(parts)}"/></svg>\n')
print('wrote mindscapes-title.svg', x, 'wide')
