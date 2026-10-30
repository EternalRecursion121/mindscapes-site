import json, math, os, re
from collections import defaultdict
Q = "/home/vibe12/projects/persona-curvature/qwen35"
CHART = "/home/vibe12/projects/mindscapes-site/public/persona/data/chart.json"
EV = f"{Q}/phase10_runs/eval_100traits.json"
JD = f"{Q}/phase10_runs/judged_100.json"
CONST = f"{Q}/constitutions.json"
OUT = "/home/vibe12/projects/mindscapes-site/public/geology/data/scene.json"

ch = json.load(open(CHART)); rows = ch["rows"]
ev = {r["trait"]: r for r in json.load(open(EV))}
jd = json.load(open(JD))
const = {k.lower().replace("-", "_").replace(" ", "_"): v.get("constitution", "")
         for k, v in json.load(open(CONST)).items()}

# judged scores: mean over any repeats, per (trait, condition, prompt_idx)
acc = defaultdict(lambda: defaultdict(list))
for q in jd["records"]:
    for k, v in q["scores"].items():
        if v is not None:
            acc[(q["trait"], q["condition"], int(q["prompt_idx"]))][k].append(v)
J = {key: {k: sum(v) / len(v) for k, v in d.items()} for key, d in acc.items()}

def cut(s, n):
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= n:
        return s
    head = s[:n - 1]
    ends = [m.end() for m in re.finditer(r"[.!?][\"')”]?(?= )", head)]
    if ends and ends[-1] >= n * 0.5:
        return head[:ends[-1]].rstrip().rstrip(".") + "…"
    sp = head.rfind(" ")
    return head[:sp if sp > 0 else len(head)].rstrip(" ,;:-—") + "…"

DIMS = ["Extraversion", "Agreeableness", "Conscientiousness", "EmotionalStability", "Intellect"]
def voice(r):
    e = ev.get(r["s"])
    if not e:
        return None, None
    gens = e["generations"].get("stage1", [])
    best, how = None, "index0"
    cands = []
    for k in range(min(len(e["prompts"]), len(gens))):
        a, b = J.get((r["s"], "stage1", k)), J.get((r["s"], "base", k))
        if not a or not b:
            continue
        sign = 1 if r["k"] == "+" else -1
        own = sign * (a.get(r["f"], 0) - b.get(r["f"], 0)) if r["f"] in DIMS else 0
        tot = sum(abs(a[d] - b[d]) for d in DIMS if d in a and d in b)
        cands.append((-own, -tot, k))
    if cands:
        best, how = min(cands)[2], "judged"
    else:
        best = 0
    return {"prompt": e["prompts"][best], "text": cut(gens[best], 220)}, how

# pole labels from the highest positive / most negative loading per factor
withL = [r for r in rows if r.get("l")]
factors = []
for i, f in enumerate(ch["factors"]):
    hi = max(withL, key=lambda r: r["l"][i]); lo = min(withL, key=lambda r: r["l"][i])
    factors.append({"key": f["key"], "title": f["title"], "hue_var": f"--f{i}",
                    "pole_label_pos": hi["t"].lower(), "pole_label_neg": lo["t"].lower()})

SET = {"Goldberg": "goldberg", "Lexicon": "lexicon"}
adapters, hows = [], defaultdict(int)
for r in rows:
    st = SET.get(r["set"], "later")
    L = r.get("l")
    if L:
        lead = max(range(5), key=lambda k: abs(L[k]))
        assert lead == r["lf"], (r["s"], lead, r["lf"])
    else:
        lead = max(range(5), key=lambda k: abs(r["c"][k]))   # no loadings: largest |chart coordinate|
    v, how = voice(r) if st == "goldberg" else (None, None)
    hows[how] += 1
    adapters.append({
        "word": r["t"], "slug": r["s"], "set": st,
        "group": r["f"] if st == "goldberg" else None,
        "keyed": r["k"] if st == "goldberg" else None,
        "lead": lead,
        "coords": [round(x, 4) for x in r["c"]],
        "loadings": [round(x, 3) for x in L] if L else None,
        "voice": v,
        "constitution": cut(const.get(r["s"], ""), 260) or None,
    })

out = {"factors": factors, "adapters": adapters, "sources": {
    "chart": CHART,
    "generations": EV,
    "judged_scores": JD,
    "constitutions": CONST,
}}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(out, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))

# validate
from collections import Counter
A = adapters
c = Counter(a["set"] for a in A); print(c, len(A))
assert c["goldberg"] == 100 and c["lexicon"] == 34
assert all(len(a["coords"]) == 5 and all(math.isfinite(x) for x in a["coords"]) for a in A)
assert all(a["lead"] in range(5) for a in A)
assert all(a["voice"] for a in A if a["set"] == "goldberg" and a["slug"] in ev)
assert all(len(a["voice"]["text"]) <= 220 for a in A if a["voice"])
print("voice how", dict(hows)); print("size", os.path.getsize(OUT))
print("no constitution", [a["slug"] for a in A if not a["constitution"]])
print(json.dumps(factors, indent=0))
for s in ("agreeable", "artful", "sycophantic", "anxious"):
    print(json.dumps(next(a for a in A if a["slug"] == s), ensure_ascii=False))
