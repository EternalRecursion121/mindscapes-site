#!/usr/bin/env python3
"""Convert the LessWrong version of the post into src/data/geology/post.json, the text the writing
page renders. LessWrong is the published text, so it is the source once the post is up there.

    python3 persona/geology/convert_lw.py            # fetch from LessWrong's API and convert
    python3 persona/geology/convert_lw.py --diff     # also print what changed against the current page

Figures keep the redrawn dark versions: the 15 images are matched to fig-01..fig-15 by order, with
the alt text kept from the previous post.json. Byline comes from LessWrong's author and co-authors.
"""
import html, json, os, re, sys, urllib.request
from html.parser import HTMLParser

POST_ID = "iErBZ5fomL4tyyHy6"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../src/data/geology/post.json")

q = ('{ post(input:{selector:{_id:"%s"}}){ result { title contents { html } '
     'user { displayName } coauthors { displayName } } } }' % POST_ID)
req = urllib.request.Request("https://www.lesswrong.com/graphql", data=json.dumps({"query": q}).encode(),
                             headers={"content-type": "application/json", "user-agent": "Mozilla/5.0 MindscapesSite"})
r = json.load(urllib.request.urlopen(req, timeout=60))["data"]["post"]["result"]
SRC = r["contents"]["html"]

INLINE = {"b": "strong", "strong": "strong", "i": "em", "em": "em", "a": "a", "sup": "sup", "sub": "sub"}


class P(HTMLParser):
    """Top-level blocks: h2/h3 headings, paragraphs, lists (with nesting levels), images."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks, self.buf, self.mode, self.items, self.levels, self.depth, self.ordered = [], [], None, [], [], 0, False
        self.head_level = None

    def flush_text(self):
        t = "".join(self.buf).strip()
        self.buf = []
        return re.sub(r"\s+", " ", t)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("h1", "h2", "h3", "h4"):
            self.mode, self.head_level = "h", 2 if tag in ("h1", "h2") else 3
        elif tag == "p" and self.mode is None:
            self.mode = "p"
        elif tag in ("ul", "ol"):
            if self.depth == 0:
                self.mode, self.items, self.levels, self.ordered = "list", [], [], tag == "ol"
            self.depth += 1
        elif tag == "li":
            if self.buf and self.mode == "list":       # an item interrupted by a nested list
                self.items.append(self.flush_text()); self.levels.append(self.depth - 2 if self.depth > 1 else 0)
        elif tag == "img":
            self.blocks.append({"type": "figure", "lw_src": a.get("src", ""), "alt": a.get("alt", "")})
        elif tag in INLINE and self.mode in ("p", "list", "h"):
            if tag == "a":
                self.buf.append(f'<a href="{html.escape(a.get("href", ""), quote=True)}">')
            elif self.mode != "h":
                self.buf.append(f"<{INLINE[tag]}>")
        elif tag == "br" and self.mode in ("p", "list"):
            self.buf.append("<br>")

    def handle_endtag(self, tag):
        if tag in ("h1", "h2", "h3", "h4") and self.mode == "h":
            text = re.sub(r"<[^>]+>", "", self.flush_text())
            slug = re.sub(r"[^a-z0-9]+", "-", text.lower().replace("'", "")).strip("-")
            self.blocks.append({"type": "heading", "level": self.head_level, "text": html.unescape(text), "id": slug})
            self.mode = None
        elif tag == "p" and self.mode == "p":
            t = self.flush_text()
            if re.sub(r"<[^>]+>", "", t).strip():
                self.blocks.append({"type": "para", "html": t})
            self.mode = None
        elif tag == "li" and self.mode == "list":
            if self.buf:
                self.items.append(self.flush_text()); self.levels.append(self.depth - 1)
        elif tag in ("ul", "ol") and self.mode == "list":
            self.depth -= 1
            if self.depth == 0:
                b = {"type": "list", "ordered": self.ordered, "items": self.items}
                if any(self.levels):
                    b["levels"] = self.levels
                self.blocks.append(b)
                self.mode = None
        elif tag in INLINE and self.mode in ("p", "list", "h"):
            if tag == "a" or self.mode != "h":
                self.buf.append(f"</{INLINE[tag]}>")

    def handle_data(self, d):
        if self.mode:
            self.buf.append(html.escape(d, quote=False))


p = P(); p.feed(SRC)
blocks = p.blocks

# tidy runs: merge adjacent identical tags, move spaces outside tags
def tidy(s):
    for t in ("strong", "em"):
        s = re.sub(rf"</{t}>(\s*)<{t}>", r"\1", s)
        s = re.sub(rf"<{t}>(\s+)", rf"\1<{t}>", s)
        s = re.sub(rf"(\s+)</{t}>", rf"</{t}>\1", s)
        s = re.sub(rf"<{t}></{t}>", "", s)
    return s.strip()
for b in blocks:
    if "html" in b: b["html"] = tidy(b["html"])
    if "items" in b: b["items"] = [tidy(i) for i in b["items"]]

old = json.load(open(OUT)) if os.path.exists(OUT) else {"blocks": []}
old_figs = [b for b in old["blocks"] if b["type"] == "figure"]
n = 0
for b in blocks:
    if b["type"] == "figure":
        n += 1
        prev = old_figs[n - 1] if n <= len(old_figs) else {}
        b.update({"src": f"/geology/figures/fig-{n:02d}.png", "width": prev.get("width", 2048),
                  "height": prev.get("height", 1200), "alt": prev.get("alt") or b.get("alt", ""), "caption": None})
        b.pop("lw_src", None)
if n != 15:
    print(f"convert_lw: WARNING {n} images (expected 15); figures after the change may be misnumbered")

byline = [r["user"]["displayName"]] + [c["displayName"] for c in r["coauthors"]]
post = {"title": r["title"], "subtitle": None, "byline": byline, "blocks": blocks,
        "sections": [{"id": b["id"], "title": b["text"], "firstBlock": i} for i, b in enumerate(blocks) if b["type"] == "heading"],
        "footnotes": [], "source": f"https://www.lesswrong.com/posts/{POST_ID}"}

if "--diff" in sys.argv:
    import difflib
    plain = lambda bs: [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(x))).strip()
                        for b in bs for x in ([b.get("html")] if b.get("html") else b.get("items", []) or [b.get("text", "")]) if x]
    for line in difflib.unified_diff(plain(old["blocks"]), plain(blocks), "site", "lesswrong", n=0, lineterm=""):
        print(line[:400])

json.dump(post, open(OUT, "w"), ensure_ascii=False, indent=1)
from collections import Counter
print("convert_lw:", dict(Counter(b["type"] for b in blocks)), "byline", byline)
