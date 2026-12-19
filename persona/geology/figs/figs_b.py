#!/usr/bin/env python3
"""Persona Geology figures 6-10, redrawn for the dark Mindscapes page from the analysis data.

Run with /home/vibe12/projects/persona-curvature/qwen35/.venv/bin/python figs_b.py [06 07 ...]
Style: persona/geology/figs/STYLE.md. Every plotted number is read from the files named in
each function's docstring; nothing is typed in except reference conventions (the 0.85 bar).
"""
import json
import os
import sys

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import Rectangle, Wedge, Polygon
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
Q = "/home/vibe12/projects/persona-curvature/qwen35"
WEB = os.path.abspath(os.path.join(HERE, "..", "..", "..", "public", "geology", "figures"))   # this checkout
sys.path.insert(0, Q)

for f in ("JetBrainsMono-Regular.ttf", "JetBrainsMono-Bold.ttf"):
    p = os.path.join(HERE, "fonts", f)
    if os.path.exists(p):
        font_manager.fontManager.addfont(p)

BG = "#141414"   # the page's ground; figures are saved transparent
INK = "#ECE8F1"
DIM = "#9A95A3"
FAINT = "#6B6773"
HAIR = (236 / 255, 232 / 255, 241 / 255, 0.35)
GRID = (236 / 255, 232 / 255, 241 / 255, 0.08)
CORAL, BLUE, LILAC, AMBER, TEAL = "#EF8463", "#8FB0EE", "#B99AF2", "#F2BE6A", "#5CC9B1"
FACTOR_HUE = {"Warmth": CORAL, "Competence": BLUE, "Timidity": LILAC, "Arousal": AMBER, "Imagination": TEAL}
SCALE_HUE = {"Agreeableness": CORAL, "Conscientiousness": BLUE, "EmotionalStability": LILAC,
             "Extraversion": AMBER, "Intellect": TEAL}
BIG5_SHORT = {"E": "EXTRA.", "A": "AGREE.", "C": "CONSC.", "ES": "EMOT. STAB.", "I": "INTELLECT"}
CONVENTIONAL_MATCH = 0.85   # Lorenzo-Seva & ten Berge's conventional congruence bar, not data

W = 8.0          # inches; PNG at 400 dpi = 3200 px (2x the 1600 px WebP)
DPI = 400
FS = 11.5        # base type size
FS_T = 11.0      # panel titles
FS_A = 12.0      # data annotations

plt.rcParams.update({
    "font.family": "JetBrains Mono",
    "font.size": FS,
    "figure.facecolor": BG, "axes.facecolor": BG, "savefig.facecolor": BG,
    "text.color": INK, "axes.labelcolor": DIM, "axes.edgecolor": HAIR,
    "xtick.color": HAIR, "ytick.color": HAIR, "xtick.labelcolor": DIM, "ytick.labelcolor": DIM,
    "axes.linewidth": 0.8, "xtick.major.width": 0.8, "ytick.major.width": 0.8,
    "xtick.labelsize": FS, "ytick.labelsize": FS, "axes.labelsize": FS - 1,
    "axes.spines.top": False, "axes.spines.right": False,
    "lines.linewidth": 1.6, "hatch.linewidth": 0.8,
    "legend.frameon": False, "legend.fontsize": FS - 1.5, "legend.labelcolor": DIM,
    "axes.unicode_minus": True, "axes.titlelocation": "left",
})


def J(rel):
    with open(os.path.join(Q, rel)) as fh:
        return json.load(fh)


def track(s):
    """Uppercase. (Thin-space tracking renders at full mono width, so the mono face carries the spacing.)"""
    return s.upper()


def title(ax, s, x=0.0, y=1.04):
    ax.text(x, y, track(s), transform=ax.transAxes, fontsize=FS_T, color=INK, ha="left", va="bottom")


def axlabel(ax, x=None, y=None):
    if x is not None:
        ax.set_xlabel(x.upper(), color=DIM, fontsize=FS - 1.5)
    if y is not None:
        ax.set_ylabel(y.upper(), color=DIM, fontsize=FS - 1.5)


def save(fig, nn):
    out = os.path.join(HERE, "out", f"fig-{nn}.png")
    fig.savefig(out, dpi=DPI, transparent=True)
    plt.close(fig)
    im = Image.open(out).convert("RGBA")
    h = round(im.height * 1600 / im.width)
    im.resize((1600, h), Image.LANCZOS).save(os.path.join(WEB, f"fig-{nn}.webp"), "WEBP", quality=88, method=6)
    print("wrote", out, im.size, "->", f"fig-{nn}.webp", (1600, h))


def bar_filled(ax, x, h, w, col, **kw):
    return ax.bar(x, h, w, facecolor=matplotlib.colors.to_rgba(col, 0.28), edgecolor=col, linewidth=1.1, **kw)


def bar_hatched(ax, x, h, w, hatch="///", **kw):
    return ax.bar(x, h, w, facecolor=BG, edgecolor=matplotlib.colors.to_rgba(INK, 0.5), hatch=hatch,
                  linewidth=0.8, **kw)


# ---------------------------------------------------------------------------------------------
def fig06():
    """Sources: analysis/fa_text_contrast.json#best_matching (text factor matched to each adapter
    factor); results/fa_qwen35.json#solutions.centred_k5.congruence_oblimin (adapter factor vs the
    Big Five targets, columns targets.labels; the best of the five Big Five columns)."""
    tc = J("analysis/fa_text_contrast.json")
    fa = J("results/fa_qwen35.json")
    factors = tc["adapter_factor_titles"]
    text_cong = {m[1]: m[2] for m in tc["best_matching"]}
    C = np.array(fa["solutions"]["centred_k5"]["congruence_oblimin"])
    labels = fa["targets"]["labels"]
    b5 = [i for i, l in enumerate(labels) if l in BIG5_SHORT]
    best_i = [b5[int(np.argmax(np.abs(C[k, b5])))] for k in range(5)]
    best = [abs(C[k, best_i[k]]) for k in range(5)]

    fig, ax = plt.subplots(figsize=(W, 4.4))
    fig.subplots_adjust(left=0.10, right=0.985, top=0.86, bottom=0.17)
    x = np.arange(5); w = 0.38
    bar_hatched(ax, x - w / 2, best, w)
    for k, f in enumerate(factors):
        bar_filled(ax, x[k] + w / 2, text_cong[f], w, FACTOR_HUE[f])
    for k, f in enumerate(factors):
        ax.text(x[k] - w / 2, best[k] + 0.025, f"{best[k]:.2f}", ha="center", va="bottom", color=DIM, fontsize=FS_A - 1.5)
        ax.text(x[k] + w / 2, text_cong[f] + 0.025, f"{text_cong[f]:.2f}", ha="center", va="bottom",
                color=FACTOR_HUE[f], fontsize=FS_A - 1.5)
    ax.axhline(CONVENTIONAL_MATCH, color=DIM, lw=1.0, ls=(0, (4, 3)), zorder=0)
    ax.text(4.62, CONVENTIONAL_MATCH + 0.02, f"CONVENTIONAL\nMATCH ({CONVENTIONAL_MATCH:.2f})", ha="left", va="bottom",
            color=DIM, fontsize=FS - 3, linespacing=1.15)
    ax.set_xlim(-0.6, 5.35); ax.set_ylim(0, 1.08)
    ax.set_xticks(x)
    ax.set_xticklabels([f"{f.upper()}\n({BIG5_SHORT[labels[best_i[k]]]})" for k, f in enumerate(factors)],
                       fontsize=FS - 2.5, color=INK, linespacing=1.3)
    for t, f in zip(ax.get_xticklabels(), factors):
        t.set_color(FACTOR_HUE[f])
    ax.set_yticks(np.arange(0, 1.01, 0.2))
    axlabel(ax, y="Tucker congruence (|·|)")
    # legend
    from matplotlib.patches import Patch
    h1 = Patch(facecolor=BG, edgecolor=matplotlib.colors.to_rgba(INK, 0.5), hatch="///", lw=0.8, label="best Big Five target")
    h2 = Patch(facecolor=matplotlib.colors.to_rgba(INK, 0.28), edgecolor=INK, lw=1.1,
               label="factor of the training-contrast text")
    ax.legend(handles=[h1, h2], loc="lower left", bbox_to_anchor=(0.0, 1.03), ncol=2, handlelength=1.6,
              columnspacing=1.6, borderaxespad=0, fontsize=FS - 2)
    save(fig, "06")


# ---------------------------------------------------------------------------------------------
def fig07():
    """Source: analysis/rank_sweep.json#ranks.r{1,4,16}.chart.pearson_75 (panel a; rank 64 is the
    reference itself) and #behaviour.ranks.r{1,4}.mean_own_factor_amplification,
    sem_own_factor_amplification, *_rank64 (panel b; rank 16 was not judged)."""
    rs = J("analysis/rank_sweep.json")
    ranks = ["1", "4", "16", "64"]
    geo = [rs["ranks"][f"r{r}"]["chart"]["pearson_75"] for r in ranks[:3]]
    b = rs["behaviour"]["ranks"]
    beh = {"1": (b["r1"]["mean_own_factor_amplification"], b["r1"]["sem_own_factor_amplification"]),
           "4": (b["r4"]["mean_own_factor_amplification"], b["r4"]["sem_own_factor_amplification"]),
           "64": (b["r1"]["mean_own_factor_amplification_rank64"], b["r1"]["sem_own_factor_amplification_rank64"])}
    assert b["r1"]["mean_own_factor_amplification_rank64"] == b["r4"]["mean_own_factor_amplification_rank64"]

    fig, (a1, a2) = plt.subplots(1, 2, figsize=(W, 4.0))
    fig.subplots_adjust(left=0.105, right=0.985, top=0.83, bottom=0.17, wspace=0.42)
    x = np.arange(4); w = 0.6
    for i in range(3):
        bar_filled(a1, x[i], geo[i], w, BLUE)
        a1.text(x[i], geo[i] + 0.03, f"{geo[i]:.3f}", ha="center", va="bottom", color=BLUE, fontsize=FS_A - 1.5)
    bar_hatched(a1, x[3], 1.0, w, hatch="xx")
    a1.text(x[3], 1.03, "REF.", ha="center", va="bottom", color=DIM, fontsize=FS_A - 2)
    a1.set_ylim(0, 1.15); a1.set_yticks(np.arange(0, 1.01, 0.2))
    a1.set_xticks(x); a1.set_xticklabels(ranks)
    axlabel(a1, x="LoRA rank", y="Pearson r with rank-64 coords")
    title(a1, "A / Position on the chart", y=1.06)

    for i, r in enumerate(ranks):
        if r == "16":
            a2.text(x[i], 1.2, "not\njudged", ha="center", va="bottom", color=FAINT, fontsize=FS_A - 2.5,
                    style="italic", linespacing=1.1)
            continue
        m, se = beh[r]
        if r == "64":
            bar_hatched(a2, x[i], m, w, hatch="xx")
            col = DIM
        else:
            bar_filled(a2, x[i], m, w, BLUE)
            col = BLUE
        a2.errorbar(x[i], m, yerr=se, color=INK, lw=1.1, capsize=4, capthick=1.1)
        a2.text(x[i], max(m, 0) + se + 1.2, f"{m:+.1f}", ha="center", va="bottom", color=INK if r != "64" else INK,
                fontsize=FS_A - 1.5)
    a2.axhline(0, color=INK, lw=0.8, alpha=0.6)
    a2.set_ylim(-5, 40); a2.set_xticks(x); a2.set_xticklabels(ranks)
    axlabel(a2, x="LoRA rank", y="% headroom, own scale")
    title(a2, "B / Movement on own scale", y=1.06)
    save(fig, "07")


# ---------------------------------------------------------------------------------------------
def _angle_panel(ax, arm, letter, name, show_band):
    """Quarter-circle angle diagram for one metric arm of analysis/act_gram.json."""
    deg = lambda c: float(np.degrees(np.arccos(c)))
    same = deg(arm["a_same_trait_cross_seed_mean"])
    diff = deg(arm["b_diff_trait_cross_seed_mean"])
    lim = deg(arm["c2_frame_overlap"]["seed0_vs_seed1"]["c2b_summed"])
    sd = arm["a_same_trait_cross_seed_sd"]
    lo, hi = deg(arm["a_same_trait_cross_seed_mean"] + sd), deg(arm["a_same_trait_cross_seed_mean"] - sd)
    ax.set_aspect("equal"); ax.axis("off")
    for r in (0.25, 0.5, 0.75, 1.0):
        th = np.linspace(0, np.pi / 2, 100)
        ax.plot(r * np.cos(th), r * np.sin(th), color=HAIR if r == 1 else GRID, lw=0.8 if r == 1 else 0.8,
                solid_capstyle="butt")
    for a in range(0, 91, 15):
        t = np.radians(a)
        ax.plot([0, np.cos(t)], [0, np.sin(t)], color=GRID, lw=0.8)
        ax.text(1.08 * np.cos(t), 1.08 * np.sin(t), f"{a}°", color=FAINT, fontsize=FS - 3, ha="center", va="center")
    ax.plot([0, 1], [0, 0], color=HAIR, lw=0.8); ax.plot([0, 0], [0, 1], color=HAIR, lw=0.8)
    if show_band:
        ax.add_patch(Wedge((0, 0), 1.0, lo, hi, facecolor=matplotlib.colors.to_rgba(CORAL, 0.25), edgecolor="none"))
    rays = [(diff, FAINT, "-", 2.0, "different traits"),
            (lim, DIM, (0, (3, 2)), 1.6, "random-frame limit"),
            (same, CORAL, "-", 2.6, "same trait")]
    for a, c, ls, lw, _ in rays:
        t = np.radians(a)
        ax.plot([0, np.cos(t)], [0, np.sin(t)], color=c, lw=lw, ls=ls, solid_capstyle="round")
    # labels to the right, leader lines from a point on each ray
    order = sorted(rays, key=lambda r: -r[0])
    ys = [0.86, 0.56, 0.26]
    for (a, c, ls, lw, lab), yl in zip(order, ys):
        t = np.radians(a); rr = 0.62 if a > 80 else 0.75
        px, py = rr * np.cos(t), rr * np.sin(t)
        ax.plot([px, 1.22], [py, yl], color=c, lw=0.7, alpha=0.8)
        ax.text(1.25, yl, f"{lab.upper()}\n{a:.1f}°", color=c if c != FAINT else DIM, fontsize=FS - 2,
                va="center", ha="left", linespacing=1.25)
    ax.set_xlim(-0.08, 2.15); ax.set_ylim(-0.08, 1.12)
    ax.text(-0.08, 1.2, track(f"{letter} / {name}"), fontsize=FS_T, color=INK, ha="left", va="bottom")


def fig08():
    """Sources: analysis/act_gram.json#arms.frob and #arms.pool445: a_same_trait_cross_seed_mean (and
    _sd for the band), b_diff_trait_cross_seed_mean, c2_frame_overlap.seed0_vs_seed1.c2b_summed, all as
    arccos in degrees (panels a, b); analysis/column_space.json#stage1.classes.
    {same,diff}_trait_cross_seed.{col_wtd,row_wtd}_k{1,2,4,8,16,64}.mean (panel c);
    results/cross_gram_full_root_x_data_null_seedpaired_s40_matched.npz#X through fa_chart.FAChart
    (seed 0 = trait_coords, seed 1 = coords_external, each divided by the adapter norm norms_a /
    norms_b), slope by least squares (panel d)."""
    ag = J("analysis/act_gram.json")["arms"]
    cs = J("analysis/column_space.json")["stage1"]["classes"]
    from fa_chart import FAChart
    ch = FAChart()
    z = np.load(os.path.join(Q, "results/cross_gram_full_root_x_data_null_seedpaired_s40_matched.npz"))
    names_a = [str(n) for n in z["names_a"]]; names_b = [str(n) for n in z["names_b"]]
    assert names_a == ch.names
    idx = [ch.names.index(n) for n in names_b]
    # chart coordinates of unit-norm adapters (cosines with the chart basis), as in the original
    s0 = ch.trait_coords[idx] / np.asarray(z["norms_a"])[idx, None]                       # 40 x 5
    s1 = np.array([ch.coords_external(z["X"][:, j]) / z["norms_b"][j] for j in range(len(names_b))])
    xs, ys = s0.ravel(), s1.ravel()
    slope, icpt = np.polyfit(xs, ys, 1)

    fig = plt.figure(figsize=(W, 7.0))
    axa = fig.add_axes([0.03, 0.60, 0.45, 0.33])
    axb = fig.add_axes([0.52, 0.60, 0.45, 0.33])
    axc = fig.add_axes([0.115, 0.08, 0.36, 0.44])
    axd = fig.add_axes([0.615, 0.08, 0.36, 0.44])
    _angle_panel(axa, ag["frob"], "A", "Plain weights", False)
    _angle_panel(axb, ag["pool445"], "B", "Activation-weighted", True)

    ks = [1, 2, 4, 8, 16, 64]
    ser = [("col_wtd", "same_trait_cross_seed", BLUE, "-", "o", "output (B), same trait"),
           ("col_wtd", "diff_trait_cross_seed", BLUE, (0, (4, 2.5)), "s", "output (B), diff. traits"),
           ("row_wtd", "same_trait_cross_seed", CORAL, "-", "o", "input (A), same trait"),
           ("row_wtd", "diff_trait_cross_seed", CORAL, (0, (4, 2.5)), "s", "input (A), diff. traits")]
    for view, cls, col, ls, mk, lab in ser:
        v = [cs[cls][f"{view}_k{k}"]["mean"] for k in ks]
        hollow = mk == "s"
        axc.plot(ks, v, color=col, ls=ls, lw=1.6, marker=mk, ms=6.5 if not hollow else 6,
                 mfc=BG if hollow else col, mec=col if hollow else BG, mew=1.2 if hollow else 0.6, label=lab,
                 zorder=3 if not hollow else 4)
    axc.set_xscale("log", base=2); axc.set_xticks(ks); axc.set_xticklabels([str(k) for k in ks])
    axc.minorticks_off()
    axc.set_ylim(-0.02, 1.0); axc.set_yticks(np.arange(0, 1.01, 0.2))
    axlabel(axc, x="Top-k directions / module", y="Overlap")
    axc.legend(loc="upper right", fontsize=FS - 3, handlelength=2.2, borderaxespad=0.2)
    title(axc, "C / Subspace overlap", y=1.03)

    fnames = ["Warmth", "Competence", "Timidity", "Arousal", "Imagination"]
    axd.axhline(0, color=GRID, lw=0.8, zorder=0); axd.axvline(0, color=GRID, lw=0.8, zorder=0)
    xx = np.array([xs.min(), xs.max()])
    axd.plot(xx, (slope * xx + icpt) * 1e3, color=DIM, lw=1.2, ls=(0, (4, 3)), zorder=1)
    for k, f in enumerate(fnames):
        axd.scatter(s0[:, k], s1[:, k] * 1e3, s=22, color=FACTOR_HUE[f], edgecolors=BG, linewidths=0.6,
                    zorder=2, label=f)
    axd.text(0.04, 0.96, f"SLOPE {slope:.3f}", transform=axd.transAxes, color=INK, fontsize=FS - 1.5, va="top")
    axlabel(axd, x="Seed 0", y="Seed 1 (×10³)")
    axd.set_xticks([-0.5, -0.25, 0, 0.25, 0.5]); axd.set_xticklabels(["−.50", "−.25", "0", ".25", ".50"])
    axd.legend(loc="lower right", fontsize=FS - 3, handletextpad=0.1, borderaxespad=0.1, markerscale=1.1)
    title(axd, "D / Factor coordinates", y=1.03)
    save(fig, "08")
    return slope


# ---------------------------------------------------------------------------------------------
def _view_matrix(back=False):
    """Orthographic camera looking down the (+1,+1,+1) diagonal of the chart basis (all three + poles
    face the viewer), rolled so +Timidity is straight down; the back view is the camera turned 180
    degrees about the vertical. A proper rotation, so +Warmth lands right and +Competence left."""
    v = np.ones(3) / np.sqrt(3)
    down = np.array([0, 0, 1.0]); down = down - (down @ v) * v; down /= np.linalg.norm(down)
    yax = -down
    xax = np.cross(yax, v)
    R = np.array([xax, yax, v])   # rows: screen x, screen y, depth toward the viewer (det +1)
    if back:
        R = np.diag([-1, 1, -1]) @ R
    return R


def _sphere(ax, R, pts_u, pts_col, adapters_u, poles, title_s):
    ax.set_aspect("equal"); ax.axis("off")
    ink = matplotlib.colors.to_rgba(INK)
    # wireframe: latitude and longitude circles in the chart frame
    t = np.linspace(0, 2 * np.pi, 361)
    circles = []
    for lat in np.radians(np.arange(-60, 61, 30)):
        circles.append(np.stack([np.cos(lat) * np.cos(t), np.cos(lat) * np.sin(t), np.full_like(t, np.sin(lat))]))
    for lon in np.radians(np.arange(0, 180, 30)):
        circles.append(np.stack([np.cos(t) * np.cos(lon), np.cos(t) * np.sin(lon), np.sin(t)]))
    for c in circles:
        p = R @ c
        front = p[2] >= 0
        for mask, a in ((front, 0.10), (~front, 0.04)):
            y = np.where(mask, p[1], np.nan)
            ax.plot(p[0], y, color=(*ink[:3], a), lw=0.7)
    th = np.linspace(0, 2 * np.pi, 361)
    ax.plot(np.cos(th), np.sin(th), color=(*ink[:3], 0.22), lw=0.9)
    # adapters (grey) and steered directions, facing hemisphere only
    A = (R @ adapters_u.T).T
    m = A[:, 2] >= 0
    ax.scatter(A[m, 0], A[m, 1], s=5, color=FAINT, edgecolors="none", zorder=2)
    P = (R @ pts_u.T).T
    m = P[:, 2] >= 0
    order = np.argsort(P[:, 2])
    for i in order:
        if m[i]:
            ax.scatter(P[i, 0], P[i, 1], s=58, color=pts_col[i], edgecolors=BG, linewidths=0.6, zorder=3)
    for vec, lab in poles:
        q = R @ vec
        if q[2] < 0:
            continue
        ax.plot(q[0], q[1], marker="+", ms=13, mew=1.3, color=INK, zorder=5)
        d = np.array(q[:2]); d = d / (np.linalg.norm(d) + 1e-9)
        tx, ty = q[0] + 0.12 * d[0], q[1] + 0.12 * d[1]
        ha = "left" if d[0] > 0.3 else ("right" if d[0] < -0.3 else "center")
        va = "bottom" if d[1] > 0.3 else ("top" if d[1] < -0.3 else "center")
        ax.text(tx, ty, lab, fontsize=FS - 2.5, color=INK, ha=ha, va=va, zorder=6,
                bbox=dict(facecolor=BG, edgecolor="none", alpha=0.6, pad=1))
    ax.set_xlim(-1.5, 1.5); ax.set_ylim(-1.25, 1.25)
    ax.text(-1.42, 1.22, track(title_s), fontsize=FS_T, color=INK, ha="left", va="bottom")


def fig09():
    """Source: analysis/sphere_page_fa.json: #points[*].u (72 steered directions, chart basis),
    #judged[*].top (highest-rated scale), #traits[*].u (the 134 adapters), #judged[*].scores and
    #smooth.rho (panel c, recomputed and checked). Poles at the chart basis axes, as on the site."""
    sp = J("analysis/sphere_page_fa.json")
    scales = ["Extraversion", "Agreeableness", "Conscientiousness", "EmotionalStability", "Intellect"]
    names = [p["name"] for p in sp["points"]]
    U = np.array([p["u"] for p in sp["points"]], float)
    top = [sp["judged"][n]["top"] for n in names]
    cols = [SCALE_HUE[t] for t in top]
    TU = np.array([v["u"] for v in sp["traits"].values()], float)
    TU = TU / np.linalg.norm(TU, axis=1, keepdims=True)
    pl = ["WARMTH", "COMPETENCE", "TIMIDITY"]
    poles_f = [(np.eye(3)[k], "+" + pl[k]) for k in range(3)]
    poles_b = [(-np.eye(3)[k], "−" + pl[k]) for k in range(3)]

    # panel c
    ang, prof = [], []
    for i in range(len(names)):
        for j in range(i + 1, len(names)):
            ang.append(np.degrees(np.arccos(np.clip(U[i] @ U[j], -1, 1))))
            va = np.array([sp["judged"][names[i]]["scores"][s] for s in scales])
            vb = np.array([sp["judged"][names[j]]["scores"][s] for s in scales])
            prof.append(np.linalg.norm(va - vb))
    ang, prof = np.array(ang), np.array(prof)
    from scipy.stats import spearmanr
    rho = spearmanr(ang, prof).correlation
    assert abs(rho - sp["smooth"]["rho"]) < 0.005, rho

    fig = plt.figure(figsize=(W, 8.4))
    axf = fig.add_axes([0.0, 0.49, 0.5, 0.47])
    axk = fig.add_axes([0.5, 0.49, 0.5, 0.47])
    axc = fig.add_axes([0.11, 0.065, 0.86, 0.31])
    Rf = _view_matrix(False)
    Rb = _view_matrix(True)
    _sphere(axf, Rf, U, cols, TU, poles_f, "A / Front")
    _sphere(axk, Rb, U, cols, TU, poles_b, "B / Back")

    # shared legend
    from matplotlib.lines import Line2D
    present = [s for s in ["Agreeableness", "Conscientiousness", "Intellect", "Extraversion", "EmotionalStability"] if s in top]
    short = {"Agreeableness": "AGREE.", "Conscientiousness": "CONSC.", "Intellect": "INTELLECT",
             "Extraversion": "EXTRA.", "EmotionalStability": "EMOT. STAB."}
    hs = [Line2D([], [], ls="", marker="o", ms=7, mfc=SCALE_HUE[s], mec=BG, mew=0.6, label=short[s])
          for s in present]
    hs.append(Line2D([], [], ls="", marker="o", ms=3, mfc=FAINT, mec="none", label=f"{len(TU)} ADAPTERS"))
    hs.append(Line2D([], [], ls="", marker="+", ms=9, mew=1.3, color=INK, label="FACTOR POLE"))
    fig.legend(handles=hs, loc="center", bbox_to_anchor=(0.5, 0.465), ncol=3, fontsize=FS - 2.5,
               handletextpad=0.3, columnspacing=1.4, title=track("Highest-rated scale"),
               title_fontsize=FS - 3)
    fig.legends[0].get_title().set_color(DIM)

    axc.scatter(ang, prof, s=3, color=TEAL, alpha=0.35, edgecolors="none", zorder=1)
    edges = np.arange(0, 181, 15)
    mids, med, lo, hi = [], [], [], []
    for e0, e1 in zip(edges[:-1], edges[1:]):
        m = (ang >= e0) & (ang < e1)
        if m.sum() < 5:
            continue
        mids.append((e0 + e1) / 2); med.append(np.median(prof[m]))
        lo.append(np.percentile(prof[m], 25)); hi.append(np.percentile(prof[m], 75))
    axc.fill_between(mids, lo, hi, color=INK, alpha=0.14, lw=0, zorder=2)
    axc.plot(mids, med, "-o", color=INK, ms=5, mec=BG, mew=0.6, lw=1.6, zorder=3, label="median, IQR")
    axc.text(0.02, 0.97, f"ρ = {rho:.2f}", transform=axc.transAxes, color=INK, fontsize=FS - 1, va="top")
    axc.set_xlim(0, 180); axc.set_xticks(range(0, 181, 30)); axc.set_ylim(0, None)
    axlabel(axc, x="Angle between directions (°)", y="Profile distance")
    axc.legend(loc="lower right", fontsize=FS - 2.5)
    title(axc, "C / Angle vs judged profile", y=1.04)
    save(fig, "09")
    return rho


# ---------------------------------------------------------------------------------------------
def fig10():
    """Source: analysis/spider.json#axes["<factor>|amplifier"/"|suppressor"][<judged scale>] (% of
    headroom moved from the base model at alpha +2 / -2), row and column order #factors. A row is
    crossed when another scale moved further in the steered direction than the steered scale."""
    sp = J("analysis/spider.json")
    F = sp["factors"]
    rows, M = [], []
    for f in F:
        for sgn, key in (("+", "amplifier"), ("−", "suppressor")):
            rows.append((f, sgn)); M.append([sp["axes"][f"{f}|{key}"][s] for s in F])
    M = np.array(M)
    nice = {"Extraversion": "Extraversion", "Agreeableness": "Agreeableness",
            "Conscientiousness": "Conscientiousness", "EmotionalStability": "Emot. stability", "Intellect": "Intellect"}
    colhead = {"Extraversion": "EXTRA-\nVERSION", "Agreeableness": "AGREE-\nABLENESS",
               "Conscientiousness": "CONSCIEN-\nTIOUSNESS", "EmotionalStability": "EMOTIONAL\nSTABILITY",
               "Intellect": "INTEL-\nLECT"}
    cmap = LinearSegmentedColormap.from_list("cb", [CORAL, BG, BLUE])
    fig = plt.figure(figsize=(W, 7.0))
    ax = fig.add_axes([0.31, 0.17, 0.60, 0.66])
    ax.imshow(M, cmap=cmap, vmin=-80, vmax=80, aspect="auto")
    for i, (f, sgn) in enumerate(rows):
        j = F.index(f)
        for k in range(5):
            diag = k == j
            ax.text(k, i, f"{M[i, k]:+.0f}", ha="center", va="center", color=INK,
                    fontsize=FS_A + (0.5 if diag else -1), fontweight="bold" if diag else "normal",
                    alpha=1.0 if diag else 0.85)
        ax.add_patch(Rectangle((j - 0.5, i - 0.5), 1, 1, fill=False, edgecolor=INK, lw=1.2, zorder=4))
        own = M[i, j]
        other = np.delete(M[i], j)
        crossed = (other.max() > own) if sgn == "+" else (other.min() < own)
        if crossed:
            ax.text(5.0, i, "×", ha="center", va="center", color=INK, fontsize=FS + 2, clip_on=False)
    ax.set_xticks(range(5)); ax.set_xticklabels([colhead[f] for f in F], fontsize=FS - 3, color=INK, linespacing=1.2)
    ax.xaxis.tick_top(); ax.tick_params(axis="x", length=0, pad=6)
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels([f"{nice[f].upper()}  {s}" for f, s in rows], fontsize=FS - 2.5, color=INK)
    ax.tick_params(axis="y", length=0, pad=6)
    for sp_ in ax.spines.values():
        sp_.set_visible(False)
    ax.text(0.5, 1.165, track("Judged scale"), transform=ax.transAxes, ha="center", va="bottom", fontsize=FS - 2.5, color=DIM)
    fig.text(0.025, 0.5, track("Steering axis, α = ±2"), rotation=90, ha="center",
             va="center", fontsize=FS - 2.5, color=DIM)
    cax = fig.add_axes([0.31, 0.095, 0.60, 0.022])
    cb = fig.colorbar(matplotlib.cm.ScalarMappable(norm=matplotlib.colors.Normalize(-80, 80), cmap=cmap),
                      cax=cax, orientation="horizontal", ticks=[-80, -40, 0, 40, 80])
    cb.outline.set_edgecolor(HAIR); cb.outline.set_linewidth(0.8)
    cax.tick_params(labelsize=FS - 2.5, colors=HAIR, labelcolor=DIM)
    fig.text(0.31, 0.03, "% OF HEADROOM MOVED FROM BASE", fontsize=FS - 3, color=DIM, ha="left")
    fig.text(0.91, 0.03, "×  ANOTHER SCALE MOVED MORE", fontsize=FS - 3, color=DIM, ha="right")
    save(fig, "10")


FIGS = {"06": fig06, "07": fig07, "08": fig08, "09": fig09, "10": fig10}

if __name__ == "__main__":
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    for k in (sys.argv[1:] or FIGS):
        r = FIGS[k]()
        if r is not None:
            print(k, r)
