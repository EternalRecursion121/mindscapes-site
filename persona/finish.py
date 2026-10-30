#!/usr/bin/env python3
"""Last pass over public/persona: turn links to pages that were not built (wiki pages
left out of the public build) into plain text, then refuse to finish if anything
that should not be public is still there."""
import os
import re
import sys

out = sys.argv[1]
files = {os.path.relpath(os.path.join(d, f), out) for d, _, fs in os.walk(out) for f in fs}
A = re.compile(r'<a\b([^>]*?)href="([^"#?:]+\.html)(#[^"]*)?"([^>]*)>(.*?)</a>', re.S)
unlinked = 0
for rel in sorted(f for f in files if f.endswith(".html")):
    p = os.path.join(out, rel)
    s = open(p, encoding="utf-8").read()

    def fix(m):
        global unlinked
        target = os.path.normpath(os.path.join(os.path.dirname(rel), m.group(2)))
        if target in files:
            return m.group(0)
        unlinked += 1
        return f'<span class="gone">{m.group(5)}</span>'
    t = A.sub(fix, s)
    if t != s:
        open(p, "w", encoding="utf-8").write(t)

bad = []
for rel in files:
    if rel.endswith((".html", ".json", ".csv", ".js", ".css")):
        s = open(os.path.join(out, rel), encoding="utf-8", errors="replace").read()
        for pat in (r"178-105-127-71", r"/home/vibe12", r"davids-review"):
            if re.search(pat, s):
                bad.append(f"{rel}: {pat}")
print(f"finish: {len(files)} files, {unlinked} links to unbuilt pages made plain text")
if bad:
    print("finish: NOT PUBLIC-SAFE:\n  " + "\n  ".join(sorted(bad)), file=sys.stderr)
    sys.exit(1)
