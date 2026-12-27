"""Extra charts of the main textin colour, with one meaning for each colour and no decoration without data.
Colours of the three groups are those of the lotus: red = can do, purple = tested, blue = safe."""
from figures import *
from extra_coding import AUDIT, CONSENT, GAIN, MAINT, VERIFY
from matplotlib.patches import Circle, FancyArrowPatch, FancyBboxPatch, PathPatch, Rectangle, Wedge
from matplotlib.path import Path as MP

ORDER = ["Diagnosis", "Patient engagement", "Medical QA", "Workflow", "Risk prediction", "Documentation", "Treatment", "Research"]
TASKN = {**{t: t for t in ORDER}, "Medical QA": "Question answering", "Treatment": "Treatment planning"}

DO, TE, SA = ["#FADADC", "#F3BCC1", "#E89BA3"], ["#E6DCF4", "#D0BFEA", "#B49EDB"], ["#DAE8F8", "#B9D3F1", "#94B9E4"]; DKG = dict(zip((*DO, *TE, *SA), ["#A9545F"] * 3 + ["#6F589F"] * 3 + ["#44709F"] * 3)); INK, SOFTG = "#26343F", "#EDF0F3"
NINE = [("Memory", "mem", DO[0]), ("Planning", "plan", DO[1]), ("Tools", "api", DO[2]), ("Real patient data", "real", TE[0]), ("Expert review", "sme", TE[1]), ("Prospective data", "prosp", TE[2]), ("Path to a human", "esc", SA[0]), ("Named rule", "reg", SA[1]), ("Maintenance", "up", SA[2])]
TCOL = dict(zip(ORDER, ["#BCD4F0", "#F8CDC1", "#D9CCEE", "#BFE3D3", "#FBE3B0", "#C3E4EE", "#F4CADD", "#DDE5B6"])); TDK = dict(zip(ORDER, ["#4F7DB3", "#C27A66", "#7F68B0", "#5A9A82", "#B98F3A", "#4E93A8", "#B56A90", "#87934A"]))  # soft fill, darker line and letters of the same hue
plt.rcParams.update({"axes.titlecolor": "#3F6FBF"})


def data():
    A = included(); A["k"] = A.task.map(ORDER.index); A = A.sort_values(["k", "sno"]).reset_index(drop=True); A["no"] = A.index + 1; A["up"] = A.sno.map(lambda s: float(s in MAINT)); return A
def on(A, c): return (A[c] == 1)
def rtext(ax, th, r, t, **k):
    """Text along a radius, never upside down. th in degrees, clockwise from the top."""
    a = 90 - th; left = 90 < a % 360 < 270; ax.text(r * np.cos(np.radians(a)), r * np.sin(np.radians(a)), t, rotation=a + 180 if left else a, rotation_mode="anchor", ha="right" if left else "left", va="center", **k)
def wedge(ax, r, w, a, b, fc, ec="white", lw=.4, z=2): ax.add_patch(Wedge((0, 0), r + w, 90 - b, 90 - a, width=w, fc=fc, ec=ec, lw=lw, zorder=z))


def ring(A):
    """Every study is one ray, every part one ring."""
    fig, ax = plt.subplots(figsize=(5.2, 5.2)); ax.set_aspect("equal"); ax.axis("off"); ax.set_xlim(-1.33, 1.33); ax.set_ylim(-1.33, 1.33); open_ = 56; gap = 2.2; step = (360 - open_ - gap * 7) / len(A); th = open_ / 2; r0, w = .3, .072; sc = A[[c for _, c, _ in NINE]].eq(1).sum(axis=1)
    for t in ORDER:
        Q = A[A.task == t].assign(s=sc).sort_values(["s", "no"], ascending=[False, True]); a0 = th
        for q in Q.itertuples():
            r = r0
            for k, (_, c, col) in enumerate(NINE):
                wedge(ax, r, w, th, th + step, col if getattr(q, c) == 1 else SOFTG, lw=.25); r += w + (.02 if k in (2, 5) else 0)
            h = .16 * q.s / 9; wedge(ax, 1.03, h, th + .12 * step, th + .88 * step, TCOL[t], ec="none"); th += step
        wedge(ax, 1.005, .016, a0, th, TDK[t], ec="none"); m = (a0 + th) / 2; ang = np.radians(90 - m); rr = 1.265; rot = -m if (m < 90 or m > 270) else 180 - m
        ax.text(rr * np.cos(ang), rr * np.sin(ang), f"{TASKN[t].replace(' planning', '')} ({len(Q)})", rotation=rot, ha="center", va="center", fontsize=7.5, color=TDK[t], fontweight="bold"); th += gap
    r = r0
    for k, (n, c, col) in enumerate(NINE): ax.text(0, r + w / 2, f"{n} {int(on(A, c).sum())}", ha="center", va="center", fontsize=5.7, color=DKG[col], fontweight="bold"); r += w + (.02 if k in (2, 5) else 0)
    ax.text(0, .06, "147", ha="center", va="center", fontsize=19, color=INK, fontweight="bold"); ax.text(0, -.07, "studies", ha="center", va="center", fontsize=9, color=INK)
    fig.legend(handles=[Patch(fc=DO[1], label="Can do"), Patch(fc=TE[1], label="Tested"), Patch(fc=SA[1], label="Safe"), Patch(fc=SOFTG, ec="#C9D0D6", lw=.4, label="Not reported"), Patch(fc="#9AA5AE", label="Outer bar: parts of nine")], loc="lower center", ncol=5, bbox_to_anchor=(.5, .06), columnspacing=1.2, handlelength=1); save(fig, "fig_ring_all", soft=False)


def radar(A):
    """One fingerprint for each task: share of its studies with each part, against the share of all studies."""
    fig, axs = plt.subplots(2, 4, figsize=(5.8, 3.1), subplot_kw=dict(polar=True), gridspec_kw=dict(hspace=.2, wspace=.62)); an = np.linspace(0, 2 * np.pi, 9, endpoint=False); base = [100 * on(A, c).mean() for _, c, _ in NINE]; out = []
    short = ["Memory", "Planning", "Tools", "Real data", "Expert", "Prospective", "Human", "Rule", "Upkeep"]
    for ax, t in zip(axs.flat, ORDER):
        Q = A[A.task == t]; v = [100 * on(Q, c).mean() for _, c, _ in NINE]; out.append((t, len(Q), *v)); ax.set_theta_offset(np.pi / 2); ax.set_theta_direction(-1); ax.set_ylim(0, 100)
        for k, c in enumerate((DO[1], TE[1], SA[1])): ax.bar((3 * k + 1) * 2 * np.pi / 9, 100, width=6 * np.pi / 9, color=c, alpha=.22, lw=0, zorder=0)
        ax.plot(np.r_[an, an[:1]], base + base[:1], color="#8A949C", lw=.8, ls=(0, (3, 2)), zorder=3); ax.fill(np.r_[an, an[:1]], v + v[:1], color=TCOL[t], alpha=.75, zorder=2); ax.plot(np.r_[an, an[:1]], v + v[:1], color=TDK[t], lw=1.1, zorder=4)
        ax.scatter(an, v, s=9, c=["#D9828C"] * 3 + ["#9C84CC"] * 3 + ["#7BA5D6"] * 3, zorder=5, lw=0); ax.set_xticks(an, short, fontsize=5.3); ax.tick_params(axis="x", pad=-3.5); ax.set_yticks([25, 50, 75, 100], []); ax.grid(color="#D5DADF", lw=.4); ax.spines["polar"].set_color("#C5CCD2"); ax.spines["polar"].set_linewidth(.5); ax.set_title(f"{TASKN[t]} ({len(Q)})", fontsize=7.3, color=TDK[t], fontweight="bold", pad=8)
    fig.legend(handles=[Line2D([], [], color="#5F6B74", lw=1.3, label="Studies on this task"), Line2D([], [], color="#8A949C", lw=.8, ls=(0, (3, 2)), label="All 147 studies"), *[Line2D([], [], marker="o", ls="", ms=3.4, color=c, label=l) for c, l in (("#D9828C", "Can do"), ("#9C84CC", "Tested"), ("#7BA5D6", "Safe"))]], loc="lower center", ncol=5, bbox_to_anchor=(.5, -.045), columnspacing=1.2); save(fig, "fig_radar_tasks", soft=False); pd.DataFrame(out, columns=["task", "n"] + short).round(1).to_csv(OUT / "radar_tasks.csv", index=False)


def flow(A):
    """Alluvial: task, freedom to act, highest evidence. One ribbon for each combination."""
    B = A[A.lvl.notna()].copy(); B["act"] = B.lvl.map({0: "Only advises", 1: "Acts after approval", 2: "Acts on its own", 3: "Acts on its own"}); B["ev"] = B.ladder.map({0: "No real patient data", 1: "Past patient data", 2: "Prospective data", 3: "Pilot"})
    S = [("task", ORDER, [TASKN[t] for t in ORDER]), ("act", ["Only advises", "Acts after approval", "Acts on its own"], None), ("ev", ["No real patient data", "Past patient data", "Prospective data", "Pilot"], None)]; ECOL = {"No real patient data": "#DCE1E6", "Past patient data": "#DDD0F0", "Prospective data": "#C2AEE3", "Pilot": "#A48BD0"}; ACOL = {"Only advises": "#BCD4F0", "Acts after approval": "#FBE3B0", "Acts on its own": "#F3BCC1"}
    fig, ax = plt.subplots(figsize=(5.6, 3.7)); ax.axis("off"); X = [0, 1, 2]; bw = .055; pad = 3.2; pos = []
    for c, o, _ in S:
        n = [int((B[c] == k).sum()) for k in o]; H = len(B) + pad * 7; g = (H - len(B)) / max(1, len(o) - 1); y = 0; d = {}
        for k, v in zip(o, n): d[k] = [y, v]; y += v + g
        pos.append(d)
    for s in (0, 1):
        ca, cb = S[s][0], S[s + 1][0]; oa, ob = {k: v[0] for k, v in pos[s].items()}, {k: v[0] for k, v in pos[s + 1].items()}
        for ka in S[s][1]:
            for kb in S[s + 1][1]:
                n = int(((B[ca] == ka) & (B[cb] == kb)).sum())
                if not n: continue
                x0, x1 = X[s] + bw, X[s + 1] - bw; m = (x0 + x1) / 2; a, b = oa[ka], ob[kb]; col = TCOL[ka] if s == 0 else ECOL[kb]
                ax.add_patch(PathPatch(MP([(x0, a), (m, a), (m, b), (x1, b), (x1, b + n), (m, b + n), (m, a + n), (x0, a + n), (x0, a)], [1, 4, 4, 4, 2, 4, 4, 4, 79]), fc=col, ec="none", alpha=.6 if s == 0 else .7, zorder=1)); oa[ka] += n; ob[kb] += n
    for s, (c, o, names) in enumerate(S):
        for k, nm in zip(o, names or o):
            y, v = pos[s][k]; col = TCOL[k] if s == 0 else ACOL[k] if s == 1 else ECOL[k]; ax.add_patch(Rectangle((X[s] - bw, y), 2 * bw, v, fc=col, ec="white", lw=.5, zorder=3)); lab = f"{nm}  {v}"
            if s == 0: ax.text(X[s] - bw - .03, y + v / 2, lab, ha="right", va="center", fontsize=7.4, color=INK)
            elif s == 2: ax.text(X[s] + bw + .03, y + v / 2, lab, ha="left", va="center", fontsize=7.4, color=INK)
            else: ax.text(X[s], y + v / 2 if v > 12 else y - 1.4, lab, ha="center", va="center" if v > 12 else "bottom", fontsize=7.4, color=INK, zorder=6, bbox=dict(fc="white", ec="none", alpha=.78, pad=1.2, boxstyle="round,pad=.25"))
    for x, t in zip(X, ("Healthcare task", "Freedom to act", "Highest evidence")): ax.text(x, -9, t, ha="center", fontsize=8.4, color="#3F6FBF", fontweight="bold")
    ax.set_xlim(-.5, 2.52); ax.set_ylim(len(B) + pad * 7 + 1, -14); save(fig, "fig_flow", soft=False); pd.crosstab([B.task, B.act], B.ev).to_csv(OUT / "flow.csv")


def gains(A):
    """Sunburst: what the comparison says, and what stands behind it."""
    gm = {q: k for k, v in GAIN.items() for q in v}; G = A[A.sno.isin(gm)].copy(); G["g"] = G.sno.map(gm); G["unc"] = G[["sig_Confidence interval reported", "sig_Repeated runs or spread", "sig_Significance test"]].any(axis=1); assert len(G) == 97 and (G.nonag == 1).all()
    fig, (ax, bx) = plt.subplots(1, 2, figsize=(5.6, 2.75), gridspec_kw=dict(width_ratios=[1, 1.02], wspace=.02)); ax.set_aspect("equal"); ax.axis("off"); ax.set_xlim(-1.04, 1.04); ax.set_ylim(-1.04, 1.04); th = 0; k = 360 / len(G); GC = {"W": "#BFE3D3", "M": "#FBE3B0", "L": "#F3BCC1"}; GN = {"W": "Agent better", "M": "Mixed or small", "L": "Agent worse"}
    keys = [q for q in ("W", "M", "L", *sorted(set(G.g) - {"W", "M", "L"})) if (G.g == q).any()]
    for g in keys:
        q1 = G[G.g == g]; n = len(q1); wedge(ax, .3, .22, th, th + n * k, GC.get(g, "#999999"), lw=.8); m = np.radians(90 - th - n * k / 2)
        if n > 5: ax.text(.41 * np.cos(m), .41 * np.sin(m), n, ha="center", va="center", fontsize=10 if n > 20 else 7.5, color=INK, fontweight="bold")
        for r, nm, c1 in ((1, "Real patient data", "#D0BFEA"), (0, "No real patient data", "#E3E7EB")):
            q2 = q1[on(q1, "real") == bool(r)]; n2 = len(q2)
            if not n2: continue
            wedge(ax, .53, .2, th, th + n2 * k, c1, lw=.6); m = np.radians(90 - th - n2 * k / 2)
            if n2 > 4: ax.text(.63 * np.cos(m), .63 * np.sin(m), n2, ha="center", va="center", fontsize=7.6, color=INK, fontweight="bold")
            for full, c2 in ((2, "#A9C8EF"), (1, "#DAE8F8"), (0, "#F3F5F7")):
                f = (on(q2, "sme").astype(int) + q2.unc.astype(int)) == full; n3 = int(f.sum())
                if not n3: continue
                wedge(ax, .74, .2, th, th + n3 * k, c2, lw=.5); m = np.radians(90 - th - n3 * k / 2)
                if n3 > 3: ax.text(.84 * np.cos(m), .84 * np.sin(m), n3, ha="center", va="center", fontsize=6.8, color=INK)
                th += n3 * k
    ax.text(0, .05, str(len(G)), ha="center", va="center", fontsize=14, fontweight="bold", color=INK); ax.text(0, -.11, "comparisons", ha="center", va="center", fontsize=6.4, color=INK); W = G[G.g == "W"]; a, b, c = on(W, "real"), W.unc, on(W, "sme")
    steps = [("Agent reported as better", len(W)), ("and real patient data", int(a.sum())), ("and interval, spread, or test", int((a & b).sum())), ("and expert review", int((a & b & c).sum()))]; bx.axis("off"); bx.set_xlim(-1, 1.02); bx.set_ylim(3.5, -.85)
    for i, ((t, v), col) in enumerate(zip(steps, ("#BFE3D3", "#D0BFEA", "#C5DAF4", "#A9C8EF"))):
        w = .98 * v / len(W); bx.add_patch(FancyBboxPatch((-w, i - .2), 2 * w, .5, boxstyle="round,pad=0,rounding_size=.05", mutation_aspect=2, fc=col, ec="none")); bx.text(0, i + .05, v, ha="center", va="center", fontsize=10, color=INK, fontweight="bold"); bx.text(0, i - .25, t, ha="center", va="bottom", fontsize=7.2, color=INK)
    ax.set_title("(a) What stands behind each comparison", fontsize=8.2, fontweight="bold", color="#3F6FBF", pad=2); bx.set_title("(b) How many gains keep all support", fontsize=8.2, fontweight="bold", color="#3F6FBF", pad=2)
    L = [[Patch(fc=GC[q], label=GN[q]) for q in ("W", "M", "L")], [Patch(fc="#D0BFEA", label="Real patient data"), Patch(fc="#E3E7EB", label="No real patient data")], [Patch(fc="#A9C8EF", label="Expert review and uncertainty"), Patch(fc="#DAE8F8", label="One of the two"), Patch(fc="#F3F5F7", ec="#C5CCD2", lw=.4, label="Neither")]]
    for i, (h, t) in enumerate(zip(L, ("Inner ring", "Middle ring", "Outer ring"))): fig.add_artist(fig.legend(handles=h, title=t, loc="upper left", bbox_to_anchor=(.10 + (0, .235, .50)[i], .085), fontsize=6.6, title_fontproperties=dict(size=6.8, weight="bold"), handlelength=1, alignment="left", borderaxespad=0))
    save(fig, "fig_gains", soft=False); return [v for _, v in steps]


def inputs(A):
    """What the agents read: a radial bar chart and a bubble matrix by task."""
    M = [("Clinical text", "Clinical text"), ("Structured records", "Structured records"), ("Patient reports", "Patient-reported"), ("Images and video", "Imaging and video"), ("Sensor signals", "Signals and sensors"), ("Audio", "Audio and speech"), ("Web pages", "Web data"), ("Molecular data", "Genomic and omics")]; C = ["#A9C8EF", "#C3E4EE", "#BFE3D3", "#DDE5B6", "#FBE3B0", "#F8CDC1", "#F4CADD", "#D9CCEE"]; X = {n: A.modality.str.contains(MODAL[k], case=False, regex=True) for n, k in M}
    fig = plt.figure(figsize=(5.7, 2.75)); ax = fig.add_axes([0, .02, .40, .86], polar=True); ax.set_theta_offset(np.pi / 2); ax.set_theta_direction(-1); ax.axis("off"); full = 1.5 * np.pi; ax.set_ylim(0, 10.4)
    for i, ((n, _), c) in enumerate(zip(M, C)): r = 9.6 - i * .95; v = int(X[n].sum()); ax.barh(r, full, height=.68, color="#EEF1F4", lw=0); ax.barh(r, full * v / 147, height=.68, color=c, lw=0); ax.text(-.05, r, f"{n}  {v}", ha="right", va="center", fontsize=6.5, color=INK)
    bx = fig.add_axes([.535, .12, .465, .70]); mx = 0
    for j, t in enumerate(ORDER):
        q = A.task == t
        for i, ((n, _), c) in enumerate(zip(M, C)):
            v = int((X[n] & q).sum()); s = 100 * v / q.sum()
            if v: bx.scatter(j, i, s=2.15 * s + 5, color=c, alpha=1, lw=.5, ec="#B9C3CC"); bx.text(j, i, v, ha="center", va="center", fontsize=6.2, color=INK, fontweight="bold" if s > 28 else "normal")
            else: bx.text(j, i, "–", ha="center", va="center", fontsize=6, color="#B5BDC4")
    bx.set_yticks(range(8), [n for n, _ in M], fontsize=6.6); bx.set_ylim(7.6, -.6); bx.set_xlim(-.6, 7.6); bx.set_xticks(range(8), [f"{TASKN[t]} ({int((A.task == t).sum())})" for t in ORDER], fontsize=6.4, rotation=32, ha="right", rotation_mode="anchor"); bx.tick_params(length=0); bx.grid(color="#EDF0F3", lw=.6); bx.set_axisbelow(True); [s.set_visible(False) for s in bx.spines.values()]
    fig.text(.0, .95, "(a) Studies by type of input", fontsize=8.2, fontweight="bold", color="#3F6FBF"); fig.text(.42, .95, "(b) Input by task", fontsize=8.2, fontweight="bold", color="#3F6FBF"); save(fig, "fig_inputs", soft=False)


def sets(A):
    """Which abilities come together, and how well each combination is assured."""
    c = [("Planning", "plan", DO[1]), ("Memory", "mem", DO[0]), ("Reflection", "refl", "#F3CF85"), ("External calls", "ext", "#9FD3BD"), ("Acts on its own", "acts", DO[2])]; key = A[[x for _, x, _ in c]].fillna(0).astype(int).apply(tuple, axis=1); v = key.value_counts(); top = v[v >= 4]
    fig, (a, b, d) = plt.subplots(3, 1, figsize=(5.6, 3.6), sharex=True, gridspec_kw=dict(height_ratios=[1.45, 1.2, 1.15], hspace=.1)); x = range(len(top)); cm = LinearSegmentedColormap.from_list("q", ["#EFE8F9", "#D0BFEA", "#A48BD0"]); md = [A[key == s].assurance.median() for s in top.index]
    for i, k in enumerate(top): a.add_patch(FancyBboxPatch((i - .36, 0), .72, k, boxstyle="round,pad=0,rounding_size=.12", mutation_aspect=8, fc=cm((md[i] - 1) / 3), ec="#A493C9", lw=.5)); a.text(i, k + .8, k, ha="center", fontsize=7, color=INK)
    a.set_ylim(0, 47); a.set_ylabel("Studies"); a.tick_params(axis="x", length=0)
    for j, (_, _, col) in enumerate(c): b.axhspan(j - .5, j + .5, color=col, alpha=.22, lw=0)
    for i, s in enumerate(top.index):
        o = [j for j in range(5) if s[j]]; b.scatter([i] * 5, range(5), s=26, color=[c[j][2] if j in o else "#E3E7EB" for j in range(5)], zorder=3, lw=0)
        if len(o) > 1: b.plot([i, i], [o[0], o[-1]], color="#7D8890", lw=1.1, zorder=2)
        g = A[key == s].assurance.to_numpy(); u, n = np.unique(g, return_counts=True)
        for y, m in zip(u, n): d.scatter(i, y, s=7 + 7 * m, color=cm((md[i] - 1) / 3), alpha=.9, lw=.4, ec="#A493C9", zorder=2)
        d.plot([i - .3, i + .3], [md[i]] * 2, color=INK, lw=1.4, zorder=4)
    b.set_yticks(range(5), [n for n, _, _ in c], fontsize=7); b.set_ylim(4.5, -.5); b.tick_params(length=0); b.spines[["left", "bottom"]].set_visible(False); d.axhline(A.assurance.median(), color="#8A949C", lw=.7, ls=(0, (3, 2))); d.set_ylim(-.5, 7); d.set_yticks([0, 2, 4, 6]); d.set_ylabel("Assurance\n(0 to 7)"); d.set_xticks([]); d.set_xlim(-.6, len(top) - .4); d.set_xlabel(f"The {len(top)} combinations with four or more studies ({top.sum()} of 147), of {len(v)} in total"); save(fig, "fig_sets", soft=False); return len(v), int(top.sum()), int(top.iloc[0])


def spec():
    S = pd.read_csv(OUT / "spec_curve.csv"); fig, ax = plt.subplots(1, 3, figsize=(5.7, 2.35), sharey=True, gridspec_kw=dict(wspace=.07)); out = {}
    for a, o, c in zip(ax, OUTC, ("#B49EDB", "#8CC9B0", "#EFAE9C")):
        s = S[S.outcome == o].sort_values("est").reset_index(drop=True); sg = s.hi < 0; out[o] = (int(sg.sum()), len(s)); a.vlines(s.index[sg], 100 * s.lo[sg], 100 * s.hi[sg], color=c, lw=.7, alpha=.75); a.vlines(s.index[~sg], 100 * s.lo[~sg], 100 * s.hi[~sg], color="#D5DBE0", lw=.7, alpha=.8); a.scatter(s.index[sg], 100 * s.est[sg], s=4, color={"#B49EDB": "#7F68B0", "#8CC9B0": "#5A9A82", "#EFAE9C": "#C27A66"}[c], zorder=3, lw=0); a.scatter(s.index[~sg], 100 * s.est[~sg], s=4, color="#9AA5AE", zorder=3, lw=0)
        a.axhline(0, color=INK, lw=.7, ls=(0, (3, 2))); a.set_title(o.replace("Expert evaluation", "Expert review"), loc="left", color={"#B49EDB": "#7F68B0", "#8CC9B0": "#5A9A82", "#EFAE9C": "#C27A66"}[c], fontweight="bold"); a.set_xlabel(f"{int(sg.sum())} of {len(s)} choices clear"); a.set_xticks([]); a.margins(x=.02)
    ax[0].set_ylabel("Multi-agent minus single-agent\n(percentage points)"); fig.legend(handles=[Line2D([], [], color=c, lw=2.2, label=l) for c, l in (("#B49EDB", "Interval below zero (in the color of the panel)"), ("#D5DBE0", "Interval includes zero"))], loc="lower center", ncol=2, bbox_to_anchor=(.5, -.1)); save(fig, "fig_spec_color", soft=False); return out


def wheel(A):
    """How many of the 147 studies have each countable part of the reference architecture."""
    s = lambda c: int(on(A, c).sum()); ids = set(A.sno); fh = int(A.text.map(lambda t: bool(re.search(r"\bFHIR\b|\bHL7\b", body(t)))).sum())
    P = [("Memory", s("mem"), 0), ("Path to a human", s("esc"), 0), ("Permissions", s("perm"), 0), ("Verifier", len(VERIFY & ids), 0), ("Hospital link", fh, 0), ("Audit log", len(AUDIT & ids), 0), ("Rule built in", int((A.reg_depth == 3).sum()), 0), ("Approval first", int((A.lvl == 1).sum()), 0), ("Consent check", len(CONSENT & ids), 0), ("Benchmark or simulation", int(A.setting.str.contains("Benchmark|Simulation").sum()), 1), ("Expert review", s("sme"), 1), ("Prospective data", s("prosp"), 1), ("Pilot", s("pilot"), 1), ("Shadow mode", 0, 1), ("Maintenance", s("up"), 2)]
    C = [("#A9C8EF", "#F0F5FC"), ("#F6D08E", "#FDF6E8"), ("#A8D9C4", "#EEF8F3")]; fig, ax = plt.subplots(figsize=(4.6, 4.0)); ax.set_aspect("equal"); ax.axis("off"); n = len(P); g = 7; st = (360 - 3 * g) / n; th = g / 2; r0 = .30; R = .62; last = 0
    for nm, v, k in P:
        if k != last: th += g; last = k
        a, b = th, th + st; wedge(ax, r0, R, a + .8, b - .8, C[k][1], ec="none"); h = R * v / 147
        if v: wedge(ax, r0, h, a + .8, b - .8, C[k][0], ec="none", z=3)
        m = (a + b) / 2; q = np.radians(90 - m); y = r0 + h + .055; ax.text(y * np.cos(q), y * np.sin(q), v, ha="center", va="center", fontsize=8, fontweight="bold", color=("#44709F", "#A8791F", "#4B8E74")[k], zorder=5); rtext(ax, m, r0 + R + .03, nm, fontsize=7.4, color=INK); th = b
    for f in (.5, 1): ax.add_patch(Circle((0, 0), r0 + R * f, fc="none", ec="#AEB8C0", lw=.5, ls=(0, (2, 2)), zorder=4))
    ax.text(0, .03, "of 147", ha="center", va="center", fontsize=9.5, fontweight="bold", color=INK); ax.text(0, -.07, "studies", ha="center", va="center", fontsize=7.4, color=INK); ax.set_xlim(-1.45, 1.45); ax.set_ylim(-1.35, 1.3)
    fig.legend(handles=[Patch(fc=c, label=l) for (c, _), l in zip(C, ("(A) Governance wrapper and agent", "(B) Assurance loop", "(C) Maintenance"))], loc="lower center", ncol=3, bbox_to_anchor=(.5, .0), columnspacing=1.2, handlelength=1); save(fig, "fig_wheel", soft=False); assert [v for _, v, _ in P] == [95, 57, 47, 42, 15, 15, 11, 6, 1, 87, 60, 19, 14, 0, 29], P


def agents():
    """Concept drawing for the background: a single call, the agent loop, and the four ways in which agents work together (no data)."""
    fig, ax = plt.subplots(figsize=(5.8, 3.5)); ax.axis("off"); ax.set_xlim(0, 120); ax.set_ylim(70, 0); ax.set_aspect("equal"); B = dict(m=("#EFE8F9", "#B49EDB"), t=("#FDEAE4", "#EFAE9C"), d=("#E3EDF9", "#94B9E4"), g=("#E4F4EC", "#8CC9B0"), y=("#FDF4DF", "#EBC777"))
    def bx(x, y, w, h, t, k, s=6.7, b=False): f, e = B[k]; ax.add_patch(FancyBboxPatch((x - w / 2 + .8, y - h / 2 + .8), w - 1.6, h - 1.6, boxstyle="round,pad=.8,rounding_size=1.2", fc=f, ec=e, lw=.9, zorder=3)); ax.text(x, y, t, ha="center", va="center", fontsize=s, color=INK, zorder=4, fontweight="bold" if b else "normal", linespacing=1.05)
    def ar(p, q, c="#5B6770", st="-|>", rad=0, ls="-"): ax.add_patch(FancyArrowPatch(p, q, arrowstyle=st, mutation_scale=6.5, lw=.9, color=c, connectionstyle=f"arc3,rad={rad}", shrinkA=0, shrinkB=0, zorder=2, ls=ls))
    def head(x, y, t): ax.text(x, y, t, fontsize=8, color="#3F6FBF", fontweight="bold", va="center")
    head(0, 1.5, "(a) Single call"); bx(8, 16, 14, 8, "Question", "d"); bx(8, 31, 14, 8, "LLM", "m", b=True); bx(8, 46, 14, 8, "Answer", "g"); ar((8, 20.3), (8, 26.7)); ar((8, 35.3), (8, 41.7))
    head(24, 1.5, "(b) Agent loop"); cx, cy = 44, 31; bx(cx, cy, 16, 9, "LLM decides\nthe next step", "m", b=True); bx(cx, 12, 16, 8, "Goal and plan", "d"); bx(61.5, 31, 13, 9, "Call a tool\nor act", "t"); bx(cx, 50, 16, 8, "See the result", "y"); bx(27.5, 31, 13, 9, "Update\nmemory", "g"); ar((cx, 16.3), (cx, 26.2)); ar((52.3, 31), (54.7, 31)); ar((61.5, 35.8), (52.4, 50), rad=-.35); ar((35.6, 50), (27.5, 35.8), rad=-.35); ar((34.3, 31), (35.7, 31)); ax.text(cx, 58.5, "The loop runs until the goal is met,\nor until a person takes over", ha="center", va="center", fontsize=6.6, color="#4A5660", style="italic")
    head(76, 1.5, "(c) Four ways to work together"); A_ = lambda x, y, t="Agent": bx(x, y, 9.4, 5.6, t, "m", 6)
    ax.text(87, 6.6, "Manager, 43", ha="center", fontsize=7, fontweight="bold", color=INK); bx(87, 12, 11, 5.6, "Manager", "y", 6); [(A_(x, 24.5, f"Agent {i}"), ar((87, 15), (x, 21.5))) for i, x in enumerate((77, 87, 97), 1)]
    ax.text(111, 6.6, "Pipeline, 23", ha="center", fontsize=7, fontweight="bold", color=INK); [A_(111, y, f"Agent {i}") for i, y in enumerate((12, 20, 28), 1)]; ar((111, 15), (111, 17)); ar((111, 23), (111, 25))
    ax.text(87, 38.6, "Debate, 16", ha="center", fontsize=7, fontweight="bold", color=INK); [A_(x, y, f"Agent {i}") for i, (x, y) in enumerate(((79, 44), (95, 44), (87, 56)), 1)]; ar((84, 44), (90, 44), st="<|-|>"); ar((80.5, 47), (84.5, 53), st="<|-|>"); ar((93.5, 47), (89.5, 53), st="<|-|>"); bx(87, 66, 13, 5, "Agree or vote", "g", 6); ar((87, 59), (87, 63.3))
    ax.text(111, 38.6, "Roles, 25", ha="center", fontsize=7, fontweight="bold", color=INK); [bx(111, y, 12, 7, f"Agent {i}\n{t}", c, 6) for i, (y, t, c) in enumerate(((44.5, "Doctor", "d"), (55, "Pharmacist", "t"), (65.5, "Patient", "g")), 1)]; ar((111, 48.2), (111, 51.3), st="<|-|>"); ar((111, 58.7), (111, 61.8), st="<|-|>")
    ax.plot([19.5, 19.5], [4, 67], color="#D5DADF", lw=.7); ax.plot([71, 71], [4, 67], color="#D5DADF", lw=.7); save(fig, "fig_agents", soft=False)


def main():
    A = data(); assert dict(A.subtype.value_counts()) == {"Manager with workers": 43, "Single agent": 39, "Fixed pipeline": 23, "Role-based, other": 25, "Debate or consensus": 16}
    ring(A); radar(A); flow(A); inputs(A); wheel(A); agents(); print("gains", gains(A)); print("sets", sets(A)); print("spec", spec())


if __name__ == "__main__": main()
