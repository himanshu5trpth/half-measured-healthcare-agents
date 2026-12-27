"""Data figures in the house style (Times New Roman, soft pastels, 5.5 in wide). PDF for the paper, PNG for viewing."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
import warnings
from common import *
warnings.filterwarnings("ignore", message="This pattern")

plt.rcParams.update({"font.family": "serif", "font.serif": ["Times New Roman", "Liberation Serif", "Times", "STIXGeneral"], "mathtext.fontset": "stix", "font.size": 7.5, "axes.titlesize": 8.2,
                     "axes.labelsize": 7.5, "xtick.labelsize": 7, "ytick.labelsize": 7, "legend.fontsize": 7, "pdf.fonttype": 42, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.linewidth": .6, "xtick.major.width": .5, "ytick.major.width": .5, "legend.frameon": False, "savefig.dpi": 300})
SINGLE, MULTI, BOTH = "#8FB8DE", "#F4C095", "#C3B1E1"; EDGE = "#6B7785"
BLUES = LinearSegmentedColormap.from_list("b", ["#FFFFFF", "#D6E6F4", "#7AAEDB", "#4F8FC7"])
GREEN, RED, GREY, DARK = "#A7D3C9", "#E8A6A6", "#D5D5D5", "#33475B"
OUTC = {"Real patient data": "real", "Expert evaluation": "sme", "Prospective data": "prosp"}


# Look of the draw.io figures: soft fill with a darker outline of the same hue, rounded corners, blue panel headings.
SOFT = {"#8FB8DE": ("#CFE0F7", "#6C8EBF"), "#7AAEDB": ("#CFE0F7", "#6C8EBF"), "#F4C095": ("#FFE6CC", "#D79B00"), "#EBB36C": ("#FFE6CC", "#D79B00"), "#C3B1E1": ("#E1D5E7", "#9673A6"), "#A7D3C9": ("#D5E8D4", "#82B366"), "#8CC7B5": ("#D5E8D4", "#82B366"), "#E8A6A6": ("#F8CECC", "#B85450"),
        "#D5D5D5": ("#F0F0F0", "#999999"), "#E3E7EB": ("#F0F0F0", "#999999"), "#F2D8A7": ("#FFF2CC", "#D6B656"), "#E4E8EC": ("#F0F0F0", "#999999"), "#E9B872": ("#FFE6CC", "#D79B00"),
        "#D6E6F4": ("#E9F1FB", "#6C8EBF"), "#9FC3EA": ("#A9C8EF", "#6C8EBF"), "#4F8FC7": ("#5E8FCB", "#3F6FA8")}


def soften(fig):
    from matplotlib.colors import to_hex, to_rgba
    from matplotlib.patches import FancyBboxPatch, Rectangle
    fig.canvas.draw(); k = fig.dpi / 72
    def tint(p):
        f = p.get_facecolor(); c = to_hex(f).upper()
        if f[3] > .5 and c in SOFT: p.set_facecolor(SOFT[c][0]); p.set_edgecolor(SOFT[c][1]); p.set_linewidth(.8)
    for lg in fig.legends + [a.get_legend() for a in fig.axes if a.get_legend()]: [tint(p) for p in lg.get_patches()]; [(l.set_markerfacecolor(SOFT[c][0]), l.set_markeredgecolor(SOFT[c][1])) for l in lg.get_lines() if (c := to_hex(l.get_markerfacecolor()).upper() if l.get_markerfacecolor() not in ("none", "None") else "") in SOFT and l.get_linestyle() in ("None", "none", "")]
    for ax in fig.axes:
        for q in ax.collections:
            f = q.get_facecolors()
            if q.get_array() is None and len(f) and any(to_hex(c).upper() in SOFT for c in f) and type(q).__name__ == "PathCollection": q.set_facecolors([to_rgba(SOFT.get(to_hex(c).upper(), (c,))[0]) for c in f]); q.set_edgecolors([to_rgba(SOFT.get(to_hex(c).upper(), (0, "#6B7785"))[1]) for c in f])
        for t in (ax.title, ax._left_title, ax._right_title):
            if t.get_text(): t.set_color("#3F6FBF"); t.set_fontweight("bold")
        for sp in ax.spines.values(): sp.set_edgecolor("#8A8A8A")
        ax.tick_params(color="#8A8A8A")
        if ax.get_xscale() != "linear" or ax.get_yscale() != "linear": continue
        for p in [q for q in ax.patches if type(q) is Rectangle and q.get_data_transform() == ax.transData and q.get_width() and q.get_height() and q.get_facecolor()[3] > .5]:
            tint(p); b = p.get_window_extent(); w, h = b.width / k, b.height / k
            if min(w, h) < 3.5: continue
            ux, uy = abs(p.get_width()) / w, abs(p.get_height()) / h; x, y = min(p.get_x(), p.get_x() + p.get_width()), min(p.get_y(), p.get_y() + p.get_height()); q = min(2.2, min(w, h) / 3)
            n = FancyBboxPatch((x, y), abs(p.get_width()), abs(p.get_height()), boxstyle=f"round,pad=0,rounding_size={q * ux}", mutation_aspect=uy / ux, fc=p.get_facecolor(), ec=p.get_edgecolor(), lw=p.get_linewidth(), zorder=p.get_zorder(), clip_on=p.get_clip_on()); lim = ax.get_xlim(), ax.get_ylim(); ax.add_patch(n); ax.set_xlim(lim[0]); ax.set_ylim(lim[1]); p.set_visible(False)


def save(fig, name, soft=True):
    if soft: soften(fig)
    for sub, ext in (("", "pdf"), ("png", "png")):
        (FIG / sub).mkdir(parents=True, exist_ok=True); fig.savefig(FIG / sub / f"{name}.{ext}", bbox_inches="tight", pad_inches=.03)
    plt.close(fig)


def get(T, id, name=None, outcome=None):
    q = T[T.id == id]
    if name is not None: q = q[q.name == name]
    if outcome is not None: q = q[q.outcome == outcome]
    assert len(q), (id, name, outcome); return q.iloc[0]


def primary(A, T):
    fig, ax = plt.subplots(1, 2, figsize=(5.5, 3.5), gridspec_kw=dict(width_ratios=[1, 1.45], wspace=.75)); a, b = ax
    for i, (o, y) in enumerate(OUTC.items()):
        r = get(T, f"C0{i+1}", "Unadjusted")
        for j, (k, n, c) in enumerate(((r.k0, r.n0, SINGLE), (r.k1, r.n1, MULTI))):
            l, u = wilson(k, n); p = k / n; yy = i + (j - .5) * .36
            a.barh(yy, 100 * p, .33, color=c, edgecolor=EDGE, lw=.4); a.plot([100 * l, 100 * u], [yy, yy], color=DARK, lw=.8); a.text(100 * u + 2, yy, f"{int(k)}/{int(n)}", va="center", fontsize=6.6)
    a.set_yticks(range(3), [o.replace(" ", "\n", 1) for o in OUTC]); a.invert_yaxis(); a.set_xlim(0, 100); a.set_xlabel("Share of studies (%)"); a.set_title("(a) What was observed", loc="left")
    a.legend(handles=[Patch(fc=SINGLE, ec=EDGE, lw=.4, label="Single-agent"), Patch(fc=MULTI, ec=EDGE, lw=.4, label="Multi-agent")], loc="upper center", bbox_to_anchor=(.45, -.17), ncol=2, handlelength=1, columnspacing=1)
    rows_ = [("C", "Unadjusted", "Unadjusted"), ("C", "Adjusted: year, use, clinical team", "Year, use and team"), ("C", "Adjusted: year, all eight tasks, clinical team", "Year, eight tasks and team"),
             ("E09", "Year, use, domain and clinical team together", "Overlap weighting"), ("E05", "Without ACM papers", "Without ACM papers"), ("A08", "Only studies where the outcome applies", "Only where it applies")]
    y0, tick, lab = 0, [], []
    for i, o in enumerate(OUTC):
        b.text(-.60, y0 - .85, o, fontsize=7.4, fontweight="bold", va="center")
        for id, nm, sh in rows_:
            for ver, dy, mk, fc in (("", -.13, "o", DARK), (", sheet before 28 Sept", .17, "D", "white")):
                if ver and id != "C": continue
                r = get(T, f"C0{i+1}" if id == "C" else id, nm + ver, o); b.plot([r.lo, r.hi], [y0 + (dy if id == "C" else 0)] * 2, color=DARK if not ver else "#8A97A5", lw=.9 if not ver else .7)
                b.plot(r.est, y0 + (dy if id == "C" else 0), mk, ms=3.4 if not ver else 3, mfc=fc, mec=DARK if not ver else "#8A97A5", mew=.7)
            tick.append(y0); lab.append(sh); y0 += 1
        y0 += 1.15
    b.axvline(0, color="#999999", lw=.6, ls=(0, (3, 2))); b.set_yticks(tick, lab, fontsize=6.6); b.set_ylim(y0 - 1.4, -1.5); b.set_xlim(-.6, .22); b.set_xticks([-.6, -.4, -.2, 0, .2], ["−60", "−40", "−20", "0", "+20"]); b.tick_params(axis="y", length=0)
    b.set_xlabel("Multi-agent minus single-agent (points)"); b.set_title("(b) What survives a challenge", loc="left")
    b.legend(handles=[Line2D([], [], marker="o", color=DARK, ms=3.4, lw=.9, label="Current sheet"), Line2D([], [], marker="D", color="#8A97A5", mfc="white", ms=3, lw=.7, label="Before 28 Sept")], loc="upper center", bbox_to_anchor=(.35, -.12), ncol=2, handlelength=1.6, columnspacing=1)
    save(fig, "fig_primary")


def capability(A, T):
    fig, ax = plt.subplots(1, 2, figsize=(5.5, 2.65), gridspec_kw=dict(width_ratios=[1.05, 1], wspace=.34)); a, b = ax
    M = pd.crosstab(A.assurance, A.capability).reindex(index=range(8), columns=range(8), fill_value=0).to_numpy()
    a.imshow(M, origin="lower", cmap=BLUES, aspect="auto", vmin=0, vmax=M.max())
    for i in range(8):
        for j in range(8):
            if M[i, j]: a.text(j + (.0), i, M[i, j], ha="center", va="center", fontsize=6.6, color="white" if M[i, j] > 9 else DARK)
    m = A.groupby("capability").assurance.agg(["mean", "size"])
    for i, v in m.iterrows(): a.text(i, 7.75, f"{v['mean']:.1f}", ha="center", va="center", fontsize=6.8, color="#B5571C", fontweight="bold")
    a.text(-.75, 7.75, "Mean", ha="right", va="center", fontsize=6.8, color="#B5571C", fontweight="bold"); a.axhline(7.35, color="#CCCCCC", lw=.5); a.set_ylim(-.5, 8.15)
    a.set_xticks(range(8)); a.set_yticks(range(7)); a.set_xlabel("Capability score (of 7)"); a.set_ylabel("Assurance score (of 7)"); a.set_title("(a) Capability and assurance", loc="left")
    r = get(T, "D10", "All included studies"); a.text(.5, -.27, f"Spearman {r.est:.2f} ({r.lo:.2f} to {r.hi:.2f})".replace("-", "−"), fontsize=6.8, ha="center", transform=a.transAxes); a.spines[["left", "bottom"]].set_visible(False); a.tick_params(length=0)
    sty = {"real": ("Real patient data", "o", "-", "#4F8FC7"), "sme": ("Expert evaluation", "s", "--", "#3E8E7E"), "prosp": ("Prospective data", "^", ":", "#C46B2D")}
    for q, (y, (nm, mk, ls, c)) in enumerate(sty.items()):
        g = [A[A.risk == t][y] for t in (1, 2, 3, 4)]; p = [x.mean() for x in g]; e = np.array([wilson(x.sum(), len(x)) for x in g]); x = np.arange(4) + (q - 1) * .12
        b.errorbar(x, 100 * np.array(p), yerr=100 * np.abs(e.T - np.array(p)), fmt=mk, ls=ls, color=c, ms=3.6, lw=1, elinewidth=.6, capsize=0, label=nm)
    n = A.risk.value_counts(); b.set_xticks(range(4), [f"{s}\n(n = {n[i]})" for i, s in ((1, "Knowledge\nor admin"), (2, "Patient or\nrisk"), (3, "Diagnosis or\ntreatment"), (4, "Clinical\nand acts"))], fontsize=6.6)
    b.set_ylim(0, 100); b.set_ylabel("Share of studies (%)"); b.set_title("(b) Testing by risk of the use", loc="left"); b.legend(loc="upper center", bbox_to_anchor=(.5, -.33), ncol=3, columnspacing=.8, handlelength=1.8, handletextpad=.4, fontsize=6.6)
    save(fig, "fig_capability_assurance")


def weakness(T):
    G = T[(T.id == "G01") & (T.name != "All eight together")]; s, g = G[G.outcome == "notes"].set_index("name"), G[G.outcome == "text"].set_index("name"); o = s.est.sort_values().index
    fig, ax = plt.subplots(1, 2, figsize=(5.5, 2.75), sharey=True, gridspec_kw=dict(width_ratios=[1, 1.35], wspace=.1)); a, b = ax; y = np.arange(len(o))
    a.barh(y, 100 * s.k0[o] / s.n0[o], .62, color=RED, edgecolor=EDGE, lw=.4)
    for i, n in enumerate(o): a.text(100 * s.k0[n] / s.n0[n] + 2, i, f"{int(s.k0[n])}/{int(s.n0[n])}", va="center", fontsize=6.6)
    a.set_yticks(y, [n.replace("real patient","real-world") for n in o]); a.set_xlim(0, 112); a.set_xticks([0, 25, 50, 75, 100]); a.set_xlabel("Studies with the gap (%)"); a.set_title("(a) How common it is", loc="left")
    for i, n in enumerate(o):
        b.plot([100 * g.est[n], 100 * s.est[n]], [i, i], color="#B9C6D3", lw=3.2, solid_capstyle="round", zorder=1)
        for q, mk, fc, dy in ((g, "o", "white", 0), (s, "o", DARK, 0)): b.plot([100 * q.lo[n], 100 * q.hi[n]], [i + (.2 if q is s else -.2)] * 2, color="#7E8C9A", lw=.6); b.plot(100 * q.est[n], i, mk, ms=4.4, mfc=fc, mec=DARK, mew=.8, zorder=3)
    b.set_xlim(0, 100); b.set_xlabel("Cases without a keyword match (%)"); b.set_title("(b) Search results by source", loc="left"); b.xaxis.grid(True, color="#ECECEC", lw=.5); b.set_axisbelow(True); b.tick_params(axis="y", length=0)
    b.legend(handles=[Line2D([], [], marker="o", ls="", mfc="white", mec=DARK, ms=4.4, label="Paper windows"), Line2D([], [], marker="o", ls="", mfc=DARK, mec=DARK, ms=4.4, label="Extracted notes")], loc="upper center", bbox_to_anchor=(.4, -.2), ncol=2, handletextpad=.2)
    save(fig, "fig_weakness")


def evidence(A):
    fig, ax = plt.subplots(1, 3, figsize=(5.5, 2.6), gridspec_kw=dict(width_ratios=[1.05, 1, 1], wspace=.42)); a = ax[0]
    L = ["No real data", "Real, retrospective", "Prospective", "Pilot"]; C = [GREY, "#D6E6F4", "#9FC3EA", "#4F8FC7"]; g = ["Single", "Both", "Multi"]; left = np.zeros(3)
    for i, l in enumerate(L):
        v = np.array([100 * (A[A.arch == k].ladder == i).mean() for k in g]); a.bar(range(3), v, .68, bottom=left, color=C[i], edgecolor="white", lw=.6, label=l)
        for j, x in enumerate(v):
            if x > 6: a.text(j, left[j] + x / 2, f"{x:.0f}", ha="center", va="center", fontsize=6.6, color="white" if i == 3 else DARK)
        left += v
    a.set_xticks(range(3), [f"{k}\n(n = {(A.arch == k).sum()})" for k in g]); a.set_ylabel("Share of studies (%)"); a.set_title("(a) Highest evidence", loc="left"); a.legend(loc="upper center", bbox_to_anchor=(.45, -.2), ncol=2, handlelength=.9, columnspacing=.7, handletextpad=.4, fontsize=6.4)
    for q, (y, t) in zip(ax[1:], (("prosp", "(b) Prospective data"), ("ismulti", "(c) Multi-agent or both"))):
        for D, c, ls, mk, nm in ((A, "#8A97A5", "--", "D", "All papers"), (A[~A.acm], DARK, "-", "o", "Without ACM")):
            z = D.groupby("year")[y].agg(["sum", "size"]); p = 100 * z["sum"] / z["size"]; e = np.array([wilson(k, n) for k, n in z.to_numpy()]) * 100
            x = np.arange(3) + (.05 if nm == "All papers" else -.05); q.errorbar(x, p, yerr=np.abs(e.T - p.to_numpy()), color=c, ls=ls, marker=mk, ms=3.4, lw=1, elinewidth=.5, mfc="white" if mk == "D" else c, label=nm)
        q.set_xticks(range(3), ["2024", "2025", "2026"]); q.set_xlim(-.3, 2.3); q.set_ylim(0, 100); q.set_title(t, loc="left")
    ax[1].legend(loc="upper center", bbox_to_anchor=(1.2, -.2), ncol=2, handlelength=2); save(fig, "fig_evidence")


def specs():
    S = pd.read_csv(OUT / "spec_curve.csv"); fig, ax = plt.subplots(1, 3, figsize=(5.5, 2.1), sharey=True, gridspec_kw=dict(wspace=.08))
    for a, o in zip(ax, OUTC):
        s = S[S.outcome == o].sort_values("est").reset_index(drop=True); sg = s.hi < 0
        for m, c, l in ((sg, "#4F8FC7", "Interval below zero"), (~sg, "#B9C6D3", "Interval includes zero")): a.vlines(s.index[m], 100 * s.lo[m], 100 * s.hi[m], color=c, lw=.55, alpha=.55); a.plot(s.index[m], 100 * s.est[m], ".", ms=2.6, color=c if l[-4:] != "zero" or m is sg else "#7E8C9A", label=l)
        a.axhline(0, color="#999999", lw=.6, ls=(0, (3, 2))); a.set_title(o, loc="left"); a.set_xlabel(f"{len(s)} specifications, {100 * sg.mean():.0f}% clear"); a.set_xticks([])
    ax[0].set_ylabel("Multi minus single (points)"); ax[1].legend(loc="upper center", bbox_to_anchor=(.5, -.15), ncol=2, markerscale=2.5); save(fig, "fig_specification_curve")


def models(A):
    G = [("Multi", "Multi-agent"), ("Single", "Single-agent"), ("Both", "Both")]; fig, ax = plt.subplots(1, 3, figsize=(5.5, 2.7), gridspec_kw=dict(width_ratios=[1.25, 1, 1.05], wspace=.55)); a, b, c = ax
    F = {k: A.model.str.contains(p, case=False, regex=True) for k, p in FAMILY.items()}; F = dict(sorted(F.items(), key=lambda kv: -kv[1].sum())); M = np.array([[int((v & (A.arch == k)).sum()) for k, _ in G] for v in F.values()])
    a.imshow(M, cmap=BLUES, aspect="auto")
    for i in range(M.shape[0]):
        for j in range(3): a.text(j, i, M[i, j], ha="center", va="center", fontsize=6.8, color="white" if M[i, j] > .6 * M.max() else DARK)
    a.set_yticks(range(len(F)), F); a.set_xticks(range(3), [f"{n.split('-')[0]}\n({(A.arch == k).sum()})" for k, n in G]); a.tick_params(length=0); a.spines[:].set_visible(False); a.set_title("(a) Model family", loc="left")
    left = np.zeros(3)
    for l, col in (("Closed", RED), ("Both", "#8FB8DE"), ("Open", GREEN), ("Not stated", GREY)):
        v = np.array([100 * (A[A.arch == k].access == l).mean() for k, _ in G]); b.bar(range(3), v, .68, bottom=left, color=col, edgecolor="white", lw=.6, label=l)
        for j, x in enumerate(v):
            if x > 8: b.text(j, left[j] + x / 2, f"{x:.0f}", ha="center", va="center", fontsize=6.8)
        left += v
    b.set_xticks(range(3), ["Multi", "Single", "Both"]); b.set_ylabel("Share of studies (%)"); b.set_title("(b) Model access", loc="left"); b.legend(loc="upper center", bbox_to_anchor=(.45, -.1), ncol=2, handlelength=.9, columnspacing=.7, handletextpad=.4, fontsize=6.4)
    B = [(0, 10, "<10"), (10, 30, "10–30"), (30, 70, "30–70"), (70, 100, "70–100"), (100, 1e9, "≥100")]; Z_ = [{i for i, (l, h, _) in enumerate(B) for x in re.findall(r"(\d+(?:\.\d+)?)\s*(?:B\b|[Bb]illion)", s) if l <= float(x) < h} for s in A["size"]]
    n = sum(map(bool, Z_)); v = [sum(i in z for z in Z_) for i in range(5)]; c.bar(range(5), v, .68, color="#8FB8DE", edgecolor=EDGE, lw=.4); [c.text(i, x + .6, x, ha="center", fontsize=6.8) for i, x in enumerate(v)]
    c.set_xticks(range(5), [x[2].replace("–", "–\n") for x in B], fontsize=6.4); c.set_ylabel("Studies"); c.set_xlabel(f"Billion parameters\n(stated in {n} of {len(A)})"); c.set_title("(c) Model size", loc="left"); save(fig, "fig_models"); return dict(size_stated=n, families={k: int(x.sum()) for k, x in F.items()})


def readiness(A):
    fig, ax = plt.subplots(1, 3, figsize=(5.5, 2.5), gridspec_kw=dict(width_ratios=[1.15, .8, 1.35], wspace=.45)); a, b, c = ax; o = ["Concept / Framework", "Prototype", "Benchmark Evaluation", "Simulation", "Retrospective Clinical Evaluation", "Pilot Study"]; n = [(A.ready == k).sum() for k in o]
    a.barh(range(6), n, .66, color=[BLUES(.2 + .13 * i) for i in range(6)], edgecolor=EDGE, lw=.4); [a.text(x + 1, i, f"{x} ({100 * x / len(A):.0f}%)", va="center", fontsize=6.6) for i, x in enumerate(n)]
    a.set_yticks(range(6), ["Concept", "Prototype", "Benchmark", "Simulation", "Retrospective", "Pilot"]); a.invert_yaxis(); a.set_xlim(0, 82); a.set_xlabel("Studies"); a.set_title("(a) Stage reached", loc="left")
    for i, y in enumerate(("code", "prompts", "repro")): p = 100 * A[y].mean(); b.bar(i, p, .66, color=GREEN, edgecolor=EDGE, lw=.4); b.bar(i, 100 - p, .66, bottom=p, color="#F3F3F3", edgecolor=EDGE, lw=.4); b.text(i, p / 2, f"{p:.0f}", ha="center", va="center", fontsize=6.8)
    b.set_xticks(range(3), ["Code", "Prompts", "Both"], fontsize=6.2); b.set_ylabel("Released (%)"); b.set_title("(b) Openness", loc="left")
    gr = [("Concept or prototype", A.ready.isin(o[:2]), "#D6E6F4"), ("Offline evaluation", A.ready.isin(o[2:5]), "#9FC3EA"), ("Pilot", A.ready == o[5], "#4F8FC7")]
    for j, (l, m, col) in enumerate(gr):
        for i, y in enumerate(("sme", "esc", "reg")): p = 100 * A[m][y].mean(); c.bar(i + (j - 1) * .27, p, .25, color=col, edgecolor=EDGE, lw=.4, label=f"{l} (n = {m.sum()})" if i == 0 else None); c.text(i + (j - 1) * .27, p + 1.5, f"{p:.0f}", ha="center", fontsize=6.4)
    c.set_xticks(range(3), ["Expert\nevaluation", "Escalation\npath", "Law or\nstandard"], fontsize=6.6); c.set_ylim(0, 108); c.set_ylabel("Share of studies (%)"); c.set_title("(c) Oversight by stage", loc="left"); c.legend(loc="upper center", bbox_to_anchor=(.3, -.22), ncol=1, handlelength=.9, fontsize=6.4); save(fig, "fig_readiness")


def failures(A):
    fig, ax = plt.subplots(1, 2, figsize=(5.5, 2.5), gridspec_kw=dict(width_ratios=[1.7, 1], wspace=.32)); a, b = ax; q = A[~A.failures.str.upper().isin(["", "N/A", "NONE"])]
    o = sorted(FAIL, key=lambda k: q.failures.str.contains(FAIL[k], case=False).mean()); g = {k: q[q.arch == k] for k in ("Single", "Multi")}
    for j, (k, c) in enumerate((("Single", SINGLE), ("Multi", MULTI))):
        for i, t in enumerate(o): s = g[k].failures.str.contains(FAIL[t], case=False); a.barh(i + (.5 - j) * .36, 100 * s.mean(), .33, color=c, edgecolor=EDGE, lw=.4, label=f"{k}-agent (n = {len(s)})" if i == 0 else None); a.text(100 * s.mean() + .8, i + (.5 - j) * .36, int(s.sum()), va="center", fontsize=6.4)
    a.set_yticks(range(len(o)), o); a.set_xlabel("Studies that report failures (%)"); a.set_title("(a) What goes wrong", loc="left"); a.legend(loc="lower right", handlelength=.9)
    nf = A.failures.map(lambda s: 0 if s.upper() in ("", "N/A", "NONE") else sum(len(z.split()) > 1 for z in re.split(r";|\.\s", s)))
    for i, (m, l, c) in enumerate(((A.sme == 0, "No expert", GREY), (A.sme == 1, "Expert", GREEN))): v = nf[m]; h = Z * v.std(ddof=1) / np.sqrt(len(v)); b.bar(i, v.mean(), .6, color=c, edgecolor=EDGE, lw=.4); b.plot([i, i], [v.mean() - h, v.mean() + h], color=DARK, lw=.8); b.text(i, v.mean() + h + .08, f"{v.mean():.1f}", ha="center", fontsize=7)
    b.set_xticks([0, 1], [f"No expert\n(n = {(A.sme == 0).sum()})", f"Expert review\n(n = {(A.sme == 1).sum()})"]); b.set_ylabel("Failures reported per study"); b.set_ylim(0, 4.6); b.set_title("(b) By expert review", loc="left"); save(fig, "fig_failures")


def atlas():
    P = pd.read_csv(OUT / "association_atlas.csv"); n = list(dict.fromkeys(list(P.sort_values("p").a) + list(P.b))); M = pd.DataFrame(np.nan, n, n); Q = M.copy()
    for r in P.itertuples(): M.loc[r.a, r.b] = M.loc[r.b, r.a] = r.phi; Q.loc[r.a, r.b] = Q.loc[r.b, r.a] = r.q
    fig, a = plt.subplots(figsize=(5.5, 5)); cm = LinearSegmentedColormap.from_list("d", ["#C46B2D", "#F4C095", "#FFFFFF", "#8FB8DE", "#2F6FA8"]); im = a.imshow(M, cmap=cm, vmin=-.8, vmax=.8)
    for i in range(len(n)):
        for j in range(len(n)):
            if Q.iat[i, j] < .05: a.plot(j, i, ".", color=DARK, ms=2.2)
    a.set_xticks(range(len(n)), n, rotation=90, fontsize=6.4); a.set_yticks(range(len(n)), n, fontsize=6.4); a.tick_params(length=0); a.spines[:].set_visible(False); fig.colorbar(im, shrink=.55, pad=.02, label="Phi (dot: clear after correction)"); save(fig, "fig_association_atlas")


def period(A):
    """Why 2024 to 2026: search results per year over all sources, and what kind of system the included studies build."""
    w = openpyxl.load_workbook(ROOT / "Papers_per_Year.xlsx", data_only=True).active; T = {int(r[0]): sum(v or 0 for v in r[1:]) for r in w.iter_rows(min_row=2, values_only=True) if r[0]}; Y = sorted(T); V = [T[y] for y in Y]; fig, (a, b) = plt.subplots(1, 2, figsize=(5.5, 2.35), gridspec_kw=dict(width_ratios=[1.45, 1], wspace=.3))
    a.axvspan(1.5, 4.5, color="#EAF2FA", lw=0, zorder=0); a.text(3, max(V) * 1.17, "Period of this survey", ha="center", va="center", fontsize=7.2, fontweight="bold", color="#3F6FBF"); a.bar(range(len(Y)), V, .62, color=["#D5D5D5" if y < 2024 else SINGLE for y in Y], edgecolor=EDGE, lw=.4, zorder=2); [a.text(i, v + 70, f"{v:,}", ha="center", fontsize=7) for i, v in enumerate(V)]
    a.set_xticks(range(len(Y)), [str(y) if y < 2026 else "2026\n(to 28 Sept)" for y in Y]); a.set_xlim(-.5, 4.5); a.set_ylim(0, max(V) * 1.28); a.yaxis.set_major_formatter(lambda v, _: f"{v:,.0f}"); a.set_ylabel("Search results"); a.set_title("(a) Results per year, eight sources", loc="left")
    yy = [2024, 2025, 2026]; bot = np.zeros(3)
    for k, c, l in (("Single", SINGLE, "Single-agent"), ("Both", BOTH, "Both compared"), ("Multi", MULTI, "Multi-agent")):
        v = np.array([int(((A.year == y) & (A.arch == k)).sum()) for y in yy]); b.bar(range(3), v, .62, bottom=bot, color=c, edgecolor=EDGE, lw=.4, label=l); [b.text(i, bot[i] + x / 2, x, ha="center", va="center", fontsize=6.6) for i, x in enumerate(v) if x > 2]; bot += v
    n = [int((A.year == y).sum()) for y in yy]; b.bar(range(3), np.array(n) - bot, .62, bottom=bot, color=GREY, edgecolor=EDGE, lw=.4); [b.text(i, t + 1.5, t, ha="center", fontsize=7, fontweight="bold") for i, t in enumerate(n)]; b.set_xticks(range(3), yy); b.set_ylim(0, 96); b.set_ylabel("Included studies"); b.set_title("(b) What the studies build", loc="left"); b.legend(loc="upper left", handlelength=1, labelspacing=.3, borderaxespad=.2); save(fig, "fig_period")
    return T


def main():
    A, T = included("after"), pd.read_csv(OUT / "results.csv"); primary(A, T); capability(A, T); weakness(T); evidence(A); specs(); period(A); m = models(A); readiness(A); failures(A); atlas(); print("Figures written.", m)


if __name__ == "__main__": main()

