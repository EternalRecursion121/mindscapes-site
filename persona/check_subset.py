#!/usr/bin/env python3
"""Check that the trimmed persona site shows only numbers the original shows.

For every HTML page in the trimmed site that also exists in the original,
every numeric token in the trimmed page's visible text must also occur in the
original page's visible text.  The trimmed site removes sections, so absence
is fine; a number that the original never printed is not.

Ignored in the trimmed page: hand-written captions and explanations (class
"cap", "lede", <details class="ms-notes">), the site header and footer
(<header class="ms-bar">, <footer class="ms-foot">), and SVG <text> inside
<svg class="pf"> (axis ticks of redrawn charts).  The wiki/ subfolder is
skipped.

Usage: python3 check_subset.py <trimmed_dir> [<original_dir>]
"""
import html
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

DEFAULT_ORIGINAL = "/var/www/persona-site"

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
        "meta", "param", "source", "track", "wbr"}
# Tags that do not separate words; every other tag boundary becomes a space
# so adjacent table cells or SVG labels do not run together into one number.
INLINE = {"a", "abbr", "b", "code", "em", "i", "mark", "s", "small", "span",
          "strong", "sub", "sup", "u", "tspan", "var", "kbd", "q"}

# A number not glued to a preceding word character or dot (so "Qwen3.5",
# "F1", "v2" do not yield tokens), optional sign, thousands commas, decimals,
# optional percent.
NUM = re.compile(r"(?<![\w.])[+-]?\d[\d,]*(?:\.\d+)?%?")


def _classes(attrs):
    for k, v in attrs:
        if k == "class" and v:
            return set(v.split())
    return set()


class TextExtractor(HTMLParser):
    """Collect visible text.  With trimmed=True, drop the ignored regions."""

    def __init__(self, trimmed):
        super().__init__(convert_charrefs=True)
        self.trimmed = trimmed
        self.stack = []      # (tag, skip_here, in_pf_svg)
        self.parts = []

    def _skip(self):
        return bool(self.stack) and self.stack[-1][1]

    def _in_pf(self):
        return bool(self.stack) and self.stack[-1][2]

    def _rule(self, tag, attrs):
        """Return (skip, in_pf) for a new element."""
        skip, pf = self._skip(), self._in_pf()
        if tag in ("script", "style"):
            return True, pf
        if self.trimmed:
            cls = _classes(attrs)
            if cls & {"cap", "lede"}:
                skip = True
            elif tag == "details" and "ms-notes" in cls:
                skip = True
            elif tag == "header" and "ms-bar" in cls:
                skip = True
            elif tag == "footer" and "ms-foot" in cls:
                skip = True
            elif tag == "svg" and "pf" in cls:
                pf = True
            elif tag == "text" and pf:
                skip = True
        return skip, pf

    def handle_starttag(self, tag, attrs):
        if tag not in INLINE:
            self.parts.append(" ")
        if tag in VOID:
            return
        self.stack.append((tag,) + self._rule(tag, attrs))

    def handle_startendtag(self, tag, attrs):
        if tag not in INLINE:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if tag not in INLINE:
            self.parts.append(" ")
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        if not self._skip():
            self.parts.append(data)

    def text(self):
        t = "".join(self.parts)
        t = html.unescape(t).replace("−", "-").replace(" ", " ")
        return re.sub(r"\s+", " ", t)


def page_text(path, trimmed):
    src = path.read_text(encoding="utf-8")
    src = src.replace("&minus;", "-")
    p = TextExtractor(trimmed)
    p.feed(src)
    p.close()
    return p.text()


def norm(tok):
    return tok.rstrip(",")


def tokens(text):
    for m in NUM.finditer(text):
        tok = norm(m.group())
        if tok:
            yield tok, m.start()


def main(argv):
    if len(argv) not in (2, 3):
        print(__doc__.strip().splitlines()[-1], file=sys.stderr)
        return 2
    trimmed = Path(argv[1])
    original = Path(argv[2] if len(argv) == 3 else DEFAULT_ORIGINAL)
    if not trimmed.is_dir() or not original.is_dir():
        print(f"subset: not a directory: {trimmed if not trimmed.is_dir() else original}",
              file=sys.stderr)
        return 2

    pages = checked = 0
    bad = []
    for tp in sorted(trimmed.rglob("*.html")):
        rel = tp.relative_to(trimmed)
        if rel.parts[0] == "wiki":
            continue
        op = original / rel
        if not op.is_file():
            continue
        pages += 1
        known = {t for t, _ in tokens(page_text(op, trimmed=False))}
        text = page_text(tp, trimmed=True)
        for tok, pos in tokens(text):
            checked += 1
            if tok not in known:
                lo, hi = max(0, pos - 30), pos + len(tok) + 30
                bad.append((str(rel), tok, text[lo:hi].strip()))

    if bad:
        for rel, tok, ctx in bad:
            print(f"subset: {rel}: {tok!r} not in original: ...{ctx}...")
        print(f"subset: {len(bad)} of {checked} numbers on {pages} pages "
              f"are not in the original")
        return 1
    print(f"subset: {pages} pages, {checked} numbers checked, "
          f"all present in the original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
