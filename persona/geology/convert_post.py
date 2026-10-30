"""Convert the post (.docx) into src/data/geology/post.json, the text the writing page renders.
Run with no arguments; --images also rewrites the figures from the docx, which would replace the
redrawn dark figures, so leave it off unless the docx figures themselves changed."""
import zipfile, re, html, json, io, os, sys
from PIL import Image

# the post's source is the newest .docx in blogpost/ (export it there from Word or Google Docs)
import glob
_docs = sorted(glob.glob("/home/vibe12/projects/mindscapes-site/blogpost/*.docx"), key=os.path.getmtime)
if not _docs:
    sys.exit("convert_post: no .docx in blogpost/")
SRC = _docs[-1]
print("convert_post: reading", os.path.basename(SRC))
OUT_JSON = "/home/vibe12/projects/mindscapes-site/src/data/geology/post.json"
FIG_DIR = "/home/vibe12/projects/mindscapes-site/public/geology/figures"
ALT = json.load(open(os.path.join(os.path.dirname(__file__), "alt.json"))) if os.path.exists(os.path.join(os.path.dirname(__file__), "alt.json")) else {}
WRITE_IMAGES = "--images" in sys.argv

z = zipfile.ZipFile(SRC)
doc = z.read("word/document.xml").decode()
def rels(path):
    r = z.read(path).decode()
    return {m[0]: m[1] for m in re.findall(r'<Relationship Id="([^"]+)" Type="[^"]+" Target="([^"]+)"', r)}
DREL = rels("word/_rels/document.xml.rels")
FREL = rels("word/_rels/footnotes.xml.rels")

def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def flag(rpr, tag):
    m = re.search(r'<w:%s(?: w:val="([^"]*)")?/>' % tag, rpr)
    return bool(m) and (m.group(1) not in ("0", "false"))

fn_order = []  # docx footnote ids in order of first reference

def runs_html(xml, relmap):
    """Return html for a paragraph's inline content (hyperlinks, runs, footnote refs)."""
    segs = []  # (fmt tuple, text) ; fmt=(b,i,sup,href) ; or ('raw', html)
    pos = 0
    tokens = re.finditer(r'<w:hyperlink [^>]*?r:id="([^"]+)"[^>]*>(.*?)</w:hyperlink>|<w:r[ >].*?</w:r>', xml, re.S)
    for m in tokens:
        if m.group(1):
            href = relmap[m.group(1)]
            inner = [r.group(0) for r in re.finditer(r'<w:r[ >].*?</w:r>', m.group(2), re.S)]
            items = [(r, href) for r in inner]
        else:
            items = [(m.group(0), None)]
        for r, href in items:
            rpr = re.search(r'<w:rPr>(.*?)</w:rPr>', r, re.S)
            rpr = rpr.group(1) if rpr else ""
            fr = re.search(r'<w:footnoteReference [^>]*w:id="(\d+)"', r)
            if fr:
                fid = fr.group(1)
                if fid not in fn_order:
                    fn_order.append(fid)
                n = fn_order.index(fid) + 1
                segs.append(("raw", '<sup><a href="#fn-%d" id="fnref-%d">%d</a></sup>' % (n, n, n)))
                continue
            text = "".join(html.unescape(t) for t in re.findall(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', r))
            if "<w:br" in r or "<w:tab" in r:
                print("WARN br/tab in run", text[:60])
            if not text:
                continue
            sup = 'w:vertAlign w:val="superscript"' in rpr
            fmt = (flag(rpr, "b"), flag(rpr, "i"), sup, href)
            segs.append((fmt, text))
    # merge adjacent same-format segments
    merged = []
    for f, t in segs:
        if merged and f != "raw" and merged[-1][0] == f:
            merged[-1] = (f, merged[-1][1] + t)
        else:
            merged.append((f, t))
    out = []
    for f, t in merged:
        if f == "raw":
            out.append(t); continue
        b, i, sup, href = f
        # keep surrounding whitespace outside formatting tags
        lead = t[: len(t) - len(t.lstrip())]
        trail = t[len(t.rstrip()):]
        core = t.strip()
        if not core:
            out.append(esc(t)); continue
        s = esc(core)
        if sup: s = "<sup>%s</sup>" % s
        if i: s = "<em>%s</em>" % s
        if b: s = "<strong>%s</strong>" % s
        if href: s = '<a href="%s">%s</a>' % (html.escape(href, quote=True), s)
        out.append(esc(lead) + s + esc(trail))
    h = "".join(out)
    h = re.sub(r"</em><em>|</strong><strong>", "", h)
    return h.strip()

def plain(xml):
    return "".join(html.unescape(t) for t in re.findall(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', xml)).strip()

def slug(s):
    s = s.lower().replace("’", "").replace("'", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

body = doc[doc.index("<w:body>"):]
paras = re.findall(r"<w:p[ >].*?</w:p>", body, re.S)

title = plain(paras[0]); assert 'Title' in paras[0]
byline_raw = plain(paras[1])
byline = [b.strip() for b in re.split(r"\s*&\s*|\s*,\s*|\s+and\s+", byline_raw) if b.strip()]

blocks = []
figs = []
if WRITE_IMAGES:
    os.makedirs(FIG_DIR, exist_ok=True)

def add_figure(rid, pidx):
    n = len(figs) + 1
    target = DREL[rid]
    data = z.read("word/" + target)
    im = Image.open(io.BytesIO(data))
    w, h = im.size
    name = "fig-%02d" % n
    if WRITE_IMAGES:
        open(os.path.join(FIG_DIR, name + ".png"), "wb").write(data)
        nh = round(h * 1456 / w)
        im.resize((1456, nh), Image.LANCZOS).save(os.path.join(FIG_DIR, name + ".webp"), "WEBP", quality=85)
    figs.append({"n": n, "media": target, "para": pidx})
    blocks.append({"type": "figure", "src": "/geology/figures/%s.png" % name, "width": w, "height": h,
                   "alt": ALT.get(name, ""), "caption": None})

for pi, p in enumerate(paras[2:], start=2):
    ppr = re.search(r"<w:pPr>(.*?)</w:pPr>", p, re.S)
    ppr = ppr.group(1) if ppr else ""
    style = re.findall(r'pStyle w:val="([^"]+)"', ppr)
    num = re.search(r'<w:ilvl w:val="(\d+)"/><w:numId w:val="(\d+)"', ppr)
    # split paragraph at drawings, preserving order of images vs text
    parts = re.split(r"(<w:drawing>.*?</w:drawing>)", p, flags=re.S)
    text_xml = "".join(x for x in parts if not x.startswith("<w:drawing>"))
    imgs_first = []
    seen_text = False
    seq = []
    for x in parts:
        if x.startswith("<w:drawing>"):
            seq.append(("img", re.search(r'r:embed="([^"]+)"', x).group(1)))
        else:
            if plain(x): seq.append(("text", None))
    if style and style[0].startswith("Heading"):
        lvl = int(style[0][-1])
        t = plain(p)
        blocks.append({"type": "heading", "level": lvl, "text": t, "id": slug(t)})
        continue
    h = runs_html(text_xml, DREL)
    emitted_text = False
    for kind, rid in seq:
        if kind == "img":
            add_figure(rid, pi)
        elif not emitted_text:
            emitted_text = True
            if num:
                lvl = int(num.group(1))
                if blocks and blocks[-1]["type"] == "list" and blocks[-1].get("_open"):
                    blocks[-1]["items"].append(h); blocks[-1]["_lv"].append(lvl)
                else:
                    blocks.append({"type": "list", "ordered": False, "items": [h], "_lv": [lvl], "_open": True})
                continue
            blocks.append({"type": "para", "html": h})
    # close open list if this paragraph isn't a list item
    if not num:
        for b in blocks:
            if b["type"] == "list":
                b["_open"] = False
    elif seq and seq[-1][0] == "img":
        pass

# finalize lists
for b in blocks:
    if b["type"] == "list":
        lv = b.pop("_lv"); b.pop("_open", None)
        if any(lv):
            b["levels"] = lv

# footnotes
fx = z.read("word/footnotes.xml").decode()
fnotes = {}
for m in re.finditer(r'<w:footnote w:id="(\d+)">(.*?)</w:footnote>', fx, re.S):
    ps = re.findall(r"<w:p[ >].*?</w:p>", m.group(2), re.S)
    fnotes[m.group(1)] = " ".join(runs_html(x, FREL) for x in ps).strip()
footnotes = [{"n": i + 1, "id": "fn-%d" % (i + 1), "html": fnotes[f]} for i, f in enumerate(fn_order)]
assert len(footnotes) == len(fnotes)

sections = [{"id": b["id"], "title": b["text"], "firstBlock": i} for i, b in enumerate(blocks) if b["type"] == "heading" and b["level"] == 2]

post = {"title": title, "subtitle": None, "byline": byline, "blocks": blocks, "sections": sections, "footnotes": footnotes}
os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
json.dump(post, open(OUT_JSON, "w"), ensure_ascii=False, indent=2)
json.dump(figs, open(os.path.join(os.path.dirname(__file__), "figs.json"), "w"), indent=1)
from collections import Counter
print(Counter(b["type"] for b in blocks), len(figs), byline)
