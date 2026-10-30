#!/usr/bin/env python3
"""Add the later scene states' data to public/geology/data/scene.json (run after build_scene.py):
  stage2[i]   - adapter i's stage-two factor-chart coordinates (companion stages.json; each stage is
                its own orthonormal frame, so compare shapes, not positions)
  empty       - the widest empty direction of the five-factor chart, as a unit vector in chart
                coordinates, with its gap to the nearest adapter (analysis/alien_fa.json#alien_fa)
Nothing is typed by hand; every value is read from the files named in "sources"."""
import json, sys
SITE = sys.argv[1] if len(sys.argv) > 1 else "/home/vibe12/projects/mindscapes-site"
PC = "/home/vibe12/projects/persona-curvature/qwen35"
p = f"{SITE}/public/geology/data/scene.json"
d = json.load(open(p))
st = json.load(open(f"{SITE}/public/persona/data/stages.json"))
s2 = st["coords"]["stage2"]
for a in d["adapters"]:
    c = s2.get(a["slug"])
    a["stage2"] = [round(x, 4) for x in c] if c else None
al = json.load(open(f"{PC}/analysis/alien_fa.json"))["alien_fa"]
assert abs(sum(x * x for x in al["u"]) - 1) < 1e-6
d["empty"] = {"u": [round(x, 5) for x in al["u"]], "gap_deg": round(al["gap_deg"], 1),
              "nearest": al["nearest"][0]["trait"]}
d["sources"]["stage2"] = f"{SITE}/public/persona/data/stages.json#coords.stage2"
d["sources"]["empty"] = f"{PC}/analysis/alien_fa.json#alien_fa"
# voices where the persona gives way and the Assistant answers ("As an AI, I don't..."):
# flagged from the answer text itself, so the scene can show them without a caption
import re
BREAK = re.compile(r"\bAs an AI\b|\bI'?m an AI\b|\bI am an AI\b|\bI don't have personal\b|\bAs a language model\b")
for a in d["adapters"]:
    a["breaks"] = bool(a.get("voice") and BREAK.search(a["voice"]["text"]))
json.dump(d, open(p, "w"), separators=(",", ":"))
n2 = sum(1 for a in d["adapters"] if a["stage2"])
print(f"scene extras: {sum(a['breaks'] for a in d['adapters'])} breaking voices; stage2 for {n2} adapters, empty gap {d['empty']['gap_deg']} deg (nearest {d['empty']['nearest']})")
