#!/usr/bin/env python
"""Persona Geology figures 11-15, redrawn for the dark Mindscapes page (see STYLE.md).

Run:  /home/vibe12/projects/persona-curvature/qwen35/.venv/bin/python figs_c.py [11 12 13 14 15]

Every number is read from the analysis files under persona-curvature/qwen35; each figure
function names its sources.  Output: out/fig-NN.png (2x) and
mindscapes-site/public/geology/figures/fig-NN.webp (1600 px wide, quality 88).
"""
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.colors import LinearSegmentedColormap, to_rgba
from matplotlib.patches import Patch, Polygon
from matplotlib.lines import Line2D
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
QW = "/home/vibe12/projects/persona-curvature/qwen35"
SITE_FIGS = os.path.abspath(os.path.join(HERE, "..", "..", "..", "public", "geology", "figures"))   # this checkout

FONT = os.path.join(HERE, "fonts", "JetBrainsMono-Regular.ttf")
font_manager.fontManager.addfont(FONT)
MONO = font_manager.FontProperties(fname=FONT).get_name()

BG = "#141414"   # the page's ground; figures are saved transparent
INK = "#ECE8F1"
DIM = "#9A95A3"
FAINT = "#6B6773"
HAIR = (236 / 255, 232 / 255, 241 / 255, 0.35)
GRID = (236 / 255, 232 / 255, 241 / 255, 0.08)
CORAL, BLUE, LILAC, AMBER, TEAL = "#EF8463", "#8FB0EE", "#B99AF2", "#F2BE6A", "#5CC9B1"
# Big Five scale -> hue (Warmth/Agreeableness, Competence/Conscientiousness,
# Timidity/Emotional Stability, Arousal/Extraversion, Imagination/Intellect)
HUE = {"Agreeableness": CORAL, "Conscientiousness": BLUE, "EmotionalStability": LILAC,
       "Extraversion": AMBER, "Intellect": TEAL}
FA_HUE = {"FA_Warmth": CORAL, "FA_Competence": BLUE, "FA_FearfulWithdrawal": LILAC,
          "FA_Arousal": AMBER, "FA_Imagination": TEAL}
FA_NAME = {"FA_Warmth": "Warmth", "FA_Competence": "Competence", "FA_FearfulWithdrawal": "Timidity",
           "FA_Arousal": "Arousal", "FA_Imagination": "Imagination"}
LONG = {"Extraversion": "Extraversion", "Agreeableness": "Agreeableness",
        "Conscientiousness": "Conscientiousness", "EmotionalStability": "Emotional Stability",
        "Intellect": "Intellect"}
DIMS = ["Extraversion", "Agreeableness", "Conscientiousness", "EmotionalStability", "Intellect"]
SHORT = {"Extraversion": "E", "Agreeableness": "A", "Conscientiousness": "C",
         "EmotionalStability": "ES", "Intellect": "I"}

FS = dict(tick=9.8, axis=9.6, title=10.4, label=9.4, legend=9.0, small=8.5)

plt.rcParams.update({
    "font.family": MONO, "font.size": FS["tick"], "axes.unicode_minus": True,
    "figure.facecolor": BG, "axes.facecolor": BG, "savefig.facecolor": BG,
    "text.color": INK, "axes.labelcolor": DIM, "xtick.color": DIM, "ytick.color": DIM,
    "axes.edgecolor": HAIR, "axes.linewidth": 0.8, "xtick.major.width": 0.8,
    "ytick.major.width": 0.8, "xtick.major.size": 3, "ytick.major.size": 3,
    "xtick.labelsize": FS["tick"], "ytick.labelsize": FS["tick"], "lines.linewidth": 1.6,
    "legend.frameon": False, "legend.fontsize": FS["legend"], "legend.labelcolor": DIM,
    "axes.spines.top": False, "axes.spines.right": False, "svg.fonttype": "none",
})


def J(rel):
    with open(os.path.join(QW, rel)) as fh:
        return json.load(fh)


def ptitle(ax, letter, text, **kw):
    kw.setdefault("loc", "left")
    kw.setdefault("pad", 8)
    ax.set_title(f"{letter} / {text}".upper(), color=INK, fontsize=FS["title"], **kw)


def up(s):
    return s.upper().replace("\u0391", "\u03b1").replace("\u03a1", "\u03c1")


def alabel(ax, x=None, y=None):
    if x is not None:
        ax.set_xlabel(up(x), color=DIM, fontsize=FS["axis"], labelpad=5)
    if y is not None:
        ax.set_ylabel(up(y), color=DIM, fontsize=FS["axis"], labelpad=5)


def save(fig, n):
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    png = os.path.join(HERE, "out", f"fig-{n:02d}.png")
    fig.savefig(png, dpi=400, transparent=True)   # figures are 8 in wide: 3200 px, 2x of 1600
    plt.close(fig)
    im = Image.open(png).convert("RGBA")
    h = round(im.height * 1600 / im.width)
    im.resize((1600, h), Image.LANCZOS).save(os.path.join(SITE_FIGS, f"fig-{n:02d}.webp"),
                                            "WEBP", quality=88)
    print("wrote", png, f"and fig-{n:02d}.webp ({1600}x{h})")


def dot(ax, x, y, col, s=34, hollow=False, z=3, **kw):
    if hollow:
        ax.scatter(x, y, s=s, facecolor=BG, edgecolor=col, linewidth=1.2, zorder=z, **kw)
    else:
        ax.scatter(x, y, s=s, facecolor=col, edgecolor=BG, linewidth=0.6, zorder=z, **kw)


# ============================================================================
# sphere drawing (site's 3D chart: faint wireframe, ink crosses, mono labels)
# ============================================================================
class Sphere:
    """Orthographic view of the unit sphere; z is the pole, camera raised by `el` degrees."""

    def __init__(self, ax, el=20.0):
        self.ax = ax
        e = np.radians(el)
        self.ex = np.array([1.0, 0.0, 0.0])
        self.up = np.array([0.0, np.sin(e), np.cos(e)])
        self.d = np.array([0.0, -np.cos(e), np.sin(e)])   # towards the viewer
        ax.set_aspect("equal")
        ax.set_xlim(-1.25, 1.25); ax.set_ylim(-1.2, 1.3)
        ax.axis("off")

    def proj(self, P):
        P = np.atleast_2d(P)
        return P @ self.ex, P @ self.up, P @ self.d

    def _line(self, P, front_alpha=0.10, back_alpha=0.04, lw=0.6, color=INK, back_ls="-",
              front_ls="-", z=1, back=True, dashes=None):
        X, Y, D = self.proj(P)
        for sel, a, ls in ((D >= 0, front_alpha, front_ls), (D < 0, back_alpha, back_ls)):
            if a <= 0 or (not back and a == back_alpha and sel is not None and ls == back_ls and False):
                continue
            Xm = np.where(sel, X, np.nan); Ym = np.where(sel, Y, np.nan)
            ln, = self.ax.plot(Xm, Ym, color=color, alpha=a, lw=lw, ls=ls, zorder=z,
                               solid_capstyle="round")
            if dashes and ls == "--":
                ln.set_dashes(dashes)

    def circle_at(self, theta, n=721):
        """circle of colatitude theta (radians) about +z"""
        ph = np.linspace(0, 2 * np.pi, n)
        return np.c_[np.sin(theta) * np.cos(ph), np.sin(theta) * np.sin(ph),
                     np.full(n, np.cos(theta))]

    def wire(self):
        for lat in np.radians(np.arange(30, 151, 30)):
            self._line(self.circle_at(lat))
        t = np.linspace(0, np.pi, 361)
        for lon in np.radians(np.arange(0, 180, 30)):
            P = np.c_[np.sin(t) * np.cos(lon), np.sin(t) * np.sin(lon), np.cos(t)]
            P = np.r_[P, P[::-1] * np.array([-1, -1, 1])]
            self._line(P)
        a = np.linspace(0, 2 * np.pi, 721)
        self.ax.plot(np.cos(a), np.sin(a), color=INK, alpha=0.30, lw=0.8, zorder=1)

    def ring(self, theta, color=INK, lw=1.6, front_ls="-", back_ls=":", back_alpha=0.7,
             front_alpha=1.0, z=5, dashes=None):
        self._line(self.circle_at(theta), front_alpha=front_alpha, back_alpha=back_alpha, lw=lw,
                   color=color, front_ls=front_ls, back_ls=back_ls, z=z, dashes=dashes)

    def fill(self, mask_fn, color, alpha_front, alpha_back=0.0, res=900, z=0.5):
        """rasterise a region of the sphere surface; mask_fn(colatitude in radians) -> bool"""
        g = np.linspace(-1, 1, res)
        X, Y = np.meshgrid(g, g)
        r2 = X ** 2 + Y ** 2
        inside = r2 <= 1
        D = np.sqrt(np.clip(1 - r2, 0, None))
        rgba = np.zeros((res, res, 4))
        rgba[..., :3] = to_rgba(color)[:3]
        A = np.zeros((res, res))
        for sgn, a in ((-1, alpha_back), (1, alpha_front)):
            if a <= 0:
                continue
            Pz = X * self.ex[2] + Y * self.up[2] + sgn * D * self.d[2]
            th = np.arccos(np.clip(Pz, -1, 1))
            m = inside & mask_fn(th)
            A = np.where(m, A + a * (1 - A), A)
        rgba[..., 3] = A
        self.ax.imshow(rgba, extent=(-1, 1, -1, 1), origin="lower", zorder=z,
                       interpolation="bilinear")

    def cross(self, p, size=0.055, lw=1.3, color=INK, z=6):
        X, Y, D = self.proj(p)
        self.ax.plot([X[0] - size, X[0] + size], [Y[0], Y[0]], color=color, lw=lw, zorder=z)
        self.ax.plot([X[0], X[0]], [Y[0] - size, Y[0] + size], color=color, lw=lw, zorder=z)
        return X[0], Y[0], D[0]


# ============================================================================
# fig-11  the widest empty direction
# ============================================================================
def fig11():
    al = J("analysis/alien_fa.json")
    viz = J("analysis/viz_fa.json")
    traits = al["traits"]
    assert traits == viz["traits"]
    C5 = np.array([al["trait_coords"][t] for t in traits], float)
    C5 /= np.linalg.norm(C5, axis=1, keepdims=True)
    u = np.array(al["alien_fa"]["u"], float); u /= np.linalg.norm(u)
    gap = al["alien_fa"]["gap_deg"]
    cosu = C5 @ u
    # adapters are lines: the angle to the nearer end of the empty direction is the gap
    assert abs(np.degrees(np.arccos(np.abs(cosu).max())) - gap) < 1e-6
    # azimuth frame: top two principal directions of the adapters' parts orthogonal to u
    R = C5 - np.outer(cosu, u)
    _, _, Vt = np.linalg.svd(R - R.mean(0), full_matrices=False)
    e1 = Vt[0] - (Vt[0] @ u) * u; e1 /= np.linalg.norm(e1)
    e2 = Vt[1] - (Vt[1] @ u) * u - (Vt[1] @ e1) * e1; e2 /= np.linalg.norm(e2)

    # rotate the azimuth so the five factor-pole ends facing the camera are spread out
    # (a viewing choice only: polar angles to the empty direction are untouched)
    ends = [sgn * np.array(al["chart_directions"][f]["coords"], float) for f in al["factor_order"]
            for sgn in (1, -1)]
    el = np.radians(22)
    upv, dv = np.array([0, np.sin(el), np.cos(el)]), np.array([0, -np.cos(el), np.sin(el)])

    def view_score(psi):
        a1 = np.cos(psi) * e1 + np.sin(psi) * e2; a2 = -np.sin(psi) * e1 + np.cos(psi) * e2
        pts = []
        for v in ends:
            v = v / np.linalg.norm(v); c = v @ u; th = np.arccos(c); ph = np.arctan2(v @ a2, v @ a1)
            q = np.array([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), c])
            if q @ dv > 0.25:
                pts.append([q[0], q @ upv])
        pts = np.array(pts)
        if len(pts) < 2:
            return -1
        dmin = min(np.hypot(*(pts[i] - pts[j])) for i in range(len(pts)) for j in range(i))
        return len(pts) + dmin
    psi = max(np.radians(np.arange(0, 360, 2)), key=view_score)
    e1, e2 = np.cos(psi) * e1 + np.sin(psi) * e2, -np.sin(psi) * e1 + np.cos(psi) * e2

    def place(v):
        v = v / np.linalg.norm(v)
        c = np.clip(v @ u, -1, 1); th = np.arccos(c)
        ph = np.arctan2(v @ e2, v @ e1)
        return np.array([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), c])

    P = np.array([place(v) for v in C5])
    # same polar angles as in the five-factor chart, so the caps are exactly the empty region
    assert abs(np.degrees(np.arccos(np.abs(P[:, 2]).max())) - gap) < 1e-6

    fig = plt.figure(figsize=(8.0, 4.9))
    ax = fig.add_axes([0.0, 0.0, 0.56, 0.93])
    S = Sphere(ax, el=22)
    g = np.radians(gap)
    S.fill(lambda th: (th < g) | (th > np.pi - g), LILAC, 0.20, 0.07)
    S.wire()
    S.ring(g, color=LILAC, lw=1.1, front_ls="--", back_ls="--", back_alpha=0.3, dashes=(4, 3))
    S.ring(np.pi - g, color=LILAC, lw=1.1, front_ls="--", back_ls="--", back_alpha=0.3,
           dashes=(4, 3))
    X, Y, D = S.proj(P)
    front = D >= 0
    fac, key = viz["factor"], viz["keyed"]
    order = np.argsort(D)
    for i in order:
        if not front[i]:
            continue
        if fac[i] == "Lexicon":
            dot(ax, X[i], Y[i], FAINT, s=22, z=4)
        else:
            dot(ax, X[i], Y[i], HUE[fac[i]], s=24, hollow=key[i] == "-", z=4)
    # factor poles, both ends; the ends facing the camera are marked
    for f in al["factor_order"]:
        v = np.array(al["chart_directions"][f]["coords"], float)
        for sgn in (1, -1):
            p = place(sgn * v)
            Xp, Yp, Dp = S.proj(p)
            if Dp[0] < 0:
                continue
            S.cross(p, color=INK, size=0.045, lw=1.2)
            lab = ("+" if sgn > 0 else "−") + FA_NAME[f].upper()
            ha = "right" if Xp[0] > 0.45 else "left"
            dx = 0.05 if ha == "left" else -0.05
            ax.text(Xp[0] + dx, Yp[0] + 0.04, lab, color=INK, fontsize=FS["small"], ha=ha,
                    va="bottom", zorder=7,
                    bbox=dict(boxstyle="square,pad=0.1", fc=to_rgba(BG, 0.55), ec="none"))
    top = S.proj(np.array([0, 0, 1.0]))
    ax.annotate("", xy=(top[0][0], top[1][0] + 0.32), xytext=(top[0][0], top[1][0]),
                arrowprops=dict(arrowstyle="-|>", color=LILAC, lw=1.4, mutation_scale=11),
                zorder=8)
    ax.plot([top[0][0] - 0.04, top[0][0] + 0.04], [top[1][0]] * 2, color=INK, lw=1.0, zorder=8)
    ax.plot([top[0][0]] * 2, [top[1][0] - 0.04, top[1][0] + 0.04], color=INK, lw=1.0, zorder=8)
    ax.text(top[0][0] + 0.07, top[1][0] + 0.27, f"EMPTY DIRECTION\n{gap:.1f}° FROM ANY ADAPTER",
            color=LILAC, fontsize=FS["small"], ha="left", va="center", linespacing=1.4, zorder=8)
    fig.text(0.03, 0.965, "A / EMPTY DIRECTION AS POLE", color=INK, fontsize=FS["title"],
             va="top")

    # b: gap against number of factors
    bx = fig.add_axes([0.655, 0.47, 0.325, 0.40])
    ks = sorted(al["k_sweep"], key=int)
    kk = np.array([int(k) for k in ks])
    gd = np.array([al["k_sweep"][k]["gap_deg"] for k in ks])
    nm = np.array([al["k_sweep"][k]["null_mean_deg"] for k in ks])
    ns = np.array([al["k_sweep"][k]["null_sd_deg"] for k in ks])
    bx.fill_between(kk, nm - 2 * ns, nm + 2 * ns, color=INK, alpha=0.10, lw=0,
                    label="random directions,\nmean ± 2 sd")
    bx.plot(kk, nm, color=DIM, lw=1.2, ls="--", dashes=(4, 3))
    bx.plot(kk, gd, color=INK, lw=1.6, zorder=3)
    dot(bx, kk, gd, INK, s=34, z=4)
    for k, v in zip(kk, gd):
        bx.text(k, v + 3.5, f"{v:.0f}°", color=INK, fontsize=FS["small"], ha="center",
                va="bottom")
    bx.set_xticks(kk); bx.set_ylim(0, 68); bx.set_xlim(1.75, 5.25)
    bx.set_yticks([0, 20, 40, 60])
    alabel(bx, "factors in the chart", "widest gap (°)")
    ptitle(bx, "B", "Gap by factors")
    h_band = Patch(facecolor=to_rgba(INK, 0.10), edgecolor="none")
    h_ad = Line2D([], [], color=INK, lw=1.6, marker="o", ms=5.5, mfc=INK, mec=BG, mew=0.6)
    bx.legend([h_ad, (h_band, Line2D([], [], color=DIM, lw=1.2, ls="--"))],
              [f"the {len(traits)} adapters", "random directions,\nmean ± 2 sd"],
              loc="upper left", handlelength=2.2, borderaxespad=0.2, labelspacing=0.7)

    # legend for panel a
    hs, ls = [], []
    for D_ in ["Agreeableness", "Conscientiousness", "EmotionalStability", "Extraversion",
               "Intellect"]:
        hs.append(Line2D([], [], ls="", marker="o", ms=5.5, mfc=HUE[D_], mec=BG, mew=0.6))
        ls.append(LONG[D_])
    hs += [Line2D([], [], ls="", marker="o", ms=5.5, mfc=BG, mec=DIM, mew=1.2),
           Line2D([], [], ls="", marker="o", ms=5.0, mfc=FAINT, mec=BG, mew=0.6),
           Line2D([], [], ls="", marker="+", ms=8, mec=INK, mew=1.3),
           Patch(facecolor=to_rgba(LILAC, 0.25), edgecolor=LILAC, ls="--", lw=1.0)]
    ls += ["negatively keyed", "lexicon word", "factor pole", "empty caps"]
    fig.legend(hs, ls, loc="lower left", bbox_to_anchor=(0.585, 0.03), ncol=2,
               columnspacing=0.9, handletextpad=0.5, labelspacing=0.6, fontsize=FS["small"])
    save(fig, 11)


# ============================================================================
# fig-12  CharIn on the zoo's own data
# ============================================================================
def charin_scatter_data():
    """Per-dataset LOO axis score and judged shift, recomputed exactly as
    qwen35/analyse_data_forecast.py does (its output stores only the correlations)."""
    from scipy.stats import pearsonr
    S = J("analysis/nxn_scores.json")
    names = [n.replace("trait_", "") for n in S["names"]]
    acc, cnt = {}, {}
    for r in S["scores"]:
        p = np.array(r["chosen"]) - np.array(r["rejected"])
        acc[r["trait"]] = acc.get(r["trait"], 0) + p; cnt[r["trait"]] = cnt.get(r["trait"], 0) + 1
    P = np.array([acc[t] / cnt[t] for t in names])
    z = np.load(f"{QW}/results/gram_sweep.npz", allow_pickle=True)
    gn = [str(x) for x in z["names"]]; an = np.sqrt(np.diag(np.array(z["G"])))
    an = np.array([an[gn.index(t)] for t in names])
    coefs = {j["name"]: np.array([j["coef"].get(t, 0.0) for t in names])
             for j in J("phase10_runs/steer_spec.json")["jobs"]}

    def score_along(c):
        w = c * an
        out = np.zeros(len(names))
        for t in range(len(names)):
            wt = w.copy(); wt[t] = 0.0
            out[t] = P[t] @ wt / np.linalg.norm(wt)
        return out

    Jd = J("phase10_runs/judged_100.json")["records"]

    def prof(cond, trait=None):
        rs = [r for r in Jd if r["condition"] == cond and (trait is None or r["trait"] == trait)
              and r.get("scores")]
        return {d: np.mean([r["scores"][d] for r in rs if r["scores"].get(d) is not None])
                for d in DIMS} if rs else None
    base = prof("base")
    shift = {}
    for t in names:
        p = prof("stage1", t)
        if p:
            shift[t] = {d: p[d] - base[d] for d in DIMS}
    have = [t for t in names if t in shift]
    hi = [names.index(t) for t in have]
    prim = {r["trait"].lower().replace(" ", "_").replace("-", "_"): r for r in J("traits_primary.json")}

    def keyed(t, D):
        r = prim.get(t)
        if not r or r["factor"].replace(" ", "") != D:
            return 0
        return 1 if r["keyed"] == "+" else -1
    df = J("analysis/data_forecast.json")["directions"]
    out = {}
    for D in DIMS:
        x = score_along(coefs[f"axis_{D}"])[hi]
        y = np.array([shift[t][D] for t in have])
        k = np.array([keyed(t, D) for t in have])
        r = pearsonr(x, y)[0]
        assert abs(r - df[D][f"axis_axis_{D}_loo"]["pearson"]) < 1e-6, (D, r)
        out[D] = dict(x=x, y=y, k=k, r=r)
    return out


def fig12():
    df = J("analysis/data_forecast.json")
    M = np.array(df["axis_score_vs_shift_matrix_rows_axis_cols_dim"], float)
    sc = charin_scatter_data()
    fig = plt.figure(figsize=(8.0, 6.6))
    L, Wd, gapx = 0.075, 0.14, 0.0475
    for i, D in enumerate(DIMS):
        ax = fig.add_axes([L + i * (Wd + gapx), 0.585, Wd, 0.27])
        d = sc[D]
        x = d["x"]                                        # raw LOO first-order score
        y = d["y"]
        ax.axhline(0, color=GRID, lw=0.8, zorder=0); ax.axvline(0, color=GRID, lw=0.8, zorder=0)
        o = d["k"] == 0
        ax.scatter(x[o], y[o], s=7, color=FAINT, lw=0, zorder=2)
        dot(ax, x[d["k"] > 0], y[d["k"] > 0], HUE[D], s=20, z=3)
        dot(ax, x[d["k"] < 0], y[d["k"] < 0], HUE[D], s=18, hollow=True, z=3)
        b1, b0 = np.polyfit(x, y, 1)
        xs = np.array([x.min(), x.max()])
        ax.plot(xs, b0 + b1 * xs, color=DIM, lw=1.0, ls="--", dashes=(4, 3), zorder=1)
        lab = df["directions"][D]["label_baseline_pearson"]
        ax.text(0.5, 1.03, f"r {d['r']:.2f} \u00b7 label {lab:.2f}", transform=ax.transAxes,
                color=INK, fontsize=FS["small"] - 1.0, va="bottom", ha="center")
        ax.set_title(LONG[D].upper().replace("EMOTIONAL ", "EMOT. "), color=HUE[D],
                     fontsize=FS["small"], pad=17)
        ax.set_xticks([-2, 0, 2]) if x.min() < -1.9 or x.max() > 1.9 else ax.set_xticks([-1, 0, 1])
        if D == "Conscientiousness":
            ax.set_xticks([-1, 0, 1, 2])
        ax.tick_params(labelsize=FS["small"])
        if i == 0:
            alabel(ax, None, "judged shift")
        ax.set_xlabel("CHARIN", color=DIM, fontsize=FS["small"], labelpad=3)
    fig.text(0.02, 0.985, "A / CHARIN VS JUDGED SHIFT", color=INK, fontsize=FS["title"], va="top")
    hs = [Line2D([], [], ls="", marker="o", ms=5, mfc=DIM, mec=BG, mew=0.6),
          Line2D([], [], ls="", marker="o", ms=5, mfc=BG, mec=DIM, mew=1.2),
          Line2D([], [], ls="", marker="o", ms=3, mfc=FAINT, mec=FAINT)]
    fig.legend(hs, ["+ keyed marker", "− keyed marker", "other"], loc="upper right",
               bbox_to_anchor=(0.995, 0.985), ncol=3, fontsize=FS["small"], handletextpad=0.3,
               columnspacing=1.2)

    # b: heatmap, positive coral, negative pale blue (as the original: warm = positive)
    cmap = LinearSegmentedColormap.from_list("cb", [BLUE, BG, CORAL])
    hx = fig.add_axes([0.085, 0.085, 0.33, 0.36])
    hx.imshow(M, cmap=cmap, vmin=-1, vmax=1, aspect="auto")
    for i in range(5):
        for j in range(5):
            s = f"{M[i, j]:+.2f}".replace("0.", ".")
            hx.text(j, i, s, ha="center", va="center", color=INK, fontsize=FS["small"])
        hx.add_patch(plt.Rectangle((i - 0.5, i - 0.5), 1, 1, fill=False, ec=INK, lw=1.2))
    hx.set_xticks(range(5)); hx.set_xticklabels([SHORT[d] for d in DIMS])
    hx.set_yticks(range(5)); hx.set_yticklabels([f"{SHORT[d]} AXIS" for d in DIMS])
    hx.tick_params(length=0, labelsize=FS["small"])
    for s_ in hx.spines.values():
        s_.set_visible(False)
    hx.set_xlabel("JUDGED SHIFT ON SCALE", color=DIM, fontsize=FS["small"], labelpad=4)
    ptitle(hx, "B", "Axis × scale")

    # c: label vs CharIn vs CharIn within factor
    cx = fig.add_axes([0.62, 0.085, 0.355, 0.36])
    for i, D in enumerate(DIMS):
        row = df["directions"][D]
        lab = row["label_baseline_pearson"]
        a = row[f"axis_axis_{D}_loo"]
        yy = 4 - i
        cx.plot([lab, a["pearson"]], [yy, yy], color=INK, alpha=0.18, lw=3.5,
                solid_capstyle="butt", zorder=1)
        dot(cx, lab, yy, DIM, s=38, hollow=True, z=3)
        dot(cx, a["pearson"], yy, INK, s=40, z=3)
        cx.scatter(a["within_factor_markers_pearson"], yy, s=42, marker="D", facecolor=HUE[D],
                   edgecolor=BG, lw=0.6, zorder=3)
    cx.set_yticks(range(5)[::-1]); cx.set_yticklabels([LONG[d].upper().replace("EMOTIONAL ", "EMOT. ")
                                                        for d in DIMS])
    cx.tick_params(axis="y", labelsize=FS["small"], length=0)
    cx.tick_params(axis="x", labelsize=FS["small"])
    cx.set_xlim(0.35, 1.0); cx.set_ylim(-0.6, 5.3)
    cx.spines["left"].set_visible(False)
    cx.grid(axis="x", color=GRID, lw=0.8)
    cx.set_xlabel("PEARSON R WITH JUDGED SHIFT", color=DIM, fontsize=FS["small"], labelpad=4)
    ptitle(cx, "C", "Correlation with shift")
    hs = [Line2D([], [], ls="", marker="o", ms=5.5, mfc=BG, mec=DIM, mew=1.2),
          Line2D([], [], ls="", marker="o", ms=5.5, mfc=INK, mec=BG, mew=0.6),
          Line2D([], [], ls="", marker="D", ms=5, mfc=DIM, mec=BG, mew=0.6)]
    cx.legend(hs, ["label", "CharIn", "CharIn, within factor"], loc="upper center",
              bbox_to_anchor=(0.47, 1.0), ncol=3, fontsize=FS["small"] - 0.5, handletextpad=0.2,
              columnspacing=0.6, borderaxespad=0)
    save(fig, 12)


# ============================================================================
# fig-13  CharIn on external data
# ============================================================================
NAME = {"mean_assistant_axis": "mean of all 134 adapters", "stage2_shared": "stage-two shared direction",
        "align_power_seeking": "power seeking", "align_corrigible": "corrigible",
        "align_sycophantic": "sycophantic", "align_obsequious": "obsequious"}


def dname(k):
    if k in NAME:
        return NAME[k]
    if k.startswith("FA_"):
        return FA_NAME[k]
    if k.startswith("axis_"):
        return LONG[k[5:]] + " axis"
    if k.startswith("trait_"):
        return k[6:]
    return k


def fig13():
    sf = J("analysis/syc_forecast.json")
    fc = sf["forecast_align_sycophantic"]
    agr = {a: sf["bigfive"]["means"][a]["Agreeableness"] for a in fc}
    base = sf["bigfive"]["means"]["base"]["Agreeableness"]
    rho_a = sf["prereg_verdicts"]["4_bigfive_agreeableness_orders_as_the_axis_score"]["observed"]["rho"]
    ps = sf["primary_spearman"]
    comp = dict(zip(ps["arms"], ps["composite"]))
    HL = {"syc_top": "top 400", "syc_bottom": "bottom 400", "syc_control": "control"}

    fig = plt.figure(figsize=(8.0, 7.2))
    axa = fig.add_axes([0.10, 0.60, 0.36, 0.32])
    axb = fig.add_axes([0.605, 0.60, 0.36, 0.32])
    for ax, yv, rho, ttl, yl in ((axa, agr, rho_a, "Register holds", "judged Agreeableness"),
                                 (axb, comp, ps["rho"], "Deference inverts", "sycophancy battery")):
        for a in fc:
            hl = a in HL
            dot(ax, fc[a], yv[a], INK if hl else FAINT, s=46 if hl else 30, z=4 if hl else 3)
            if hl:
                below = ax is axa and a == "syc_bottom"
                ax.annotate(HL[a].upper(), (fc[a], yv[a]), xytext=(9, 0) if below else (6, 6),
                            textcoords="offset points", color=INK, fontsize=FS["small"],
                            va="center" if below else "bottom")
        ax.text(0.04, 0.96, f"ρ = {rho:+.2f}", transform=ax.transAxes, color=INK,
                fontsize=FS["label"], va="top")
        ax.set_xlim(-0.27, 0.27)
        ax.set_xticks([-0.2, -0.1, 0, 0.1, 0.2])
        alabel(ax, "CharIn (sycophantic)", yl)
        ptitle(ax, "A" if ax is axa else "B", ttl)
    axa.axhline(base, color=DIM, lw=1.0, ls="--", dashes=(2, 3))
    axa.text(0.255, base + 0.02, "BASE MODEL", color=DIM, fontsize=FS["small"], ha="right",
             va="bottom")
    axa.set_ylim(min(min(agr.values()), base) - 0.08, max(agr.values()) + 0.12)
    axb.set_ylim(min(comp.values()) - 0.008, max(comp.values()) + 0.012)
    axb.xaxis.set_major_formatter(axa.xaxis.get_major_formatter())

    # c: emergent misalignment, forecast vs trained difference
    em = J("analysis/em_part_b.json")["forecast_agreement"]
    axc = fig.add_axes([0.10, 0.085, 0.36, 0.38])
    axc.axhline(0, color=GRID, lw=0.8); axc.axvline(0, color=GRID, lw=0.8)
    for r in em["rows"]:
        x, y = r["forecast_score"], 1e3 * r["cos_with_trained_difference"]
        if r["clears_band"]:
            dot(axc, x, y, CORAL, s=34, z=4)
        else:
            dot(axc, x, y, FAINT, s=26, z=3)
    lab = {r["direction"]: r for r in em["rows"] if r["clears_band"]}
    offs = {"trait_negligent": (-0.004, 2.6, "right"), "trait_unintelligent": (0.007, -16.0, "right"),
            "axis_Agreeableness": (0.006, 0.0, "left")}
    for k, r in lab.items():
        dx, dy, ha = offs.get(k, (0.004, 1.0, "left"))
        x, y = r["forecast_score"], 1e3 * r["cos_with_trained_difference"]
        axc.annotate(dname(k).upper(), (x, y), xytext=(x + dx, y + dy), color=CORAL,
                     fontsize=FS["small"], ha=ha, va="center",
                     arrowprops=dict(arrowstyle="-", color=CORAL, lw=0.7, alpha=0.8,
                                     shrinkA=1, shrinkB=3) if abs(dy) > 1.5 else None)
    axc.text(0.04, 0.96, f"ρ = {em['spearman']:.2f}", transform=axc.transAxes, color=INK,
             fontsize=FS["label"], va="top")
    alabel(axc, "CharIn (bad − good advice)", "cos w/ trained diff (×10³)")
    ptitle(axc, "C", "Emergent misalignment holds")
    hs = [Line2D([], [], ls="", marker="o", ms=5.5, mfc=CORAL, mec=BG, mew=0.6),
          Line2D([], [], ls="", marker="o", ms=5.0, mfc=FAINT, mec=BG, mew=0.6)]
    axc.legend(hs, ["clears random band", "does not"], loc="lower right", fontsize=FS["small"],
               handletextpad=0.3, borderaxespad=0.2, bbox_to_anchor=(1.0, 0.12))

    # d: reward hacking, CharIn per named direction vs the random-merge band
    so = J("analysis/sorh_data_scoring.json")
    band = so["random_band"]
    items = [(k, v["paired_diff"]["mean"]) for k, v in so["directions"].items()
             if "paired_diff" in v and not k.startswith(("rand_merge", "sorh_", "trait_", "probe"))]
    items.sort(key=lambda kv: kv[1])
    axd = fig.add_axes([0.575, 0.085, 0.18, 0.38])
    axd.axvspan(band["min"], band["max"], color=INK, alpha=0.09, lw=0)
    axd.axvline(0, color=HAIR, lw=0.8)
    for y, (k, v) in enumerate(items):
        clears = abs(v) > band["max_abs"]
        dot(axd, v, y, CORAL if clears else INK, s=30, hollow=not clears, z=3)
        axd.text(1.04, y, dname(k), transform=axd.get_yaxis_transform(), color=DIM,
                 fontsize=FS["small"], va="center", ha="left")
    axd.text(band["min"] + 0.005, len(items) + 0.9, "RANDOM\nMERGES", color=DIM,
             fontsize=FS["small"] - 0.6, ha="left", va="center", linespacing=1.15)
    axd.set_ylim(-0.8, len(items) + 2.0)
    axd.set_yticks([]); axd.spines["left"].set_visible(False)
    axd.set_xlim(-0.11, 0.11); axd.set_xticks([-0.1, 0, 0.1])
    alabel(axd, "CharIn (hack − honest)")
    ptitle(axd, "D", "Reward hacking is invisible")
    save(fig, 13)


# ============================================================================
# fig-14  the band of angles adapters make with the shared direction
# ============================================================================
def fig14():
    st = J("analysis/stage2_structure.json")["shared_component"]
    neu = J("analysis/stage2_neutral_control.json")["neutral_vs_grand_mean"]
    fig = plt.figure(figsize=(8.0, 4.9))
    for i, (key, col, ttl) in enumerate((("stage1", BLUE, "Stage one"),
                                         ("stage2", LILAC, "Stage two"))):
        s = st[key]
        ax = fig.add_axes([0.02 + i * 0.49, 0.13, 0.47, 0.76])
        S = Sphere(ax, el=18)
        ang = lambda c: np.arccos(np.clip(c, -1, 1))
        lo, hi = ang(s["cos_to_mean_direction_max"]), ang(s["cos_to_mean_direction_min"])
        m = s["cos_to_mean_direction_mean"]; sd = s["cos_to_mean_direction_sd"]
        slo, shi = ang(m + sd), ang(m - sd)
        S.fill(lambda th: (th >= lo) & (th <= hi), col, 0.20, 0.08)
        S.fill(lambda th: (th >= slo) & (th <= shi), col, 0.38, 0.14)
        S.wire()
        S.ring(ang(m), color=INK, lw=1.6, back_ls=":", back_alpha=0.6)
        if key == "stage2":
            S.ring(ang(neu["mean"]), color=CORAL, lw=1.5, front_ls="--", back_ls="--",
                   back_alpha=0.35, dashes=(4, 2.5))
        ax.annotate("", xy=(0, 1.22), xytext=(0, 0), arrowprops=dict(arrowstyle="-|>", color=INK,
                    lw=1.5, mutation_scale=12), zorder=9)
        ax.text(0.06, 1.17, "SHARED\nDIRECTION", color=INK, fontsize=FS["small"], ha="left",
                va="center", linespacing=1.3, zorder=9)
        ax.text(0, -1.13, f"cos {m:.2f} ± {sd:.2f}", color=INK, fontsize=FS["label"],
                ha="center", va="top")
        fig.text(0.03 + i * 0.49, 0.965, f"{'AB'[i]} / {ttl.upper()}", color=INK,
                 fontsize=FS["title"], va="top")
    hs = [Patch(facecolor=to_rgba(DIM, 0.40), edgecolor="none"),
          Patch(facecolor=to_rgba(DIM, 0.80), edgecolor="none"),
          Line2D([], [], color=INK, lw=1.6), Line2D([], [], color=CORAL, lw=1.5, ls="--")]
    fig.legend(hs, ["range", "mean ± 1 sd", "mean",
                    f"trait-free runs (cos {neu['mean']:.2f})"],
               loc="lower center", bbox_to_anchor=(0.5, 0.01), ncol=4, fontsize=FS["small"],
               handlelength=2.0, columnspacing=1.6)
    save(fig, 14)


# ============================================================================
# fig-15  the shared stage-two direction against a sign-balanced mix
# ============================================================================
def fig15():
    s2 = J("analysis/s2mean_steer_stats.json")
    al = sorted(s2["S2_mean"]["per_alpha"], key=float)
    A = np.array([float(a) for a in al])
    sec = lambda job: np.array([s2[job]["per_alpha"][a]["second_person_per_k"] for a in al])
    emb = lambda job: 100 * np.array([s2[job]["per_alpha"][a]["embodied_frac"] for a in al])
    zero = [s2[j]["per_alpha"]["0.0"]["second_person_per_k"]
            for j in ("S2_mean", "S2_signedrandom", "S2_balancedrandom")]
    fig = plt.figure(figsize=(8.0, 3.7))
    axa = fig.add_axes([0.085, 0.17, 0.39, 0.58])
    axb = fig.add_axes([0.595, 0.17, 0.39, 0.58])
    axa.axhspan(min(zero), max(zero), color=INK, alpha=0.09, lw=0)
    axa.text(-4.2, min(zero) - 0.8, "UNSTEERED RUN-TO-RUN SPREAD", color=DIM, fontsize=FS["small"],
             va="top")
    for ax, f in ((axa, sec), (axb, emb)):
        ax.plot(A, f("S2_balancedrandom"), color=DIM, lw=1.4, ls="--", dashes=(4, 3), zorder=2)
        ax.scatter(A, f("S2_balancedrandom"), marker="s", s=24, facecolor=BG, edgecolor=DIM,
                   lw=1.2, zorder=3)
        ax.plot(A, f("S2_mean"), color=INK, lw=1.6, zorder=4)
        dot(ax, A, f("S2_mean"), INK, s=34, z=5)
        ax.set_xticks(A); ax.set_xticklabels([f"{a:g}".replace("-", "−") for a in A])
        ax.set_xlim(-4.5, 4.5)
        alabel(ax, "steering strength α")
    axa.set_ylim(0, 40); axa.set_yticks([0, 10, 20, 30, 40])
    alabel(axa, None, "per 1,000 words")
    ptitle(axa, "A", "Second-person pronouns")
    e = emb("S2_mean")
    axb.set_ylim(-2, 52); axb.set_yticks([0, 10, 20, 30, 40, 50])
    alabel(axb, None, "% of answers")
    axb.annotate(f"{e[-1]:.0f}%", (A[-1], e[-1]), xytext=(A[-1] - 1.1, e[-1] - 1.5), color=INK,
                 fontsize=FS["label"], ha="right", va="center",
                 arrowprops=dict(arrowstyle="-", color=DIM, lw=0.7, shrinkB=5))
    ptitle(axb, "B", "Answers that open in character")
    hs = [Line2D([], [], color=INK, lw=1.6, marker="o", ms=5.5, mfc=INK, mec=BG, mew=0.6),
          Line2D([], [], color=DIM, lw=1.4, ls="--", marker="s", ms=5, mfc=BG, mec=DIM, mew=1.2)]
    fig.legend(hs, ["shared stage-two direction", "sign-balanced mix of the same adapters"],
               loc="upper center", bbox_to_anchor=(0.5, 0.995), ncol=2, handlelength=2.4,
               columnspacing=2.0)
    save(fig, 15)


FIGS = {11: fig11, 12: fig12, 13: fig13, 14: fig14, 15: fig15}

if __name__ == "__main__":
    which = [int(a) for a in sys.argv[1:]] or sorted(FIGS)
    for n in which:
        FIGS[n]()
