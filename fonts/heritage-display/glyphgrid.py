# Heritage Display is drawn on a 25-unit pixel grid: read a glyph into a grid of cells (row 0 at the top).
from fontTools.pens.recordingPen import DecomposingRecordingPen
from PIL import Image, ImageDraw
U = 25
def grid(gs, name, top=700, bottom=-200):
    pen = DecomposingRecordingPen(gs); gs[name].draw(pen)
    cons, cur = [], []
    for op, a in pen.value:
        cur.append([p for p in a])
        if op in ('closePath', 'endPath'): cons.append([p for seg in cur for p in seg]); cur = []
    w = gs[name].width; cols = w // U; rows = (top - bottom) // U
    sc = 4  # px per unit /? use 1px per unit
    im = Image.new('1', (w, top - bottom), 0)
    for c in cons:   # even-odd: xor each contour in
        m = Image.new('1', im.size, 0); ImageDraw.Draw(m).polygon([(x, top - y) for x, y in c], fill=1)
        im = Image.frombytes('1', im.size, bytes(a ^ b for a, b in zip(im.tobytes(), m.tobytes())))
    px = im.load()
    return [[px[cx * U + U // 2, ry * U + U // 2] for cx in range(cols)] for ry in range(rows)], top
def show(g, top):
    for r, row in enumerate(g):
        y = top - r * U - U
        if any(row) or y in (0, 475, 500): print(f'{y:>5} ' + ''.join('#' if v else '.' for v in row))
