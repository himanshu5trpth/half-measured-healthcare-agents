"""Every coded field against every other one, plus maintenance, claimed gains, scale, places and themes. Material for the supplement.
All of this was added after the first results were seen, so it describes the 147 studies and proves nothing. Writes results/dimension_*.csv,
Supplement_Tables.xlsx and the fig_s*.pdf figures. figures.py supplies the look."""
from itertools import combinations
from figures import *
from extra_coding import MAINT, GAIN, EXPERTS, SCALE
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
import author_gaps_coding as AG

R = []; PART = {"W": "Watch performance or drift", "K": "Update knowledge or guidelines", "S": "Update model or software", "V": "Version and change control", "I": "Handle incidents", "R": "Retire the system"}
UNIT = {"P": "Patients, cases or records", "Q": "Questions or tasks", "I": "Images or signals", "R": "Simulated runs", "U": "People who used it"}


def add(id, name, d, method, note=""): R.append(dict(id=id, name=name, **{k: d.get(k) for k in ("k1", "n1", "k0", "n0", "est", "lo", "hi", "p")}, method=method, note=note))


def share(id, name, k, n, note=""): l, u = wilson(k, n); add(id, name, dict(k1=int(k), n1=int(n), est=k / n, lo=l, hi=u), "Share, Wilson interval", note)


def extend(A):
    A = A.copy(); mt = A.sno.map(lambda s: MAINT.get(s, (0, "", ""))); A["maint"], A["mparts"], A["mwhat"] = mt.str[0], mt.str[1], mt.str[2]; A["mtalk"] = (A.maint > 0).astype(float); A["mbuilt"] = (A.maint == 2).astype(float)
    g = {s: k for k, v in GAIN.items() for s in v}; A["gain"] = [None if n != 1 else {"W": "Better", "M": "Mixed or equal", "L": "Worse", "U": "Not stated"}[g.get(s, "U")] for s, n in zip(A.sno, A.nonag)]
    A["experts"] = A.sno.map(EXPERTS); A["unit"] = A.sno.map(lambda s: SCALE.get(s, (None, 0))[0]); A["size_n"] = A.sno.map(lambda s: SCALE.get(s, (None, np.nan))[1]).astype(float)
    A["uncertain"] = A[["sig_Confidence interval reported", "sig_Repeated runs or spread", "sig_Significance test"]].any(axis=1)
    for k, p in TECH.items(): A["t_" + k] = A.tech.str.contains(p, case=False, regex=True).astype(float)
    for k, p in MODAL.items(): A["m_" + k] = A.modality.str.contains(p, case=False, regex=True).astype(float)
    th = AG.code(); A["themes"] = A.sno.map(th); A["abroad"] = (A.countries.map(len) > 1).astype(float); return A


yn = lambda s: s.map({1.: "Yes", 0.: "No"})
def table(A):
    """One column per dimension, readable values, None where the field does not apply or was left blank."""
    ag = pd.cut(A.n_agents, [0, 1, 3, 6, 999], labels=["1", "2-3", "4-6", "7 or more"]).astype(object)
    X = {"Year": A.year.astype(str), "Venue type": A.venue_type, "Source database": A.source.where(A.source.isin(["IEEE Xplore", "ACM Digital Library", "Springer", "Nature"]), "Other"), "Country income": A.income, "Several countries": yn(A.abroad), "Funding stated": yn(A.funded.astype(float)), "Clinical team": yn(A.clin.astype(float)),
         "Healthcare task": A.task, "Clinical domain": A.dom4, "Images or video": yn(A["m_Imaging and video"]), "Signals or audio": yn(A[["m_Signals and sensors", "m_Audio and speech"]].max(axis=1)), "Structured records": yn(A["m_Structured records"]),
         "Architecture": A.arch, "Way of cooperating": A.subtype, "Number of agents": ag, "Planning": yn(A.plan), "Memory": yn(A.mem), "Reflection": yn(A.refl), "API use": yn(A.api), "External calls": yn(A.ext),
         "Retrieval": yn(A.t_Retrieval), "Knowledge graph": yn(A["t_Knowledge graph"]), "Fine-tuning or RL": yn(A["t_Fine-tuning or RL"]), "Debate or consensus": yn(A["t_Debate or consensus"]), "Model access": A.access,
         "Action level": A.lvl.map({0: "Advisory", 1: "Approval", 2: "Bounded", 3: "Autonomous"}), "System permission": yn(A.perm), "Path to a human": yn(A.esc),
         "Real patient data": yn(A.real), "Prospective data": yn(A.prosp), "Public data": yn(A.public), "Expert evaluation": yn(A.sme), "Non-agentic baseline": yn(A.nonag), "Agentic baseline": yn(A.agentic), "Claimed result": A.gain.where(A.gain != "Worse", "Mixed or equal"), "Uncertainty reported": yn(A.uncertain.astype(float)),
         "Readiness stage": A.ready.replace({"Concept / Framework": "Concept", "Benchmark Evaluation": "Benchmark", "Retrospective Clinical Evaluation": "Retrospective", "Pilot Study": "Pilot"}), "Law or standard": yn(A.reg), "Code": yn(A.code), "Prompts": yn(A.prompts), "Talks about maintenance": yn(A.mtalk)}
    return pd.DataFrame(X).astype(object).where(lambda d: d.notna(), None)


TIED = {frozenset(p) for p in [("Architecture", "Way of cooperating"), ("Architecture", "Number of agents"), ("Way of cooperating", "Number of agents"), ("Readiness stage", "Real patient data"), ("Readiness stage", "Prospective data"), ("Non-agentic baseline", "Claimed result"), ("Way of cooperating", "Debate or consensus"), ("API use", "External calls"), ("Action level", "System permission"), ("Venue type", "Source database")]}


def all_pairs(X, B=9999):
    """Bias-corrected Cramer's V for every pair. p from permuting whole rows, which gives one shared null for all pairs. Then Benjamini-Hochberg."""
    cols = list(X); on = [(c, l) for c in cols for l in sorted(X[c].dropna().unique())]; Z = np.array([(X[c] == l).to_numpy(float) for c, l in on]).T
    ix = {c: np.array([i for i, (q, _) in enumerate(on) if q == c]) for c in cols}; pairs = list(combinations(cols, 2))
    blk = np.zeros((len(cols), Z.shape[1]))
    for i, c in enumerate(cols): blk[i, ix[c]] = 1
    def chi(M):
        """chi-square of every block at once; margins come from the block itself, so blanks drop out pair by pair"""
        r = M @ blk.T; c = blk @ M; n = c @ blk.T; who = blk.argmax(0)          # r[i,b] row sums of level i inside block b, c[a,j] column sums
        E = r[:, who] * c[who, :] / np.maximum(n[np.ix_(who, who)], 1); return blk @ np.where(E > 0, (M - E) ** 2 / np.maximum(E, 1e-12), 0) @ blk.T, n, r, c
    obs, n, r, c = chi(Z.T @ Z); rng = np.random.default_rng(SEED); ge = np.ones_like(obs)
    for _ in range(B): ge += chi(Z[rng.permutation(len(Z))].T @ Z)[0] >= obs - 1e-9
    out = []
    for a, b in pairs:
        i, j = cols.index(a), cols.index(b); N = n[i, j]; ka = int((r[ix[a], j] > 0).sum()); kb = int((c[i, ix[b]] > 0).sum())
        phi2 = max(0, obs[i, j] / N - (ka - 1) * (kb - 1) / (N - 1)); k1, k2 = ka - (ka - 1) ** 2 / (N - 1), kb - (kb - 1) ** 2 / (N - 1)
        out.append(dict(a=a, b=b, n=int(N), v=np.sqrt(phi2 / max(min(k1, k2) - 1, 1e-9)) if min(ka, kb) > 1 else 0., p=ge[i, j] / (B + 1), tied=frozenset((a, b)) in TIED))
    return pd.DataFrame(out)


def crosstabs(X):
    L = []
    for a, b in combinations(X, 2):
        d = X[[a, b]].dropna(); t = pd.crosstab(d[a], d[b])
        for i in t.index:
            for j in t.columns: L.append((a, i, b, j, int(t.at[i, j]), int(t.loc[i].sum()), t.at[i, j] / t.loc[i].sum()))
    return pd.DataFrame(L, columns=["dimension A", "value A", "dimension B", "value B", "studies", "studies with value A", "share of value A"])


# ---------------------------------------------------------------- numbers
def numbers(A, P):
    N = len(A); share("M01", "Talk about looking after the system in use", A.mtalk.sum(), N); share("M01", "Build, measure or specify a part of it", A.mbuilt.sum(), N)
    for k, v in PART.items(): share("M02", v, A.mparts.str.contains(k).sum(), N)
    share("M02", "Any update", A.mparts.str.contains("K|S").sum(), N)
    for nm, d in (("Systems that act on their own", A[A.acts == 1]), ("Advisory or approval only", A[A.acts == 0]), ("Prospective data or a pilot", A[(A.prosp == 1) | (A.pilot == 1)])): share("M03", nm, d.mtalk.sum(), len(d), "Talk about maintenance")
    for nm, g in (("Acts v does not act", "acts"), ("Multi-agent v single-agent", "multi"), ("Real patient data v none", "real"), ("Prospective data v none", "prosp"), ("Names a law or standard v not", "reg")): add("M04", nm, two(A, "mtalk", g), "Risk difference, Fisher", "Talk about maintenance")
    G = A[A.gain.notna()]; W = G.assign(w=(G.gain == "Better").astype(float))
    for k in ("Better", "Mixed or equal", "Worse", "Not stated"): share("K01", k, (G.gain == k).sum(), len(G), "Studies with a non-agentic comparison")
    st = W[W.gain != "Not stated"]; share("K02", "Better, where a result is stated", st.w.sum(), len(st))
    for nm, g in (("Uncertainty reported v not", "uncertain"), ("Real patient data v none", "real"), ("Expert evaluation v none", "sme"), ("Multi-agent v single-agent", "multi"), ("Prospective data v none", "prosp")): add("K03", nm, two(st.assign(**{g: st[g].astype(float)}), "w", g), "Risk difference, Fisher", "Reports the agent as better, where a result is stated")
    b = st[st.gain == "Better"]; share("K04", "Better, but no interval, spread or test found", (~b.uncertain).sum(), len(b)); share("K04", "Better, but no real patient data", (b.real != 1).sum(), len(b)); share("K04", "Better, with real data, expert evaluation and uncertainty", ((b.real == 1) & (b.sme == 1) & b.uncertain).sum(), len(b))
    for u, g in A[A.unit.notna()].groupby("unit"): add("N01", UNIT[u], dict(k1=len(g), n1=N, est=g.size_n.median(), lo=g.size_n.quantile(.25), hi=g.size_n.quantile(.75)), "Median and quartiles of the main evaluation size")
    share("N01", "Size not stated or not clear", A.unit.isna().sum(), N); e = A.experts[A.sme == 1]; add("N02", "Experts per study", dict(k1=e.notna().sum(), n1=len(e), est=e.median(), lo=e.quantile(.25), hi=e.quantile(.75)), "Median and quartiles", "k1 of n1: studies that give a clear number"); share("N02", "Three experts or fewer", (e <= 3).sum(), e.notna().sum()); share("N02", "Expert evaluation without a clear number", e.isna().sum(), len(e))
    for nm, g in (("Several countries", "abroad"),): share("L01", nm, A[g].sum(), N)
    cn = pd.Series([c for s in A.countries for c in s]).value_counts(); [share("L02", c, k, N) for c, k in cn.head(15).items()]
    q = P[~P.tied]; add("X01", "Pairs of fields tested", dict(k1=int((q.q < .05).sum()), n1=len(q)), "Cramer's V, 9,999 permutations, Benjamini-Hochberg 5%", f"Median strength {q.v.median():.2f}. {len(P) - len(q)} pairs that are linked by definition are left out"); T = pd.Series([t for x in A.themes for t in x]).value_counts(); [share("T01", t, k, N) for t, k in T.items()]
    D = pd.DataFrame(R); D.to_csv(OUT / "dimension_results.csv", index=False); return D, cn


# ---------------------------------------------------------------- figures
def s_map(X, P):
    n = list(X); V = np.full((len(n), len(n)), np.nan)
    for r in P.itertuples(): V[n.index(r.b), n.index(r.a)] = r.v
    fig, a = plt.subplots(figsize=(6.6, 6.4)); im = a.imshow(V[1:, :-1], cmap=BLUES, vmin=0, vmax=.6, aspect="equal")
    for r in P.itertuples():
        x, y = n.index(r.a), n.index(r.b) - 1
        if r.tied: a.text(x, y, "×", ha="center", va="center", fontsize=6, color="white" if r.v > .3 else "#8A97A5")
        elif r.q < .05: a.plot(x, y, "o", ms=2, color=DARK)
    a.set_xticks(range(len(n) - 1), n[:-1], rotation=90, fontsize=6.2); a.set_yticks(range(len(n) - 1), n[1:], fontsize=6.2); a.tick_params(length=0); a.spines[:].set_visible(False); a.set_xticks(np.arange(-.5, len(n) - 1), minor=True); a.set_yticks(np.arange(-.5, len(n) - 1), minor=True); a.grid(which="minor", color="#EEF1F4", lw=.4); a.tick_params(which="minor", length=0)
    for i in range(len(n) - 1): a.fill([i + .5, len(n), len(n), i + .5], [i - .5, i - .5, i + .5, i + .5], color="white", lw=0, zorder=2.5)
    a.set_xlim(-.5, len(n) - 1.5); cx = a.inset_axes([.60, .90, .34, .018]); cb = fig.colorbar(im, cax=cx, orientation="horizontal"); cb.outline.set_linewidth(.4); cb.set_label("Strength of the link (Cramér's V, 0 none, 1 full)", fontsize=6.8); cx.tick_params(labelsize=6.4)
    a.text(.60, .80, "Dot: clear after correction for all pairs\n×: linked by definition, not tested", transform=a.transAxes, fontsize=6.8, va="top"); save(fig, "fig_s1_all_dimensions")


def s_corpus(A):
    B = [("Multi-agent", "ismulti", 0), ("Planning", "plan", 0), ("Memory", "mem", 0), ("Reflection", "refl", 0), ("API use", "api", 0), ("External calls", "ext", 0), ("Acts on its own", "acts", 0), ("System permission", "perm", 0),
         ("Real patient data", "real", 1), ("Expert evaluation", "sme", 1), ("Prospective data", "prosp", 1), ("Non-agentic baseline", "nonag", 1), ("Agentic baseline", "agentic", 1), ("Uncertainty reported", "uncertain", 1), ("Code", "code", 1), ("Prompts", "prompts", 1),
         ("Path to a human", "esc", 2), ("Law or standard", "reg", 2), ("Talks about maintenance", "mtalk", 2)]
    D = A.sort_values(["task", "capability", "assurance"], key=lambda s: s.map({t: -k for t, k in A.task.value_counts().items()}) if s.name == "task" else -s, kind="stable"); C = ["#7AAEDB", "#8CC7B5", "#E9B872"]; from matplotlib.colors import to_rgb
    M = np.ones((len(B), len(D), 3)) * np.array(to_rgb("#F3F5F7")); 
    for i, (_, c, g) in enumerate(B): M[i, D[c].astype(float).to_numpy() == 1] = to_rgb(C[g])
    fig, (a, b) = plt.subplots(1, 2, figsize=(7.1, 3.1), gridspec_kw=dict(width_ratios=[6, 1], wspace=.03)); a.imshow(M, aspect="auto", interpolation="nearest"); a.set_yticks(range(len(B)), [x[0] for x in B], fontsize=6.5); a.tick_params(length=0); a.spines[:].set_visible(False); a.set_xticks([])
    for i in range(1, len(B)): a.axhline(i - .5, color="white", lw=1.1)
    p = 0
    for t, g in D.groupby("task", sort=False):
        a.text(p + len(g) / 2 - .5, -1, f"{t.replace(' ', chr(10), 1)}\n({len(g)})", ha="center", va="bottom", fontsize=5.5); p += len(g); a.axvline(p - .5, color="white", lw=2.4) if p < len(D) else None
    k = [int((D[c].astype(float) == 1).sum()) for _, c, _ in B]; b.barh(range(len(B)), k, color=[C[g] for *_, g in B], height=.75); [b.text(v + 2, i, v, va="center", fontsize=6.2) for i, v in enumerate(k)]; b.set_ylim(len(B) - .5, -.5); b.set_yticks([]); b.set_xlim(0, 150); b.set_xticks([]); b.spines[["bottom", "left"]].set_visible(False); b.set_title("Studies", fontsize=6.8)
    a.set_xlabel(f"Each column is one of the {len(D)} studies, ordered by task and then by number of abilities", fontsize=7); a.legend(handles=[Patch(fc=c, label=l) for c, l in zip(C, ("What it can do", "How it was tested and shared", "How it is controlled"))], loc="upper center", bbox_to_anchor=(.5, -.09), ncol=3, handlelength=1); save(fig, "fig_s2_every_study", soft=False)


def s_evidence(A):
    fig, (a, b) = plt.subplots(1, 2, figsize=(7.1, 3.1), gridspec_kw=dict(width_ratios=[1.05, 1.25], wspace=.8)); T = list(A.task.value_counts().index); L = ["Synthetic,\nexam or\nsimulated", "Real\nrecords", "Prospective", "Pilot"]
    for i, t in enumerate(T):
        for l in range(4):
            g = A[(A.task == t) & (A.ladder == l)]; 
            for ar, dx, c in (("s", -.17, SINGLE), ("m", .17, MULTI)):
                k = int((g.arch == "Single").sum()) if ar == "s" else int(g.arch.isin(["Multi", "Both"]).sum())
                if k: a.scatter(l + dx, i, s=16 + 13 * k, color=c, ec=EDGE, lw=.4, zorder=3); a.text(l + dx, i, k, ha="center", va="center", fontsize=5.8, zorder=4)
                else: a.plot(l + dx, i, ".", ms=1.4, color="#B8C0C8")
    a.set_xticks(range(4), L, fontsize=6.4); a.set_yticks(range(len(T)), T, fontsize=6.6); a.set_ylim(len(T) - .4, -.6); a.set_xlim(-.55, 3.55); a.tick_params(length=0); a.set_title("(a) Best evidence reached, by task", loc="left"); a.legend(handles=[Patch(fc=SINGLE, ec=EDGE, lw=.4, label="Single-agent"), Patch(fc=MULTI, ec=EDGE, lw=.4, label="Multi-agent or both")], loc="upper center", bbox_to_anchor=(.4, -.2), ncol=2, handlelength=1)
    D = A.domain.value_counts().index; M = pd.crosstab(A.domain, A.task).reindex(index=D, columns=T).fillna(0).to_numpy(); b.imshow(M, cmap=BLUES, aspect="auto", vmin=0, vmax=12)
    [b.text(j, i, int(M[i, j]) if M[i, j] else "–", ha="center", va="center", fontsize=6.3, color="white" if M[i, j] > 9 else (DARK if M[i, j] else "#A9B3BD")) for i in range(len(D)) for j in range(len(T))]
    b.set_xticks(range(len(T)), T, rotation=40, ha="right", fontsize=6.4); b.set_yticks(range(len(D)), [d.replace(" & ", " and ").replace("Behavioural", "Behavioral") for d in D], fontsize=6.4); b.tick_params(length=0); b.spines[:].set_visible(False); b.set_title("(b) Studies by domain and task", loc="left"); save(fig, "fig_s3_evidence_map")


def s_sets(A):
    c = [("Planning", "plan"), ("Memory", "mem"), ("Reflection", "refl"), ("External calls", "ext"), ("Acts on its own", "acts")]; key = A[[x for _, x in c]].fillna(0).astype(int).apply(tuple, axis=1); v = key.value_counts(); top = v.head(14); fig, (a, b, d) = plt.subplots(3, 1, figsize=(5.5, 3.9), sharex=True, gridspec_kw=dict(height_ratios=[1.5, 1.25, 1.1], hspace=.12)); x = range(len(top))
    a.bar(x, top, color="#7AAEDB", ec=EDGE, lw=.4, width=.7); [a.text(i, k + .6, k, ha="center", fontsize=6.6) for i, k in enumerate(top)]; a.set_ylabel("Studies"); a.set_ylim(0, top.max() * 1.15); a.tick_params(axis="x", length=0)
    for i, s in enumerate(top.index):
        on = [j for j in range(5) if s[j]]; b.scatter([i] * 5, range(5), s=17, color=["#33475B" if j in on else "#E1E6EB" for j in range(5)], zorder=3)
        if len(on) > 1: b.plot([i, i], [on[0], on[-1]], color="#33475B", lw=1)
        g = A[key == s].assurance; d.plot([i, i], [g.quantile(.25), g.quantile(.75)], color="#8CC7B5", lw=3, solid_capstyle="butt"); d.plot(i, g.median(), "o", ms=3.6, color=DARK)
    b.set_yticks(range(5), [n for n, _ in c], fontsize=6.6); b.set_ylim(4.6, -.6); b.tick_params(length=0); b.spines[["left", "bottom"]].set_visible(False); d.axhline(A.assurance.median(), color="#999999", lw=.6, ls=(0, (3, 2))); d.set_ylim(0, 7); d.set_yticks([0, 2, 4, 6]); d.set_ylabel("Assurance\n(0 to 7)"); d.set_xticks([]); d.set_xlabel(f"The {len(top)} most common of {len(v)} combinations ({top.sum()} of {len(A)} studies)\nBar: middle half of the studies. Dashed line: overall median"); save(fig, "fig_s4_ability_sets"); return len(v), int(top.sum())


def s_maint(A):
    N = len(A); fig, (a, b) = plt.subplots(1, 2, figsize=(5.5, 2.3), gridspec_kw=dict(width_ratios=[1.2, 1], wspace=1.0)); C = ["#E4E8EC", "#F2D8A7", "#8CC7B5"]; G = [("All studies", A), ("Acts on its own", A[A.acts == 1]), ("Advisory or\nneeds approval", A[A.acts == 0]), ("Prospective\ndata or pilot", A[(A.prosp == 1) | (A.pilot == 1)])]
    for i, (n, g) in enumerate(G):
        l = 0
        for k, c in enumerate(C):
            v = int((g.maint == k).sum()); w = 100 * v / len(g); a.barh(i, w, left=l, color=c, ec=EDGE, lw=.4, height=.62); l += w
            if v: a.text(l - w / 2, i, v, ha="center", va="center", fontsize=6.6)
    a.set_yticks(range(4), [f"{n} ({len(g)})" for n, g in G], fontsize=6.8); a.set_ylim(3.6, -.6); a.set_xlim(0, 100); a.set_xlabel("Share of studies (%)"); a.set_title("(a) Who talks about it", loc="left")
    r = [(re.sub(" (or|and) ", r"\n\1 ", v, count=1), int(A.mparts.str.contains(k).sum()), int((A.mparts.str.contains(k) & (A.maint == 2)).sum())) for k, v in PART.items()]
    for i, (n, k, q) in enumerate(r): b.barh(i, q, color=C[2], ec=EDGE, lw=.4, height=.62); b.barh(i, k - q, left=q, color=C[1], ec=EDGE, lw=.4, height=.62); b.text(k + .3, i, k, va="center", fontsize=6.8)
    b.set_yticks(range(len(r)), [x[0] for x in r], fontsize=6.5); b.set_ylim(len(r) - .4, -.6); b.set_xlim(0, max(x[1] for x in r) + 2.5); b.set_xlabel(f"Studies (of {N})"); b.set_title("(b) Which part", loc="left")
    fig.legend(handles=[Patch(fc=c, ec=EDGE, lw=.4, label=l) for c, l in zip(C, ("No passage found", "Only names the need", "Builds, measures or specifies a part"))], loc="upper center", bbox_to_anchor=(.42, -.06), ncol=3, handlelength=1, columnspacing=1); save(fig, "fig_maintenance")


def s_gain(A):
    G = A[A.gain.notna()]; o = ["Better", "Mixed or equal", "Worse", "Not stated"]; c = ["#8CC7B5", "#F2D8A7", RED, "#E4E8EC"]; rows_ = [("All with a comparison", G), ("Single-agent", G[G.arch == "Single"]), ("Multi-agent", G[G.arch == "Multi"]), ("No real patient data", G[G.real != 1]), ("Real patient data", G[G.real == 1]), ("No interval, spread or test", G[~G.uncertain]), ("Uncertainty reported", G[G.uncertain]), ("No expert evaluation", G[G.sme == 0]), ("Expert evaluation", G[G.sme == 1])]
    fig, a = plt.subplots(figsize=(5.5, 2.7)); ys = [0, 1.4, 2.3, 3.6, 4.5, 5.8, 6.7, 8, 8.9]
    for y, (n, g) in zip(ys, rows_):
        l = 0
        for k, q in zip(o, c):
            v = int((g.gain == k).sum()); w = 100 * v / len(g); a.barh(y, w, left=l, color=q, ec=EDGE, lw=.4, height=.72)
            if v: a.text(l + w / 2, y, v, ha="center", va="center", fontsize=6.4)
            l += w
    a.set_yticks(ys, [f"{n} (n = {len(g)})" for n, g in rows_], fontsize=6.8); a.invert_yaxis(); a.set_xlim(0, 100); a.set_xlabel("Share of studies that compare with a non-agentic system (%)"); a.legend(handles=[Patch(fc=q, ec=EDGE, lw=.4, label=k) for k, q in zip(["Agent better", "Mixed or equal", "Agent worse or fails", "Result not stated"], c)], loc="upper center", bbox_to_anchor=(.35, -.18), ncol=4, handlelength=1, columnspacing=1); save(fig, "fig_s5_claimed_gain")


def s_themes(A):
    T = list(pd.Series([t for x in A.themes for t in x]).value_counts().index); K = list(A.task.value_counts().index); M = np.array([[100 * np.mean([t in x for x in A[A.task == k].themes]) for k in K] for t in T]); k_ = [sum(t in x for x in A.themes) for t in T]
    fig, (a, b) = plt.subplots(1, 2, figsize=(7.1, 3.3), gridspec_kw=dict(width_ratios=[4, 1.1], wspace=.03)); a.imshow(M, cmap=BLUES, aspect="auto", vmin=0, vmax=90); [a.text(j, i, f"{M[i, j]:.0f}", ha="center", va="center", fontsize=6.3, color="white" if M[i, j] > 66 else DARK) for i in range(len(T)) for j in range(len(K))]
    a.set_xticks(range(len(K)), [f"{k.replace(' ', chr(10), 1)}\n({(A.task == k).sum()})" for k in K], fontsize=6.2); a.set_yticks(range(len(T)), T, fontsize=6.5); a.tick_params(length=0); a.spines[:].set_visible(False); a.set_title("Share of the studies on each task that raise the theme (%)", loc="left"); b.barh(range(len(T)), k_, color="#7AAEDB", height=.7, ec=EDGE, lw=.4); [b.text(v + 2, i, v, va="center", fontsize=6.4) for i, v in enumerate(k_)]; b.set_ylim(len(T) - .5, -.5); b.set_yticks([]); b.set_xticks([]); b.set_xlim(0, max(k_) * 1.25); b.spines[["left", "bottom"]].set_visible(False); b.set_title("Studies", fontsize=7); save(fig, "fig_s6_author_themes")


def s_scale(A):
    fig, (a, b) = plt.subplots(1, 2, figsize=(7.1, 2.5), gridspec_kw=dict(width_ratios=[1.7, 1], wspace=.28)); rng = np.random.default_rng(SEED)
    for i, (u, n) in enumerate(UNIT.items()):
        g = A[A.unit == u]
        for ar, c in (("Single", SINGLE), ("Multi", MULTI), ("Both", BOTH), (None, GREY)):
            q = g[g.arch.isna()] if ar is None else g[g.arch == ar]; a.scatter(q.size_n, i + rng.uniform(-.24, .24, len(q)), s=11, color=c, ec=EDGE, lw=.35, zorder=3)
        a.plot([g.size_n.median()] * 2, [i - .34, i + .34], color=DARK, lw=1.4, zorder=4); a.text(2.2e6, i, f"{g.size_n.median():,.0f}", va="center", ha="right", fontsize=6.8)
    a.set_xscale("log"); a.set_xlim(.7, 2.6e6); a.set_xticks([1, 10, 100, 1e3, 1e4, 1e5], ["1", "10", "100", "1k", "10k", "100k"]); a.minorticks_off(); a.set_yticks(range(5), [f"{n} ({(A.unit == u).sum()})" for u, n in UNIT.items()], fontsize=6.7); a.set_ylim(4.6, -.75); a.text(2.2e6, -.62, "Median", ha="right", fontsize=6.6); a.set_xlabel("Size of the main evaluation (log scale)"); a.set_title("(a) How large the evaluations are", loc="left")
    a.legend(handles=[Line2D([], [], marker="o", ls="", color=c, mec=EDGE, mew=.35, ms=4, label=l) for c, l in ((SINGLE, "Single-agent"), (MULTI, "Multi-agent"), (BOTH, "Both"))], loc="upper center", bbox_to_anchor=(.4, -.22), ncol=3, handletextpad=.2)
    e = A.experts[A.sme == 1]; h = [((e >= lo) & (e <= hi)).sum() for lo, hi in ((1, 1), (2, 3), (4, 5), (6, 10), (11, 999))] + [e.isna().sum()]; b.bar(range(6), h, color=["#8CC7B5"] * 5 + ["#E4E8EC"], ec=EDGE, lw=.4, width=.72); [b.text(i, v + .4, v, ha="center", fontsize=6.8) for i, v in enumerate(h)]; b.set_xticks(range(6), ["1", "2–3", "4–5", "6–10", "11+", "Not\nclear"]); b.set_ylabel("Studies"); b.set_xlabel("Experts who judged the system"); b.set_title(f"(b) How many experts (n = {len(e)})", loc="left"); save(fig, "fig_s7_scale")


def s_places(A, cn):
    fig, (a, b) = plt.subplots(1, 2, figsize=(7.1, 2.7), gridspec_kw=dict(width_ratios=[1.25, 1], wspace=.5)); top = cn.head(12); al = [int(A[A.abroad == 0].countries.map(lambda s: c in s).sum()) for c in top.index]
    a.barh(range(len(top)), al, color="#9FC3EA", ec=EDGE, lw=.4, height=.7); a.barh(range(len(top)), top.to_numpy() - al, left=al, color="#D6E6F4", ec=EDGE, lw=.4, height=.7); [a.text(v + 1, i, v, va="center", fontsize=6.6) for i, v in enumerate(top)]; a.set_yticks(range(len(top)), top.index, fontsize=6.8); a.invert_yaxis(); a.set_xlabel("Studies with an author there"); a.set_title(f"(a) Leading {len(top)} of {len(cn)} countries", loc="left"); a.legend(handles=[Patch(fc="#9FC3EA", ec=EDGE, lw=.4, label="One country"), Patch(fc="#D6E6F4", ec=EDGE, lw=.4, label="Shared with another")], loc="lower right", handlelength=1)
    Y = [2024, 2025, 2026]; sty = [("Retrieval", "#4F8FC7", "o"), ("Tool or function calling", "#E0954A", "s"), ("Knowledge graph", "#8E7CC3", "^"), ("Fine-tuning or RL", "#5BA08C", "D"), ("Agent framework", "#C0605F", "v"), ("MCP", "#7F8C99", "P")]
    for k, c, m in sty: b.plot(range(3), [100 * A[A.year == y]["t_" + k].mean() for y in Y], color=c, marker=m, ms=3.6, lw=1, label=k)
    b.set_xticks(range(3), [f"{y}\n(n = {(A.year == y).sum()})" for y in Y]); b.set_ylim(0, None); b.set_xlim(-.15, 2.15); b.set_ylabel("Share of studies (%)"); b.set_title("(b) Technology by year", loc="left"); b.legend(loc="upper left", bbox_to_anchor=(1, 1), handlelength=1.6); save(fig, "fig_s8_places_technology")


# ---------------------------------------------------------------- workbook
def codebook():
    import openpyxl as ox; W = ox.load_workbook(SHEETS["after"], read_only=True, data_only=True).worksheets[0]; r = list(W.iter_rows(values_only=True)); h1, h2 = r[0], r[1]; inc = [x for x in r[2:] if len(x) > 52 and x[52] == "Included"]; out, sec = [], ""
    for i in range(1, 54):
        sec = h1[i] or sec; v = [re.sub(r"\s+", " ", html_un(str(x[i]))).strip() for x in inc if x[i] not in (None, "")]; na = sum(x.upper() in ("N/A", "N/R", "NOT REPORTED") for x in v); vc = pd.Series(v).value_counts(); short = len(vc) <= 12
        out.append(dict(section=sec, field=h2[i] or h1[i], filled=len(v), not_applicable_or_reported=na, different_values=len(vc), values="; ".join(f"{k} ({n})" for k, n in vc.items()) if short and len(vc) else "Free text"))
    return pd.DataFrame(out)


def html_un(s): import html; return html.unescape(s)


def workbook(A, X, P, C, D, cn):
    N = len(A); combo = A.groupby([A[c].map({1.: "Yes", 0.: "No"}).fillna("Blank").rename(n) for n, c in (("Planning", "plan"), ("Memory", "mem"), ("Reflection", "refl"), ("External calls", "ext"), ("Acts on its own", "acts"))]).agg(studies=("sno", "size"), median_assurance=("assurance", "median"), multi_agent=("ismulti", "sum"), numbers=("sno", lambda s: ", ".join(map(str, s)))).reset_index().sort_values("studies", ascending=False)
    ev = pd.crosstab([A.task, A.arch.fillna("Not stated")], A.ladder.map({0: "Synthetic, exam or simulated", 1: "Real records", 2: "Prospective", 3: "Pilot"})).reset_index(); mt = A[A.maint > 0][["sno", "title", "year", "maint", "mparts", "mwhat"]].copy(); mt["maint"] = mt.maint.map({1: "Names the need", 2: "Builds, measures or specifies"}); mt["mparts"] = mt.mparts.map(lambda s: "; ".join(PART[c] for c in s)); mt.columns = ["study", "title", "year", "level", "parts", "what the paper says, in short"]
    gn = A[A.gain.notna()][["sno", "title", "arch", "gain", "uncertain", "real", "sme"]].copy(); gn["key finding noted by the team"] = gn.sno.map(lambda s: html_un(str(rows("after")[s][48]))); gn.columns = ["study", "title", "architecture", "result for the agent", "uncertainty reported", "real patient data", "expert evaluation", "key finding noted by the team"]
    sc = A[["sno", "unit", "size_n", "experts", "sme"]].copy(); sc["unit"] = sc.unit.map(UNIT).fillna("Not stated or not clear"); sc["size note"] = sc.sno.map(lambda s: html_un(str(rows("after")[s][35]))); sc["expert note"] = sc.sno.map(lambda s: html_un(str(rows("after")[s][39]))); sc.columns = ["study", "counted in", "size", "experts", "expert evaluation", "size as noted by the team", "experts as noted by the team"]
    th = pd.DataFrame([[s] + [int(t in x) for t in AG.THEMES] for s, x in zip(A.sno, A.themes)], columns=["study"] + list(AG.THEMES)); full = pd.concat([A[["sno", "title", "year", "venue", "country"]].rename(columns={"sno": "study"}), X.drop(columns="Year")], axis=1); full["Capability (0 to 7)"], full["Assurance (0 to 7)"] = A.capability, A.assurance
    say = lambda f, cols: f.assign(**{c: f[c].map(lambda v: None if pd.isna(v) else "Yes" if v else "No") for c in cols}); gn = say(gn, ["uncertainty reported", "real patient data", "expert evaluation"]); sc = say(sc, ["expert evaluation"])
    S = [("S1 Codebook", "Every field of the sheet, how often it was filled and its values", codebook()), ("S2 All studies", "One row per study, all fields in short form", full), ("S3 Links", "Strength of the link for every pair of fields", P.rename(columns=dict(a="field A", b="field B", n="studies", v="Cramer's V", p="permutation p", q="corrected p", tied="linked by definition", v_noacm="V without ACM papers"))),
         ("S4 Cross-tables", "Counts behind every pair of fields", C), ("S5 Evidence map", "Best evidence reached by task and architecture", ev), ("S6 Abilities", "Every combination of abilities", combo), ("S7 Maintenance", "Studies that talk about looking after the system in use", mt), ("S8 Claimed gains", "Result against a non-agentic system", gn), ("S9 Scale", "Evaluation size and number of experts", sc),
         ("S10 Themes", "Themes in limitations, future work and gaps (keyword rules)", th), ("S11 Countries", "Studies by author country", cn.rename("studies").rename_axis("country").reset_index()), ("S12 Numbers", "All estimates of this part", D), ("S13 Venn", "Papers in every region of the Venn diagram", __import__("venn").table(A))]
    f = OUT / "Supplement_Tables.xlsx"
    with pd.ExcelWriter(f, engine="openpyxl") as w:
        pd.DataFrame([(a, b, len(d)) for a, b, d in S], columns=["sheet", "content", "rows"]).to_excel(w, sheet_name="Contents", index=False, startrow=3)
        for a, b, d in S: d.replace({np.nan: None}).to_excel(w, sheet_name=a, index=False)
        for ws in w.book:
            hd = 4 if ws.title == "Contents" else 1; ws.freeze_panes = ws.cell(hd + 1, 1)
            for row in ws.iter_rows(min_row=hd):
                for c in row:
                    c.font = Font(name="Calibri", size=10, bold=c.row == hd, color="FFFFFF" if c.row == hd else "000000"); long = isinstance(c.value, str) and len(c.value) > 45; c.alignment = Alignment(vertical="top", wrap_text=long or c.row == hd)
                    if isinstance(c.value, str) and c.value[:1] == "=": c.data_type = "s"
                    if isinstance(c.value, float): c.number_format = "0.000" if abs(c.value) < 10 and c.value != int(c.value) else "#,##0"
                    if c.row == hd: c.fill = PatternFill("solid", fgColor="33475B")
            for i, col in enumerate(ws.iter_cols(min_row=hd), 1): ws.column_dimensions[get_column_letter(i)].width = min(60, max(9, 2 + max(min(len(str(c.value)), 60) if c.value is not None else 0 for c in list(col)[:400])))
            if ws.title != "Contents": ws.auto_filter.ref = ws.dimensions
        c = w.book["Contents"]; c["A1"], c["A2"] = f"Supplementary tables, {N} included studies", "S7, S8 and S9 were coded once by an AI assistant from the full texts and the team's notes. S10 uses keyword rules. All other sheets come from the team's extraction sheet."; c["A1"].font = Font(name="Calibri", size=13, bold=True); c["A2"].font = Font(name="Calibri", size=10, italic=True)
    return f


def main():
    A = extend(included("after")); X = table(A); P = all_pairs(X); P["q"] = np.nan; k = ~P.tied; P.loc[k, "q"] = bh(P[k].p); Pn = all_pairs(X[~A.acm.to_numpy()], B=1); P["v_noacm"] = P.merge(Pn[["a", "b", "v"]], on=["a", "b"], how="left", suffixes=("", "_n")).v_n.to_numpy(); P = P.sort_values(["tied", "q", "v"], ascending=[True, True, False]).reset_index(drop=True); P.to_csv(OUT / "dimension_links.csv", index=False)
    D, cn = numbers(A, P); C = crosstabs(X); s_map(X, P); s_corpus(A); s_evidence(A); s_sets(A); s_maint(A); s_gain(A); s_themes(A); s_scale(A); s_places(A, cn); workbook(A, X, P, C, D, cn)
    print(f"{len(X.columns)} fields, {len(P)} pairs, {int((P.q < .05).sum())} clear links, {len(C)} cross-table cells, {len(D)} estimates. Supplement written.")


if __name__ == "__main__": main()
