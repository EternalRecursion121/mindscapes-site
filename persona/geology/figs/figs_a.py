#!/usr/bin/env python
"""
figs_a.py -- Persona Geology figures 1-5, redrawn for the black Mindscapes page.

Run:  /home/vibe12/projects/persona-curvature/qwen35/.venv/bin/python figs_a.py [01 02 ...]

Style: STYLE.md beside this file. Every number is read from the analysis files in
/home/vibe12/projects/persona-curvature/qwen35 (named per figure below); nothing is typed in.

fig-01  illustration           -> luminance-inverted original (HLS lightness flipped, hue kept)
fig-02  3D PC scatter + curves -> luminance-inverted original (the rule that places the
                                  intermediate knots of the pole curves has no source file)
fig-03  facets on best pairs   -> redraw: analysis/viz_fa.json, analysis/best_axis_pairs.json
fig-04  congruence / 5 vs 9 / eigenvalues vs random
                               -> redraw: results/fa_qwen35.json
fig-05  real vs permuted vs shuffled zoos
                               -> redraw: results/gram_sketch100.npz,
                                  results/gram_data_null_{permuted,shuffled}_p100_matched.npz,
                                  results/fa_qwen35_null_permuted.json, analysis/fa_nulls.json
"""
import json, os, sys, zipfile, re
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.lines import Line2D
from matplotlib.patches import Patch, Rectangle
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
Q = "/home/vibe12/projects/persona-curvature/qwen35"
SITE = os.path.abspath(os.path.join(HERE, "..", "..", ".."))   # this checkout
DOCX = os.path.join(os.environ.get("GEOLOGY_DOCX_DIR", os.path.join(SITE, "blogpost")),
                    "Persona Geology_ Underlying Structure in Character Training Adapters.docx")
OUT = os.path.join(HERE, "out")
ORIG = os.path.join(HERE, "orig")
WEBP = os.path.join(SITE, "public", "geology", "figures")

# ---------------------------------------------------------------------------- style
BG = "#141414"   # the page's ground; figures are saved transparent and only fills that must hide what is behind use it
INK = "#ECE8F1"
DIM = "#9A95A3"
FAINT = "#6B6773"
HAIR = (236 / 255, 232 / 255, 241 / 255, 0.35)
GRID = (236 / 255, 232 / 255, 241 / 255, 0.08)
CORAL, BLUE, LILAC, AMBER, TEAL = "#EF8463", "#8FB0EE", "#B99AF2", "#F2BE6A", "#5CC9B1"
B5_COL = {"Agreeableness": CORAL, "Conscientiousness": BLUE, "EmotionalStability": LILAC,
          "Extraversion": AMBER, "Intellect": TEAL}
B5_NAME = {"Agreeableness": "Agreeableness", "Conscientiousness": "Conscientiousness",
           "EmotionalStability": "Emotional Stability", "Extraversion": "Extraversion",
           "Intellect": "Intellect"}
LW = 1.6
W = 8.0          # inches; PNG at 400 dpi (2x), WebP 1600 px wide
DPI_PNG = 400

FONT = os.path.join(HERE, "fonts", "JetBrainsMono-Regular.ttf")
if not os.path.exists(FONT):
    import urllib.request
    os.makedirs(os.path.dirname(FONT), exist_ok=True)
    urllib.request.urlretrieve(
        "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf", FONT)
font_manager.fontManager.addfont(FONT)
MONO = font_manager.FontProperties(fname=FONT).get_name()
plt.rcParams.update({
    "font.family": MONO, "font.size": 10, "text.color": INK,
    "axes.facecolor": BG, "figure.facecolor": BG, "savefig.facecolor": BG,
    "axes.edgecolor": HAIR, "axes.linewidth": 0.8, "axes.labelcolor": DIM,
    "xtick.color": HAIR, "ytick.color": HAIR, "xtick.labelcolor": DIM, "ytick.labelcolor": DIM,
    "xtick.major.width": 0.8, "ytick.major.width": 0.8, "xtick.major.size": 3.5,
    "ytick.major.size": 3.5, "xtick.labelsize": 10, "ytick.labelsize": 10,
    "axes.spines.top": False, "axes.spines.right": False,
    "hatch.linewidth": 0.8, "legend.frameon": False, "axes.unicode_minus": True,
    "svg.fonttype": "none",
})
T_PANEL, T_AXIS, T_TICK, T_LEG, T_NOTE = 10.5, 9.5, 10, 9.5, 8.5


TRACK = 0.0   # plain uppercase, to match figs_b and figs_c


def tracked(ax, x, y, s, size=None, color=INK, ha="left", transform=None):
    """Upper-case, letter-spaced text.  JetBrains Mono has a fixed 0.6 em advance, so
    each glyph is placed at (0.6 + TRACK) em steps from (x, y) in `transform` coords."""
    from matplotlib.transforms import offset_copy
    size = size or T_PANEL
    s = s.upper()
    step = (0.6 + TRACK) * size                     # points
    width = step * len(s) - TRACK * size
    x0 = {"left": 0.0, "center": -width / 2, "right": -width}[ha]
    tr = transform if transform is not None else ax.transAxes
    fig = ax.figure
    for i, ch in enumerate(s):
        if ch == " ":
            continue
        t = offset_copy(tr, fig=fig, x=x0 + i * step, y=0, units="points")
        fig.text(x, y, ch, transform=t, fontsize=size, color=color, ha="left", va="baseline")


def panel_title(ax, s, x=0.0, pad=10, size=None, color=INK, ha="left"):
    """Title above the axes; x in axes fraction, pad in points."""
    from matplotlib.transforms import offset_copy
    tr = offset_copy(ax.transAxes, fig=ax.figure, x=0, y=pad, units="points")
    tracked(ax, x, 1.0, s, size=size, color=color, ha=ha, transform=tr)


def ax_label(ax, x=None, y=None, pad=6):
    if x is not None:
        ax.set_xlabel(x.upper(), fontsize=T_AXIS, color=DIM, labelpad=pad)
    if y is not None:
        ax.set_ylabel(y.upper(), fontsize=T_AXIS, color=DIM, labelpad=pad)


def J(rel):
    with open(os.path.join(Q, rel)) as fh:
        return json.load(fh)


def save(fig, nn):
    os.makedirs(OUT, exist_ok=True)
    png = os.path.join(OUT, f"fig-{nn}.png")
    fig.savefig(png, dpi=DPI_PNG, transparent=True)
    plt.close(fig)
    to_webp(png, nn)
    return png


def to_webp(png, nn):
    im = Image.open(png).convert("RGBA")
    h = round(im.height * 1600 / im.width)
    im.resize((1600, h), Image.LANCZOS).save(os.path.join(WEBP, f"fig-{nn}.webp"), "WEBP",
                                            quality=88, method=6)


def fmt_c(v):
    """+.66 / -.11 style, from the value."""
    s = f"{v:+.2f}"
    return s.replace("0.", ".").replace("-", "−")


# ---------------------------------------------------------------------------- originals
def extract_originals():
    """word/media images in document order -> orig/fig-NN.png."""
    os.makedirs(ORIG, exist_ok=True)
    z = zipfile.ZipFile(DOCX)
    rels = z.read("word/_rels/document.xml.rels").decode()
    rmap = {}
    for m in re.finditer(r"<Relationship [^>]*>", rels):
        tag = m.group(0)
        i = re.search(r'Id="([^"]+)"', tag); t = re.search(r'Target="([^"]+)"', tag)
        if i and t:
            rmap[i.group(1)] = t.group(1)
    ids = re.findall(r'r:embed="(rId\d+)"', z.read("word/document.xml").decode())
    for n, r in enumerate(ids, 1):
        p = os.path.join(ORIG, f"fig-{n:02d}.png")
        if not os.path.exists(p):
            with open(p, "wb") as fh:
                fh.write(z.read("word/" + rmap[r]))


def invert_lightness(src, dst_png, nn):
    """HLS lightness inversion with hue and saturation kept.  In HLS, chroma
    (max-min) is symmetric under L -> 1-L, so the exact inversion is a uniform
    per-pixel shift of all three channels by 1 - (max+min)."""
    im = Image.open(src)
    a = np.asarray(im.convert("RGBA"), float) / 255.0
    rgb, alpha = a[..., :3], a[..., 3:4]
    rgb = rgb * alpha + (1 - alpha)                       # composite on white first
    mx, mn = rgb.max(-1, keepdims=True), rgb.min(-1, keepdims=True)
    out = np.clip(rgb + 1.0 - (mx + mn), 0, 1)
    # the inverted picture sits on black; keep its light as opacity so it lies on the page's ground instead
    al = out.max(-1, keepdims=True)
    out = np.concatenate([np.where(al > 1e-4, out / np.maximum(al, 1e-4), 0.0), al], -1)
    img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
    os.makedirs(OUT, exist_ok=True)
    img.save(dst_png)
    to_webp(dst_png, nn)


def fig01():
    invert_lightness(os.path.join(ORIG, "fig-01.png"), os.path.join(OUT, "fig-01.png"), "01")


def fig02():
    invert_lightness(os.path.join(ORIG, "fig-02.png"), os.path.join(OUT, "fig-02.png"), "02")


# ---------------------------------------------------------------------------- fig-03
def load_chart():
    v = J("analysis/viz_fa.json")
    titles = list(v["factor_titles"])
    titles[titles.index("Fearful withdrawal")] = "Timidity"
    X = np.asarray(v["coords"], float)
    assert X.shape == (134, 5)
    X = X - X.mean(0, keepdims=True)                      # mean-centred over the 134
    # The stored FearfulWithdrawal axis is positive at the bold pole; the post signs it so
    # timid words score high (fig-03 footnote, and fig-04's -.40 / -.34 row).
    X[:, titles.index("Timidity")] *= -1
    return v, titles, X


def fig03():
    v, titles, X = load_chart()
    bp = J("analysis/best_axis_pairs.json")["groups"]
    order = ["Agreeableness", "Conscientiousness", "EmotionalStability", "Extraversion", "Intellect"]
    fig = plt.figure(figsize=(W, 6.05))
    L, B, w, h, hg, vg = 0.085, 0.085, 0.235, 0.335, 0.085, 0.13
    lim = (-1.22, 1.22)
    n_other = None
    for n, g in enumerate(order):
        r, c = divmod(n, 3)
        ax = fig.add_axes([L + c * (w + hg), B + (1 - r) * (h + vg), w, h])
        pair = bp[g][0]["pair"]
        xi, yi = titles.index(pair[0]), titles.index(pair[1])
        sel = [i for i in range(134) if v["factor"][i] == g]
        rest = [i for i in range(134) if v["factor"][i] != g]
        n_other = len(rest)
        pos = [i for i in sel if v["keyed"][i] == "+"]
        neg = [i for i in sel if v["keyed"][i] == "-"]
        col = B5_COL[g]
        ax.axhline(0, color=GRID, lw=0.8, zorder=0)
        ax.axvline(0, color=GRID, lw=0.8, zorder=0)
        ax.axhline(0, color=(1, 1, 1, 0.07), lw=0.8, zorder=0)
        ax.axvline(0, color=(1, 1, 1, 0.07), lw=0.8, zorder=0)
        ax.scatter(X[rest, xi], X[rest, yi], s=7, c=FAINT, edgecolors="none", alpha=0.75, zorder=1)
        ax.scatter(X[neg, xi], X[neg, yi], s=30, facecolors=BG, edgecolors=col, linewidths=1.2,
                   zorder=3)
        ax.scatter(X[pos, xi], X[pos, yi], s=34, c=col, edgecolors=BG, linewidths=0.6, zorder=4)
        mn = X[neg][:, [xi, yi]].mean(0)
        mp = X[pos][:, [xi, yi]].mean(0)
        ax.annotate("", xy=mp, xytext=mn, zorder=6,
                    arrowprops=dict(arrowstyle="-|>,head_length=0.55,head_width=0.28", color=INK,
                                    lw=LW, shrinkA=5, shrinkB=1))
        ax.plot([mn[0]], [mn[1]], "o", ms=8.5, mfc=BG, mec=INK, mew=1.6, zorder=7)
        ax.set_xlim(lim); ax.set_ylim(lim)
        ax.set_xticks([-1, 0, 1]); ax.set_yticks([-1, 0, 1])
        ax.set_xticklabels(["−1", "0", "1"]); ax.set_yticklabels(["−1", "0", "1"])
        ax.set_aspect("equal", adjustable="box")
        for sp in ("left", "bottom"):
            ax.spines[sp].set_color(HAIR)
        ax_label(ax, pair[0], pair[1], pad=3)
        panel_title(ax, B5_NAME[g], x=0.5, pad=12, color=col, ha="center")
    # legend panel
    lx = L + 2 * (w + hg) - 0.01
    lax = fig.add_axes([lx, B - 0.02, 0.30, h + 0.02]); lax.axis("off")
    lax.set_xlim(0, 1); lax.set_ylim(0, 1)
    rows = [0.90, 0.76, 0.60, 0.44]
    lax.scatter([0.06], [rows[0]], s=40, c=INK, edgecolors=BG, linewidths=0.6)
    lax.scatter([0.06], [rows[1]], s=36, facecolors=BG, edgecolors=INK, linewidths=1.2)
    lax.annotate("", xy=(0.14, rows[2]), xytext=(0.03, rows[2]), annotation_clip=False,
                 arrowprops=dict(arrowstyle="-|>,head_length=0.5,head_width=0.25", color=INK,
                                 lw=LW, shrinkA=4, shrinkB=0))
    lax.plot([0.03], [rows[2]], "o", ms=6.5, mfc=BG, mec=INK, mew=1.4, zorder=5, clip_on=False)
    lax.scatter([0.06], [rows[3]], s=8, c=FAINT, edgecolors="none")
    labs = ["positively keyed word", "negatively keyed word",
            "mean of − pole →\nmean of + pole", f"the other {n_other} adapters"]
    for y, s in zip(rows, labs):
        lax.text(0.17, y, s, va="center", ha="left", fontsize=T_LEG, color=DIM, linespacing=1.2)
    lax.text(0.0, 0.22, "Coordinates mean-centred\nover the 134. Timidity is\nsigned so timid words\nscore high.",
             va="top", ha="left", fontsize=T_NOTE, color=FAINT, linespacing=1.35)
    return save(fig, "03")


# ---------------------------------------------------------------------------- fig-04
B5_ORDER = ["A", "C", "ES", "E", "I"]
B5_LONG = {"A": "Agreeableness", "C": "Conscientiousness", "ES": "Emotional Stability",
           "E": "Extraversion", "I": "Intellect"}
B5_TICK = {"A": "Agreeable-\nness", "C": "Conscien-\ntiousness", "ES": "Emotional\nStability",
           "E": "Extra-\nversion", "I": "Intellect"}


def congruence(fa, sol):
    labels = fa["targets"]["labels"]
    co = np.asarray(fa["solutions"][sol]["congruence_oblimin"], float)
    return co[:, [labels.index(k) for k in B5_ORDER]]


def fig04():
    fa = J("results/fa_qwen35.json")
    v, titles, _ = load_chart()
    co5 = congruence(fa, "centred_k5")
    co5[titles.index("Timidity")] *= -1        # same signing as the chart (timid scores high)
    co9 = congruence(fa, "centred_k9")
    best5 = np.abs(co5).max(0)
    best9 = np.abs(co9).max(0)
    eig = np.asarray(fa["correlation_matrix"]["centred_eigenvalues"], float)[:30]
    grid = {g["N"]: g for g in fa["n_factors"]["parallel_analysis_centred"]["grid"]}

    fig = plt.figure(figsize=(W, 7.6))
    # (a) heatmap
    ax = fig.add_axes([0.175, 0.625, 0.335, 0.31])
    cmap = LinearSegmentedColormap.from_list("cb", [BLUE, BG, CORAL])
    ax.imshow(co5, cmap=cmap, vmin=-0.8, vmax=0.8, aspect="auto")
    for i in range(5):
        for j in range(5):
            val = co5[i, j]
            strong = abs(val) >= 0.3
            ax.text(j, i, fmt_c(val), ha="center", va="center", fontsize=9.5,
                    color=INK if strong else DIM)
        ax.add_patch(Rectangle((i - 0.5, i - 0.5), 1, 1, fill=False, ec=INK, lw=1.2, zorder=5))
    ax.set_xticks(range(5)); ax.set_xticklabels([B5_LONG[k] for k in B5_ORDER], fontsize=8.2,
                                                 rotation=32, ha="right", rotation_mode="anchor")
    ax.set_yticks(range(5)); ax.set_yticklabels(titles, fontsize=9.5)
    ax.tick_params(length=0, pad=4)
    for sp in ax.spines.values():
        sp.set_visible(False)
    panel_title(ax, "a / Congruence with the Big Five", x=-0.47)
    cax = fig.add_axes([0.525, 0.625, 0.012, 0.31])
    cb = fig.colorbar(ax.images[0], cax=cax, ticks=[-0.8, -0.4, 0, 0.4, 0.8])
    cb.outline.set_visible(False)
    cb.ax.set_yticklabels([f"{t:.1f}".replace("-", "−") for t in [-0.8, -0.4, 0, 0.4, 0.8]],
                          fontsize=8)
    cb.ax.tick_params(length=2, color=HAIR)

    # (b) five vs nine
    ax = fig.add_axes([0.665, 0.625, 0.31, 0.31])
    x = np.arange(5); bw = 0.36
    ax.bar(x - bw / 2, best5, bw, color=(*matplotlib.colors.to_rgb(INK), 0.28), edgecolor=INK,
           linewidth=1.1, label="five factors", zorder=2)
    ax.bar(x + bw / 2, best9, bw, color=BG, edgecolor=(*matplotlib.colors.to_rgb(INK), 0.5),
           hatch="///", linewidth=0.8, label="nine factors", zorder=2)
    for xi, a, b in zip(x, best5, best9):
        ax.text(xi - bw / 2, a + 0.015, fmt_c(a).lstrip("+"), ha="center", va="bottom",
                fontsize=7.6, color=INK)
        ax.text(xi + bw / 2, b + 0.015, fmt_c(b).lstrip("+"), ha="center", va="bottom",
                fontsize=7.6, color=DIM)
    ax.axhline(0.85, color=DIM, lw=1.0, ls=(0, (4, 3)), zorder=1)
    ax.text(4.55, 0.865, "conventional\nmatch (0.85)", ha="right", va="bottom", fontsize=7.6,
            color=DIM, linespacing=1.15)
    ax.set_xlim(-0.6, 4.6); ax.set_ylim(0, 1.08)
    ax.set_xticks(x); ax.set_xticklabels(B5_ORDER)
    ax.set_yticks([0, 0.2, 0.4, 0.6, 0.8, 1.0])
    ax_label(ax, "Big Five target", "Best congruence")
    ax.legend(loc="upper left", fontsize=8.2, labelcolor=DIM, ncol=1, handlelength=1.4,
              bbox_to_anchor=(-0.01, 1.03), handleheight=0.9, labelspacing=0.35)
    panel_title(ax, "b / Five vs nine factors", x=-0.2)

    # (c) eigenvalues vs random
    ax = fig.add_axes([0.105, 0.085, 0.87, 0.355])
    k = np.arange(1, len(eig) + 1)
    ax.axvspan(0.5, 5.5, color=(*matplotlib.colors.to_rgb(TEAL), 0.10), lw=0, zorder=0)
    ax.text(3.0, 26.5, "the five\nwe extract", ha="center", va="top", fontsize=8.2, color=TEAL,
            linespacing=1.2)
    ax.axhline(1, color=DIM, lw=0.9, ls=(0, (4, 3)), zorder=1)
    styles = {150: (0, (1, 2.2)), 1528: (0, (5, 2.5)), 20000: (0, (6, 2, 1.2, 2))}
    shades = {150: DIM, 1528: INK, 20000: FAINT}
    for N, ls in styles.items():
        g = grid[N]
        nul = np.asarray(g["null_unreduced_95pct"], float)
        ax.plot(np.arange(1, len(nul) + 1), nul, color=shades[N], lw=1.3, ls=ls, zorder=2,
                label=f"random, N = {N:,} ({g['k_unreduced_95pct']} kept)")
    ax.plot(k, eig, "-o", color=INK, lw=LW, ms=4.2, mfc=INK, mec=BG, mew=0.6, zorder=4,
            label="adapter zoo")
    ax.set_yscale("log", base=2)
    ax.set_yticks([1, 2, 4, 8, 16]); ax.set_yticklabels(["1", "2", "4", "8", "16"])
    ax.minorticks_off()
    ax.set_ylim(0.72, 30); ax.set_xlim(0.5, 30.7)
    ax.set_xticks([1, 5, 9, 14, 20, 25, 30])
    ax_label(ax, "Component", "Eigenvalue (log scale)")
    h, l = ax.get_legend_handles_labels()
    ax.legend(h[::-1], l[::-1], loc="upper right", fontsize=8.6, labelcolor=DIM, handlelength=2.6)
    panel_title(ax, "c / Eigenvalues vs random data", x=-0.075)
    return save(fig, "04")


# ---------------------------------------------------------------------------- fig-05
def pca_pct(G):
    """Eigenvalues of the double-centred Gram as % of its trace (reproduces
    analysis/scree_null_matched.json#real/permuted/shuffled, which stores only 20)."""
    p = G.shape[0]
    H = np.eye(p) - np.ones((p, p)) / p
    e = np.sort(np.linalg.eigvalsh(H @ G @ H))[::-1]
    return 100.0 * e / e.sum()


def fig05():
    sn = J("analysis/scree_null_matched.json")
    arms = {}
    for name, f in (("real", "gram_sketch100.npz"),
                    ("permuted", "gram_data_null_permuted_p100_matched.npz"),
                    ("shuffled", "gram_data_null_shuffled_p100_matched.npz")):
        G = np.load(os.path.join(Q, "results", f), allow_pickle=True)["G"]
        e = pca_pct(np.asarray(G, float))
        assert np.allclose(e[:len(sn[name])], sn[name], atol=1e-6), name
        assert G.shape[0] == sn["n"]
        arms[name] = e[:30]
    nul = J("results/fa_qwen35_null_permuted.json")["n_factors"]["parallel_analysis_centred"]["grid"]
    g1528 = next(g for g in nul if g["N"] == 1528)
    null1528 = np.asarray(g1528["null_unreduced_95pct"], float)
    fn = J("analysis/fa_nulls.json")["arms"]
    order = ["E", "A", "C", "ES", "I"]
    bc = {a: np.array([fn[a]["best_congruence_per_big_five_target"][t] for t in order])
          for a in ("real", "permuted", "shuffled")}

    fig = plt.figure(figsize=(W, 3.75))
    ax = fig.add_axes([0.085, 0.165, 0.41, 0.70])
    k = np.arange(1, 31)
    ax.plot(np.arange(1, len(null1528) + 1), null1528, color=DIM, lw=1.2, ls=(0, (5, 2.5)), zorder=1)
    ax.text(12.4, null1528[-1] * 1.03, f"random data,\nN = {g1528['N']:,}", fontsize=7.8,
            color=DIM, va="bottom", ha="left", linespacing=1.15)
    ax.plot(k, arms["shuffled"], ":", color=FAINT, lw=LW, marker="^", ms=4.2, mfc=FAINT, mec=BG,
            mew=0.5, zorder=2, label="chosen and rejected shuffled")
    ax.plot(k, arms["permuted"], "--", color=CORAL, lw=LW, marker="s", ms=3.8, mfc=BG, mec=CORAL,
            mew=1.1, zorder=3, label="intact datasets, wrong trait names")
    ax.plot(k, arms["real"], "-", color=INK, lw=LW, marker="o", ms=4.0, mfc=INK, mec=BG, mew=0.5,
            zorder=4, label="real data, real trait names")
    ax.set_yscale("log", base=2)
    ax.set_yticks([1, 2, 4, 8, 16]); ax.set_yticklabels(["1", "2", "4", "8", "16"])
    ax.minorticks_off()
    ax.set_ylim(0.6, 17); ax.set_xlim(0.3, 30.7)
    ax.set_xticks([1, 5, 10, 15, 20, 25, 30])
    ax_label(ax, "Component", "Eigenvalue (log scale)")
    h, l = ax.get_legend_handles_labels()
    ax.legend(h[::-1], l[::-1], loc="upper right", fontsize=8.0, labelcolor=DIM, handlelength=2.4,
              bbox_to_anchor=(1.03, 1.03))
    panel_title(ax, f"a / Eigenvalues, {sn['n']} adapters per zoo", x=-0.15, size=9.2)

    ax = fig.add_axes([0.6, 0.165, 0.385, 0.70])
    x = np.arange(5); bw = 0.27
    rgba = lambda c, a: (*matplotlib.colors.to_rgb(c), a)
    ax.bar(x - bw, bc["real"], bw, color=rgba(INK, 0.28), edgecolor=INK, lw=1.1, zorder=2,
           label="real")
    ax.bar(x, bc["permuted"], bw, color=rgba(CORAL, 0.28), edgecolor=CORAL, lw=1.1, hatch="///",
           zorder=2, label="permuted")
    ax.bar(x + bw, bc["shuffled"], bw, color=rgba(FAINT, 0.28), edgecolor=FAINT, lw=1.1, hatch="..",
           zorder=2, label="shuffled")
    for xi, val in zip(x, bc["real"]):
        ax.text(xi - bw, val + 0.015, f"{val:.2f}", ha="center", va="bottom", fontsize=7.8, color=INK)
    ax.axhline(0.85, color=DIM, lw=1.0, ls=(0, (4, 3)), zorder=1)
    ax.text(4.5, 0.87, "conventional match (0.85)", ha="right", va="bottom", fontsize=7.8, color=DIM)
    ax.set_xlim(-0.55, 4.55); ax.set_ylim(0, 1.0)
    ax.set_xticks(x); ax.set_xticklabels(order)
    ax.set_yticks([0, 0.2, 0.4, 0.6, 0.8, 1.0])
    ax_label(ax, "Big Five target", "Tucker congruence")
    panel_title(ax, "b / Best match to each Big Five target", x=-0.2, size=9.2)
    return save(fig, "05")


FIGS = {"01": fig01, "02": fig02, "03": fig03, "04": fig04, "05": fig05}

if __name__ == "__main__":
    plt.rcParams["hatch.color"] = (*matplotlib.colors.to_rgb(INK), 0.5)
    extract_originals()
    for nn in (sys.argv[1:] or list(FIGS)):
        print(nn, FIGS[nn]())
