"""Runs every analysis in tasks/plan.md that the present data can support. One row per estimate in results/results.csv.

Labels: A = seen before the plan, B = planned before being seen, X = added while implementing (see results/deviations.csv).
Tiers:  P = primary (Holm), S = secondary (Benjamini-Hochberg inside D, G, H, R, V), X = exploratory, Q = quality check.
"""
import os, warnings
from concurrent.futures import ProcessPoolExecutor
from itertools import combinations

from common import *
from extra_coding import AUDIT, CONSENT, VERIFY
import statsmodels.api as sm
from statsmodels.miscmodels.ordinal_model import OrderedModel
from statsmodels.stats.contingency_tables import StratifiedTable, mcnemar

warnings.filterwarnings("ignore")
WORKERS = int(os.environ.get("SURVEY_WORKERS", "4"))
P3 = {"C01": ("real", "Real patient data"), "C02": ("sme", "Expert evaluation"), "C03": ("prosp", "Prospective data")}
COV = ["year", "use", "clin"]
KEY = {"arch": "Architecture", "lvl": "Action level", "plan": "Planning", "mem": "Memory", "refl": "Reflection", "ext": "External calls", "perm": "Permissions",
       "irr": "Irreversible actions", "esc": "Escalation", "public": "Public data", "real": "Real patient data", "prosp": "Prospective data", "sme": "Expert evaluation",
       "nonag": "Non-agentic baseline", "agentic": "Agentic baseline", "ready": "Readiness stage", "code": "Code", "prompts": "Prompts", "access": "Model access"}
R = []


# changed from yes to no on 28 Sept and still no: full text searched again on 25 Dec, no path to a person found
ESC_NO = [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 34, 54, 58, 59, 84, 86, 106, 107, 108, 109, 113, 116, 117, 118, 119, 125, 126, 127, 138, 139]


def add(id, tier, label, name, d, method, note="", outcome=""):
    R.append(dict(id=id, tier=tier, label=label, outcome=outcome, name=name, **{k: d.get(k) for k in ("k1", "n1", "k0", "n0", "n", "est", "lo", "hi", "ratio", "odds", "odds_lo", "odds_hi", "stat", "p")}, method=method, note=note))


def perm_p(x, y, stat, B=9999, seed=SEED):
    rng = np.random.default_rng(seed); s0 = abs(stat(x, y)); return (1 + sum(abs(stat(rng.permutation(x), y)) >= s0 - 1e-12 for _ in range(B))) / (B + 1)


def trend(D, y, g):
    """Linear trend in a proportion over ordered groups: slope per step (OLS on 0/1), exact-style permutation p."""
    d = D[[y, g]].dropna().astype(float); x, v = d[g].to_numpy(), d[y].to_numpy(); xc = x - x.mean()
    b = (xc @ v) / (xc @ xc); rng = np.random.default_rng(SEED)
    null = np.abs(np.array([rng.permutation(xc) @ v for _ in range(9999)]) / (xc @ xc)); se = sm.OLS(v, sm.add_constant(x)).fit(cov_type="HC3").bse[1]
    return dict(n=len(d), est=b, lo=b - Z * se, hi=b + Z * se, p=(1 + (null >= abs(b) - 1e-12).sum()) / 10000)


# ---------------------------------------------------------------- A, B: data and selection
def quality(A, B):
    b = B.set_index("sno").loc[A.sno].reset_index()
    for f, nm in KEY.items():
        x, y = b[f].fillna("blank"), A[f].fillna("blank"); po, k, ac = kappa(x, y)
        d = dict(n=len(x), est=k, stat=po, k1=int((x != y).sum())); note = f"AC1 {ac:.2f}"
        if A[f].dropna().isin([0, 1]).all() and f not in ("lvl",):
            up = int(((b[f] == 0) & (A[f] == 1)).sum()); dn = int(((b[f] == 1) & (A[f] == 0)).sum())
            d["p"] = mcnemar([[0, up], [dn, 0]], exact=True).pvalue if up + dn else 1.; note += f". No to yes {up}, yes to no {dn}"
        add("A02", "Q", "A", nm, d, "Kappa between the sheet before and after 28 Sept 2026. stat = raw agreement, k1 = studies changed, p = exact McNemar for one-sided drift", note)
    ch = pd.DataFrame({f: b[f].fillna("blank").astype(str) != A[f].fillna("blank").astype(str) for f in ("real", "sme", "prosp")}).any(axis=1).astype(float)
    add("A03", "Q", "B", "Outcome fields changed in the pass, multi v single", two(A.assign(ch=ch), "ch"), "Risk difference, Fisher")
    full = load("after"); dup = []
    for s in full.sno[full.reason == "Duplicate"]: dup.append((s, int(re.search(r"S\. No\. (\d+)", str(rows("after")[s][53]))[1])))
    F = full.set_index("sno"); hit = {nm: [str(F.at[a, f]) == str(F.at[c, f]) for a, c in dup] for f, nm in KEY.items()}
    for nm, h in hit.items(): add("A07", "Q", "A", nm, dict(k1=sum(h), n1=len(h), est=np.mean(h)), "Same code in both entries of a paper entered twice", "Seven pairs, informal")
    al = [x for h in hit.values() for x in h]; l, u = wilson(sum(al), len(al)); add("A07", "Q", "A", "All fields together", dict(k1=sum(al), n1=len(al), est=np.mean(al), lo=l, hi=u), "Pooled agreement, Wilson interval (ignores pairing)")
    for i, why in {"A01": "Agreement between two independent raters", "A04": "Audit of fields that were not recoded", "A05": "Drift between raters over time"}.items():
        add(i, "Q", "B", why, {}, "NOT RUN", {"A01": "Dropped by the team. Consensus by discussion was used instead", "A04": "Needs a second check of 30 studies. The form is not made yet", "A05": "Dropped together with A01"}[i])
    # A06 missing or unstated values
    d = A.dropna(subset=["multi"])
    add("A06", "S", "B", "Blank treated as missing", two(A, "prosp_raw"), "Risk difference, Fisher", outcome="Prospective data")
    add("A06", "S", "B", "Blank treated as missing", two(A, "real_raw"), "Risk difference, Fisher", outcome="Real patient data")
    for nm, m1, m0 in (("Blanks set against the finding", 1., 0.), ("Blanks set in favour of the finding", 0., 1.)):
        for y, o in (("prosp_raw", "Prospective data"), ("real_raw", "Real patient data")):
            v = d[y].where(d[y].notna(), np.where(d.multi == 1, m1, m0)); add("A06", "S", "B", nm, two(d.assign(v=v), "v"), "Extreme-case bound", outcome=o)
    for y, o, ap in (("real", "Real patient data", "applies_real"), ("sme", "Expert evaluation", "applies_real"), ("prosp", "Prospective data", "applies_prosp")):
        add("A08", "S", "B", "Only studies where the outcome applies", two(A[A[ap]], y), "Risk difference, Fisher", "Applicability set by task category", outcome=o)

    E = full[full.status == "Excluded"]
    for y, o in P3.values():
        add("B02", "S", "B", "Adding back scope and not-agentic exclusions", two(pd.concat([A, E[E.reason.isin(["Not agentic", "Out of scope"])]]), y), "Risk difference, Fisher", outcome=o)
        x = full.assign(inc=(full.status == "Included").astype(float))[full.reason != "Duplicate"]
        add("B02", "X", "B", "Included v excluded records", two(x, y, "inc"), "Risk difference, Fisher", "Not multi v single", outcome=o)
        for s in ("IEEE Xplore", "ACM Digital Library", "Springer", "Nature"): add("B03", "S", "B", f"Without {s}", two(A[A.source != s], y), "Risk difference, Fisher", outcome=o)
        add("B03", "S", "B", "Without the four small sources", two(A[A.source.isin(["IEEE Xplore", "ACM Digital Library", "Springer", "Nature"])], y), "Risk difference, Fisher", outcome=o)
        add("B05", "S", "B", "Without the study by the author team (8)", two(A[A.sno != 8], y), "Risk difference, Fisher", outcome=o)
        add("B06", "S", "X", "Without the two borderline studies that were kept (35, 148)", two(A[~A.sno.isin([35, 148])], y), "Risk difference, Fisher", "148 uses a language model as an add-on. 35 evaluates products of others.", outcome=o)
    X = A.assign(esc=A.esc.mask(A.sno.isin(ESC_NO), 1.)); ac = X[X.acts == 1]           # what if every path-to-human code of 28 Sept were undone
    for nm, d in (("Path to a human: current codes", A), ("Path to a human: all 28 Sept changes undone", X)): k = int((d.esc == 1).sum()); q = d[d.acts == 1]; add("B07", "S", "X", nm, dict(k1=k, n1=len(d), k0=int((q.esc == 0).sum()), n0=len(q), est=k / len(d)), "Share with a path. k0 of n0: systems that act without one")
    ov = pd.read_csv(HERE / "external" / "overlap.csv"); st = full.set_index("sno").status
    for nm, g in ov.groupby("list"):
        N, m = int(g.list_size.iloc[0]), len(g); l, u = wilson(m, N); add("B04", "Q", "B", f"Share of {nm} that is in our 206 records", dict(k1=m, n1=N, est=m / N, lo=l, hi=u), "Title match", "Their inclusion rules differ from ours, so this is not a pure miss rate")
    x = ov[ov.list == "Xu 2026"].merge(full[["sno", "arch", "sme"]], on="sno"); x = x[x.arch.notna()]
    ok = (x.label_multi_agent == x.arch.isin(["Multi", "Both"])).sum(); l, u = wilson(ok, len(x)); acc = ok / len(x)
    add("F03", "X", "B", "Accuracy of the public multi-agent label on shared papers", dict(k1=ok, n1=len(x), est=acc, lo=l, hi=u), "Share equal to our code",
        ("Below the 90% gate, so the outside labels are declared uninformative and their relation to evaluation was never opened" if acc < .9 else "Passes the gate, still waits for registration"))
    k = (x.label_human_evaluation == x.sme).mean(); add("F03", "X", "B", "Accuracy of the public human-evaluation label on shared papers", dict(n=len(x), est=k), "Share equal to our expert-evaluation code")
    for i in ("F01", "F02", "F04"): add(i, "P" if i == "F01" else "S", "B", "Replication on new studies", {}, "NOT RUN", "Needs registration first, then human screening and coding of at least 60 studies per arm")


# ---------------------------------------------------------------- C: primary family
def _job(a):
    ver, y, cov = a; return a, adjusted(included(ver), y, list(cov))


def primary(A, B, pool):
    raw = {}
    for ver, D in (("after", A), ("before", B)):
        ps = {i: two(D, y) for i, (y, _) in P3.items()}; h = holm([v["p"] for v in ps.values()])
        for (i, d), ph in zip(ps.items(), h):
            add(i, "P" if ver == "after" else "S", "A", "Unadjusted" + ("" if ver == "after" else ", sheet before 28 Sept"), d, "Risk difference, Newcombe interval, Fisher exact", f"Holm p {ph:.4g}", outcome=P3[i][1]); raw[ver, i] = (d, ph)
    jobs = [(v, y, tuple(c)) for v in ("after", "before") for y, _ in P3.values() for c in (COV, ["year", "task", "clin"], ["year", "task"])]
    res = dict(pool.map(_job, jobs)); lab = {tuple(COV): "Adjusted: year, use, clinical team", ("year", "task", "clin"): "Adjusted: year, all eight tasks, clinical team", ("year", "task"): "Adjusted: year, all eight tasks"}
    for (v, y, c), d in res.items():
        i = next(k for k, x in P3.items() if x[0] == y)
        add(i, "S", "A" if i != "C03" else "B", lab[c] + ("" if v == "after" else ", sheet before 28 Sept"), d, "Firth logistic with corrected intercept, standardised risk difference, 2,000 author-cluster bootstraps", outcome=P3[i][1])
    for ver in ("after", "before"):
        ok = [i for i in P3 if raw[ver, i][1] < .05 and raw[ver, i][0]["est"] < 0]
        both = [i for i in ok if all(res[ver, P3[i][0], c]["hi"] < 0 for c in (tuple(COV), ("year", "task", "clin")))]
        lvl = 1 if len(ok) == 3 and len(both) >= 2 else 2 if len(ok) >= 2 else 3 if ok else 4
        add("LADDER", "Q", "B", f"Claim level, {ver} coding", dict(est=lvl, k1=len(ok), n1=3, k0=len(both), n0=3), "Rule in plan Section 4.4", f"Raw passes: {', '.join(ok) or 'none'}. Both adjusted intervals below zero: {', '.join(both) or 'none'}. Provisional until human recoding.")


# ---------------------------------------------------------------- D: shape of the gap
def shape(A, B):
    add("D01", "S", "A", "Pilot or later", two(A, "pilot"), "Risk difference, Fisher", outcome="Pilot study")
    d = A.dropna(subset=["multi"]); X = np.column_stack([d.multi, d.year == 2025, d.year == 2026]).astype(float)
    m = OrderedModel(d.ladder.to_numpy(), X, distr="logit").fit(method="bfgs", disp=0); ci = np.exp(m.conf_int()[0])
    add("D02", "S", "B", "Evidence ladder, one step higher", dict(n=len(d), odds=np.exp(m.params[0]), odds_lo=ci[0], odds_hi=ci[1], p=m.pvalues[0]), "Cumulative logit with year. Odds ratio under 1 means less evidence for multi-agent", outcome="Evidence ladder")
    for c, nm in ((1, "real data or more"), (2, "prospective or more"), (3, "pilot")): add("D02", "X", "B", f"Cut at {nm}", two(d.assign(v=(d.ladder >= c).astype(float)), "v"), "Check of the proportional-odds assumption: the gap at each cut", outcome="Evidence ladder")
    a, b = d[d.multi == 1].realism, d[d.multi == 0].realism; bm = stats.brunnermunzel(a, b); ps = np.mean([(x < y) + .5 * (x == y) for x in a for y in b])
    add("D03", "S", "B", "Chance that a multi-agent study has fewer of the three", dict(n=len(d), est=ps, stat=float(a.mean() - b.mean()), p=bm.pvalue), "Brunner-Munzel. est = probability, stat = difference in mean count (0 to 3)", outcome="Realism count")
    for f, nm in {"nonag": "Non-agentic baseline", "agentic": "Agentic baseline", "code": "Code released", "prompts": "Prompts released", "sig_Ablation reported": "Ablation (text signal)",
                  "sig_Repeated runs or spread": "Repeated runs or spread (text signal)", "sig_Cost or latency measured": "Cost or latency (text signal)"}.items():
        add("D04", "S", "A" if f == "agentic" else "B", nm, two(A.assign(v=A[f].astype(float)), "v"), "Risk difference, Fisher", outcome="Technical rigour")
    for s in ("Debate or consensus", "Manager with workers", "Fixed pipeline", "Role-based, other"):
        for y, o in P3.values():
            g = d[(d.subtype == s) | (d.arch == "Single")]; add("D05", "S", "B", s, two(g, y), "Risk difference against single-agent studies, Fisher", "Subtype set by keywords in the architecture notes", outcome=o)
    e = A[A.arch.isin(["Multi", "Single"]) & A.n_agents.notna()].copy(); e["ag"] = pd.cut(e.n_agents, [0, 1, 3, 6, 999], labels=[0, 1, 2, 3]).astype(float)
    for y, o in P3.values():
        add("D06", "X", "B", "Trend over 1, 2-3, 4-6, 7+ agents", trend(e, y, "ag"), "Slope per step, permutation p", "Agent count parsed from the sheet", outcome=o)
        add("D06", "X", "B", "Trend among multi-agent studies only", trend(e[e.ag > 0], y, "ag"), "Slope per step, permutation p", "Tests whether more agents, not just more than one, matters", outcome=o)
    for l in A.data4.unique(): add("D07", "S", "B", l, two(d.assign(v=(d.data4 == l).astype(float)), "v"), "Risk difference, Fisher", outcome="Source of data")
    Y = np.column_stack([d[y].fillna(0) for y, _ in P3.values()]); g = d.multi.to_numpy(); rng = np.random.default_rng(SEED)
    pb = Y.mean(0); se = np.sqrt(pb * (1 - pb) * (1 / g.sum() + 1 / (len(g) - g.sum()))); z = lambda g: (Y[g == 1].mean(0) - Y[g == 0].mean(0)) / se
    z0 = z(g); null = np.array([np.abs(z(rng.permutation(g))).max() for _ in range(20000)])
    add("D08", "S", "B", "Joint test of the three outcomes", dict(n=len(d), stat=np.abs(z0).max(), p=(1 + (null >= np.abs(z0).max()).sum()) / 20001), "Permutation, maximum statistic, 20,000 draws", "Weakest single z " + f"{np.abs(z0).min():.2f}, adjusted p {(1 + (null >= np.abs(z0).min()).sum()) / 20001:.4g}")
    def cap(D, name, c=CAP, q=ASR, note=""):
        x, y = D[c].fillna(0).sum(axis=1).to_numpy(), D[q].fillna(0).sum(axis=1).to_numpy(); rho, p = stats.spearmanr(x, y); g = np.random.default_rng(SEED)
        bs = [stats.spearmanr(x[i], y[i])[0] for i in (g.integers(0, len(x), len(x)) for _ in range(2000))]
        add("D10", "X", "X", name, dict(n=len(D), est=rho, lo=np.percentile(bs, 2.5), hi=np.percentile(bs, 97.5), p=p), "Spearman, 2,000 bootstraps", note, outcome="Capability v assurance")
    cap(A, "All included studies", note="Capability 0-7: planning, memory, reflection, API, external calls, acts, multi-agent. Assurance 0-7: real data, expert, prospective, escalation, named rule, non-agentic baseline, code.")
    cap(B, "Sheet before 28 Sept"); cap(A[~A.acm], "Without ACM papers"); cap(A[A.year > 2024], "Only 2025 and 2026"); cap(A, "Clinical assurance only (real data, expert, prospective, escalation)", q=["real", "sme", "prosp", "esc"])
    lo = [stats.spearmanr(A[[c for c in CAP if c != d]].fillna(0).sum(axis=1), A[[c for c in ASR if c != e]].fillna(0).sum(axis=1))[0] for d in CAP for e in ASR]
    add("D10", "X", "X", "Leave one item out of each score", dict(n=len(A), est=np.median(lo), lo=min(lo), hi=max(lo)), "Range over 49 pairs of shortened scores", outcome="Capability v assurance")
    for c, nm in zip(CAP, ("Planning", "Memory", "Reflection", "API use", "External calls", "Acts on its own", "Multi-agent")):
        g = A[A[c].notna()]; x, y = g[g[c] == 1].assurance, g[g[c] == 0].assurance; t = stats.ttest_ind(x, y, equal_var=False); ci = t.confidence_interval()
        add("D10", "X", "X", f"Mean assurance with v without: {nm.lower()}", dict(n=len(g), est=x.mean() - y.mean(), lo=ci.low, hi=ci.high, p=t.pvalue), "Welch difference in points of seven", outcome="Assurance by capability")


# ---------------------------------------------------------------- E: rival explanations
def rivals(A, B):
    d = A.dropna(subset=["multi"]).copy()
    d["usa"] = d.countries.map(lambda c: "USA" in c); d["txt"] = ~d.modality.str.contains("Imaging|Audio|Speech|Waveform|Video|Physiological|Wearable|Sensor", regex=True)
    for y, o in P3.values():
        for i, nm, s in (("E01", "Year", "year"), ("E02", "Task (eight groups)", "task"), ("E03", "Clinical domain (four groups)", "dom4"), ("E04", "Clinical team", "clin"), ("E05", "Venue type (may bias, see plan 4.3)", "venue_type"), ("E05", "ACM paper or not", "acm"), ("E05", "Source database", "source"),
                         ("E06", "Action level", "acts"), ("E08", "Country (USA or not)", "usa"), ("E08", "Funding stated", "funded"), ("E08", "Open or closed model", "access"), ("E08", "Text only or multimodal", "txt")):
            m = mh_rd(d, y, s); note = ""
            if i in ("E02", "E04"):
                tb = [pd.crosstab(g.multi, g[y]).reindex(index=[1., 0.], columns=[1., 0.], fill_value=0).to_numpy() for _, g in d.dropna(subset=[y]).groupby(s)]
                tb = [t for t in tb if t.sum(1).min() > 0 and t.sum(0).min() > 0]
                if len(tb) > 1: note = f"Homogeneity p {StratifiedTable([t + .5 for t in tb]).test_equal_odds().pvalue:.2f} over {len(tb)} usable strata"
            add(i, "S" if i != "E08" else "X", "A" if i in ("E01", "E02", "E06") else "B", nm, m, "Mantel-Haenszel risk difference within strata", note, outcome=o)
        for l, g in d.groupby("clin"): add("E04", "X", "B", "Clinical team named" if l else "No clinical team named", two(g, y), "Risk difference, Fisher", outcome=o)
        for l, g in d.groupby("acm"): add("E05", "X", "X", "Only ACM papers" if l else "Without ACM papers", two(g, y), "Risk difference, Fisher", outcome=o)
        add("E07", "S", "A", "Without patient-engagement studies", two(d[d.task != "Patient engagement"], y), "Risk difference, Fisher", outcome=o)
        # E09 overlap weighting
        cov = ["year", "use", "dom4", "clin"]; v = d.dropna(subset=[y]); X = design(v, cov); Xc = np.delete(X, 1, 1); g, Y = v.multi.to_numpy(), v[y].to_numpy(float)
        def ow(i):
            e = expit(Xc[i] @ firth(Xc[i], g[i])); w = np.where(g[i] == 1, 1 - e, e); t = g[i] == 1
            return np.average(Y[i][t], weights=w[t]) - np.average(Y[i][~t], weights=w[~t]), w
        rng = np.random.default_rng(SEED); ix = [np.flatnonzero(v.cluster.to_numpy() == c) for c in v.cluster.unique()]; e0, w = ow(np.arange(len(v))); bs = []
        for _ in range(1000):
            i = np.concatenate([ix[j] for j in rng.integers(0, len(ix), len(ix))])
            if 5 < g[i].sum() < len(i) - 5: bs.append(ow(i)[0])
        t = g == 1; smd = lambda w: max(abs(np.average(c[t], weights=w[t]) - np.average(c[~t], weights=w[~t])) / max(np.sqrt((c[t].var() + c[~t].var()) / 2), 1e-9) for c in Xc[:, 1:].T)
        add("E09", "S", "B", "Year, use, domain and clinical team together", dict(n=len(v), est=e0, lo=np.percentile(bs, 2.5), hi=np.percentile(bs, 97.5)), "Overlap weighting, 1,000 cluster bootstraps", f"Largest imbalance {smd(np.ones(len(v))):.2f} before, {smd(w):.2f} after", outcome=o)
        # E10 E-value on the prevalence ratio, inverted because it is below 1
        r = two(d, y); lr = np.log(r["ratio"]); se = np.sqrt(1 / r["k1"] - 1 / r["n1"] + 1 / r["k0"] - 1 / r["n0"]); ev = lambda q: 1. if q >= 1 else 1 / q + np.sqrt(1 / q * (1 / q - 1))
        add("E10", "S", "B", "Unmeasured confounder strength needed", dict(est=ev(np.exp(lr)), lo=ev(np.exp(lr + Z * se))), "E-value for the ratio, and for the interval limit nearest 1 (in lo)", outcome=o)
        # E12 probabilistic bias analysis, error rates taken from the changes between sheets and the duplicate pairs
        b = B.set_index("sno").loc[d.sno]; f = pd.DataFrame(dict(a=d[y].to_numpy(), b=b[y].to_numpy())).dropna(); rng = np.random.default_rng(SEED)
        err = max((f.a != f.b).mean() / 2, .03)
        for nm, eq in (("Equal error in both groups", True), ("Error may differ between groups", False)):
            out = []
            for _ in range(20000):
                k = 40; dr = lambda: 1 - rng.beta(err * k, (1 - err) * k); se1, sp1 = dr(), dr(); se0, sp0 = (se1, sp1) if eq else (dr(), dr())
                q1, q0 = rng.beta(r["k1"] + .5, r["n1"] - r["k1"] + .5), rng.beta(r["k0"] + .5, r["n0"] - r["k0"] + .5)
                out.append(np.clip((q1 + sp1 - 1) / (se1 + sp1 - 1), 0, 1) - np.clip((q0 + sp0 - 1) / (se0 + sp0 - 1), 0, 1))
            out = np.array(out); add("E12", "S", "B", nm, dict(est=np.median(out), lo=np.percentile(out, 2.5), hi=np.percentile(out, 97.5), stat=(out < 0).mean()), "Probabilistic bias analysis, 20,000 draws. stat = share of draws with a gap", f"Mean error rate {err:.1%} for sensitivity and specificity", outcome=o)
        # E13, E14, E15
        fit = sm.OLS(v[y].to_numpy(float), sm.add_constant(v.multi.to_numpy())).fit(cov_type="cluster", cov_kwds=dict(groups=pd.factorize(v.cluster)[0]), use_t=True); c = fit.conf_int()[1]
        add("E13", "S", "B", "Papers that share authors", dict(n=len(v), est=fit.params[1], lo=c[0], hi=c[1], p=fit.pvalues[1]), "Cluster-robust error with t reference", f"{v.cluster.nunique()} clusters", outcome=o)
        l1 = [two(v[v.sno != s], y) for s in v.sno]; lc = [two(v[v.cluster != c], y) for c in v.cluster.unique()]
        add("E14", "S", "B", "Leave one study or cluster out", dict(n=len(v), est=r["est"], lo=min(x["est"] for x in l1 + lc), hi=max(x["est"] for x in l1 + lc), p=max(x["p"] for x in l1 + lc)), "lo and hi are the most extreme estimates, p the largest p", outcome=o)
        k, fr = r["k1"], 0
        while stats.fisher_exact([[k + fr, r["n1"] - k - fr], [r["k0"], r["n0"] - r["k0"]]])[1] < .05: fr += 1
        add("E14", "S", "B", "Fragility index", dict(est=fr), "Multi-agent studies that would have to be recoded to yes before p reaches 0.05", outcome=o)
        T = [[r["k1"], r["k0"]], [r["n1"] - r["k1"], r["n0"] - r["k0"]]]; F = np.array(T).T
        hyp = stats.hypergeom(F.sum(), r["k1"] + r["k0"], r["n1"]); pm = hyp.pmf(np.arange(0, r["n1"] + 1)); pk = hyp.pmf(r["k1"])
        for nm, p in (("Barnard", stats.barnard_exact(T).pvalue), ("Boschloo", stats.boschloo_exact(T).pvalue), ("Mid-p", r["p"] - .5 * pk), ("Permutation", perm_p(v.multi.to_numpy(), v[y].to_numpy(float), lambda a, b: b[a == 1].mean() - b[a == 0].mean()))):
            add("E15", "S", "B", nm, dict(p=p), "Alternative test", outcome=o)
        # E16 Bayesian: grid over control logit and log odds ratio
        a0, lo = np.linspace(-6, 6, 401), np.linspace(-6, 4, 501); A0, LO = np.meshgrid(a0, lo, indexing="ij"); p0, p1 = expit(A0), expit(A0 + LO)
        ll = r["k1"] * np.log(p1) + (r["n1"] - r["k1"]) * np.log1p(-p1) + r["k0"] * np.log(p0) + (r["n0"] - r["k0"]) * np.log1p(-p0)
        for nm, s in (("Weak prior", 2.5), ("Sceptical prior", .5)):
            W = np.exp(ll - ll.max() - A0**2 / (2 * 2.5**2) - LO**2 / (2 * s * s)); W /= W.sum(); q = (p1 - p0).ravel(); oi = np.argsort(q); cw = np.cumsum(W.ravel()[oi]); qt = lambda t: q[oi][np.searchsorted(cw, t)]
            add("E16", "S", "B", nm, dict(est=qt(.5), lo=qt(.025), hi=qt(.975), stat=W.ravel()[q < 0].sum()), "Posterior median and 95% interval. stat = chance of any gap", f"Chance that the gap exceeds 10 points {W.ravel()[q < -.1].sum():.3f}", outcome=o)
        # E17 studies coded as both
        for nm, mp in (("Counted as multi-agent", 1.), ("Counted as single-agent", 0.)): add("E17", "S", "A" if mp else "B", nm, two(A.assign(multi=A.multi.where(A.arch != "Both", mp)), y), "Risk difference, Fisher", outcome=o)
        add("E17", "S", "B", "Both v single, as a third group", two(A[A.arch.isin(["Both", "Single"])].assign(multi=lambda q: (q.arch == "Both").astype(float)), y), "Risk difference, Fisher", outcome=o)
    add("E11", "S", "B", "Negative control: funding stated", two(A.assign(v=A.funded.astype(float)), "v"), "Risk difference, Fisher", "Architecture should not affect this. A gap here points to team or reporting culture.", outcome="Funding stated")


def spec_curve(A, B):
    """E19: every defensible combination, linear probability estimates, joint permutation test within year."""
    S, rng = [], np.random.default_rng(SEED); perms = 1000; out = []
    covs = {"None": [], "Year": ["year"], "Year + use": ["year", "use"], "Year + use + team": COV, "Year + eight tasks": ["year", "task"], "Year + tasks + team": ["year", "task", "clin"]}
    for y, o in P3.values():
        nulls, obs = [], []
        for ver, D in (("After", A), ("Before", B)):
            pm = [D.groupby("year").arch.transform(lambda s: rng.permutation(s.to_numpy())) for _ in range(perms)]
            for both, bn in ((np.nan, "left out"), (1., "multi"), (0., "single")):
                for miss in (("no", "missing") if y == "prosp" else ("no",)):
                    for elig in ("all", "strict"):
                        enc = lambda a: a.map({"Multi": 1., "Single": 0., "Both": both}).to_numpy(float)
                        keep = np.ones(len(D), bool) if elig == "all" else ~D.sno.isin([8, 35, 148]).to_numpy()
                        Y = (D["prosp_raw"] if miss == "missing" else D[y].fillna(0)).to_numpy(float)
                        G = np.array([enc(D.arch)] + [enc(p) for p in pm])
                        for cn, cv in covs.items():
                            C = np.delete(design(D.assign(multi=0.), cv), 1, 1); est = np.empty(len(G))
                            for j, g in enumerate(G):
                                k = keep & ~np.isnan(g) & ~np.isnan(Y); Ck = C[k]; pr = Ck @ np.linalg.lstsq(Ck, np.column_stack([g[k], Y[k]]), rcond=None)[0]; rg, ry = g[k] - pr[:, 0], Y[k] - pr[:, 1]; est[j] = rg @ ry / (rg @ rg)
                                if j == 0: e = ry - est[0] * rg; h = rg**2 / (rg @ rg); se = np.sqrt((rg**2 * (e / (1 - h))**2).sum()) / (rg @ rg); n = k.sum()
                            out.append(dict(outcome=o, coding=ver, both=bn, blanks=miss, eligibility=elig, covariates=cn, n=n, est=est[0], lo=est[0] - Z * se, hi=est[0] + Z * se)); obs.append(est[0]); nulls.append(est[1:])
        ob, nu = np.array(obs), np.array(nulls); sig = np.mean([x["hi"] < 0 for x in out if x["outcome"] == o])
        add("E19", "S", "B", "All specifications together", dict(n=len(ob), est=np.median(ob), lo=ob.min(), hi=ob.max(), stat=(ob < 0).mean(), p=(1 + (np.median(nu, 0) <= np.median(ob)).sum()) / (perms + 1)),
            "Median, smallest and largest estimate over all specifications, permutation p for the median (one-sided). stat = share below zero", f"{sig:.0%} of specifications have an interval below zero. Weakest estimate {ob.max():+.2f}", outcome=o)
    pd.DataFrame(out).to_csv(OUT / "spec_curve.csv", index=False)


# ---------------------------------------------------------------- G: weaknesses against acknowledgement
WEAK = {"No real patient data": ("applies_real", lambda d: d.real == 0), "No expert evaluation": (None, lambda d: d.sme == 0), "No prospective data": ("applies_prosp", lambda d: d.prosp == 0),
        "No non-agentic baseline": (None, lambda d: d.nonag == 0), "No agentic baseline": (None, lambda d: d.agentic == 0), "Acts without escalation": ("acts", lambda d: d.esc == 0),
        "No regulation or standard named": (None, lambda d: d.reg == 0), "Code or prompts not released": (None, lambda d: d.repro == 0)}


def weaknesses(A):
    L = []
    for w, (ap, f) in WEAK.items():
        app = pd.Series(True, A.index) if ap is None else A[ap] == 1; pres = f(A); pat = re.compile(ACK[w], re.I)
        for i, r in A.iterrows():
            L.append(dict(sno=r.sno, weakness=w, applies=bool(app[i]), present=bool(pres[i]), notes=bool(pat.search(r.limits + " " + r.future)), text=bool(pat.search(limits_part(r.text))),
                          multi=r.multi, year=r.year, preprint=r.venue_type == "Preprint", journal=r.venue_type == "Journal", clin=r.clin, limsec=r.limsec, lw=np.log(r.words / 1000)))
    L = pd.DataFrame(L); L.drop(columns=["lw"]).to_csv(OUT / "weakness_long.csv", index=False); P = L[L.applies & L.present].copy()
    for col, nm in (("notes", "Strict: named in the limitations or future work noted by the team"), ("text", "Generous: any related word near limitation text in the paper")):
        for w, g in P.groupby("weakness"):
            k, n = int((~g[col]).sum()), len(g); l, u = wilson(k, n); ap = L[(L.weakness == w) & L.applies]
            add("G01", "S", "B", w, dict(k1=k, n1=n, k0=int(ap.present.sum()), n0=len(ap), est=k / n, lo=l, hi=u), nm, "est = share not acknowledged among studies that have the weakness. k0/n0 = studies with it", outcome=col)
        k, n = int((~P[col]).sum()), len(P); g = np.random.default_rng(SEED); by = P.groupby("sno")[col].agg([lambda s: (~s).sum(), "size"]).to_numpy(); bs = [(lambda q: q[:, 0].sum() / q[:, 1].sum())(by[g.integers(0, len(by), len(by))]) for _ in range(2000)]
        add("G01", "S", "B", "All eight together", dict(k1=k, n1=n, est=k / n, lo=np.percentile(bs, 2.5), hi=np.percentile(bs, 97.5)), nm, "Interval from resampling studies", outcome=col)
        P["silent"] = (~P[col]).astype(float); X = pd.get_dummies(P.weakness, dtype=float).drop(columns="No expert evaluation")
        m = sm.GEE(P.silent, sm.add_constant(X), groups=P.sno, family=sm.families.Binomial(), cov_struct=sm.cov_struct.Exchangeable()).fit(); w = m.wald_test(np.eye(X.shape[1] + 1)[1:], scalar=True)
        add("G02", "S", "B", "Silence differs between weaknesses", dict(n=len(P), stat=float(w.statistic), p=float(w.pvalue)), "GEE logistic with study as cluster, joint Wald test (replaces the planned mixed model)", outcome=col)
        Z1 = P.dropna(subset=["multi"]); fx = pd.get_dummies(Z1.weakness, dtype=float).iloc[:, 1:]
        for i, cv in (("G03", ["multi", "year", "preprint", "journal", "clin"]), ("G04", ["multi", "year", "preprint", "journal", "clin", "lw", "limsec"])):
            X = sm.add_constant(pd.concat([Z1[cv].astype(float).assign(year=Z1.year - 2025), fx], axis=1)); m = sm.GEE(Z1.silent, X, groups=Z1.sno, family=sm.families.Binomial(), cov_struct=sm.cov_struct.Exchangeable()).fit(); c = np.exp(m.conf_int())
            for v in cv:
                if i == "G04" and v not in ("lw", "limsec", "multi"): continue
                add(i, "S", "B", dict(multi="Multi-agent", year="Per year", preprint="Preprint", journal="Journal", clin="Clinical team", lw="Per log unit of length", limsec="Has a limitations heading")[v], dict(n=len(Z1), odds=np.exp(m.params[v]), odds_lo=c.loc[v, 0], odds_hi=c.loc[v, 1], p=m.pvalues[v]), "GEE logistic, odds of silence", outcome=col)
    N = L[L.applies & ~L.present]; k = int(N.notes.sum()); l, u = wilson(k, len(N)); add("G05", "X", "B", "Weakness mentioned although the study does not have it", dict(k1=k, n1=len(N), est=k / len(N), lo=l, hi=u), "Strict notes", "High values mean the words are generic, not tied to the weakness")
    for w, g in L[L.applies].groupby("weakness"): add("G05", "X", "B", f"Mentions it, has it v does not: {w}", two(g.assign(m=g.notes.astype(float), h=g.present.astype(float)), "m", "h"), "Risk difference, Fisher", "Zero means that what authors say does not follow what their study lacks")
    q = P.groupby("sno").agg(n=("present", "sum"), s=("notes", "mean")); rho, p = stats.spearmanr(q.n, q.s); add("G06", "X", "B", "More weaknesses, larger share acknowledged", dict(n=len(q), est=rho, p=p), "Spearman, strict notes")
    cl = A.text.map(lambda t: bool(re.search(r"(ready|suitable|feasible) for (clinical|real[- ]world|deployment)|clinically (deployable|ready|viable|safe)|improv\w+ (patient (care|outcomes|safety)|clinical outcomes)|enhanc\w+ patient (care|outcomes|safety)|reduc\w+ (diagnostic|medical) errors?", (body(t)[:3500] + " " + body(t)[-4000:]).lower())))
    d = A.assign(v=cl.astype(float), low=(A.ladder == 0).astype(float)); add("G07", "X", "B", "Claims benefit or readiness: studies without real data v with", two(d, "v", "low"), "Risk difference, Fisher", "Benefit wording found by keywords in the opening and closing text")
    k = int((A.limits.str.upper().isin(["", "N/A"])).sum()); l, u = wilson(k, len(A)); add("G08", "X", "B", "No limitation recorded at all", dict(k1=k, n1=len(A), est=k / len(A), lo=l, hi=u), "Share", "ter Riet 2013: 27% of 300 biomedical papers")
    return L


# ---------------------------------------------------------------- H, R: the map and soundness
def lca(X, k, seed, it=300):
    rng = np.random.default_rng(seed); best = (-np.inf,)
    for _ in range(12):
        pi, th = np.full(k, 1 / k), rng.uniform(.25, .75, (k, X.shape[1])); old = -np.inf
        for _ in range(it):
            lp = np.log(pi) + X @ np.log(th).T + (1 - X) @ np.log(1 - th).T; m = np.logaddexp.reduce(lp, 1); r = np.exp(lp - m[:, None]); pi = r.mean(0) + 1e-9; pi /= pi.sum()
            th = np.clip((r.T @ X + .5) / (r.sum(0)[:, None] + 1), .01, .99)
            if m.sum() - old < 1e-6: break
            old = m.sum()
        if m.sum() > best[0]: best = (m.sum(), pi, th, r.argmax(1))
    return best


def ari(a, b):
    c = pd.crosstab(a, b).to_numpy(); f = lambda x: (x * (x - 1) / 2).sum(); s, i, j, n = f(c), f(c.sum(1)), f(c.sum(0)), len(a) * (len(a) - 1) / 2; e = i * j / n
    return (s - e) / ((i + j) / 2 - e) if (i + j) / 2 != e else 1.


def the_map(A, B):
    bins = {"Multi-agent or both": A.arch.isin(["Multi", "Both"]).where(A.arch.notna()).astype(float), "Acts on its own (level 2 or 3)": A.acts.astype(float), "Planning": A.plan, "Memory": A.mem, "Reflection": A.refl, "External calls": A.ext,
            "Real patient data": A.real, "Expert evaluation": A.sme, "Prospective data": A.prosp, "Pilot study": A.pilot, "Human escalation": A.esc, "Names a law or standard": A.reg, "Non-agentic baseline": A.nonag, "Agentic baseline": A.agentic,
            "Code released": A.code, "Prompts released": A.prompts, "Code and prompts": A.repro, "Public data": A.public, "Open model used": A.access.isin(["Open", "Both"]).astype(float)}
    seen = {"Multi-agent or both", "Real patient data", "Expert evaluation", "Names a law or standard", "Code released", "Prospective data"}
    for nm, v in bins.items():
        d = A.assign(v=v); s = v.dropna(); k = int(s.sum()); l, u = wilson(k, len(s)); add("H01", "Q", "A", nm, dict(k1=k, n1=len(s), est=k / len(s), lo=l, hi=u), "Share, Wilson interval")
        for y, g in d.groupby("year"): s = g.v.dropna(); add("H01", "Q", "A", f"{nm}, {y}", dict(k1=int(s.sum()), n1=len(s), est=s.mean(), lo=wilson(s.sum(), len(s))[0], hi=wilson(s.sum(), len(s))[1]), "Share by year, Wilson interval", outcome="by year")
        add("H02", "S", "A" if nm in seen else "B", nm, trend(d, "v", "year"), "Change in share per year, permutation p", "Only 19 studies come from 2024")
        by = d[~d.acm].groupby("year").v; add("H02", "X", "X", f"{nm}, without ACM papers", trend(d[~d.acm], "v", "year"), "Change in share per year, permutation p", "; ".join(f"{y} {int(g.sum())}/{g.notna().sum()}" for y, g in by), outcome="without ACM")
    for y, o in list(P3.values()) + [("esc", "Human escalation"), ("reg", "Names a law or standard")]:
        t = trend(A, y, "risk"); by = "; ".join(f"tier {int(r)} {int(g[y].sum())}/{g[y].notna().sum()}" for r, g in A.groupby("risk")); add("H03", "S", "B", "Change per risk tier (1 knowledge or admin, 2 patient or risk, 3 diagnosis or treatment, 4 clinical and acts)", t, "Slope per tier, permutation p", by + ". Tier set by rule, a clinician must confirm", outcome=o)
    for y, o in P3.values():
        add("H03", "X", "X", "Same trend, sheet before 28 Sept", trend(B, y, "risk"), "Slope per tier, permutation p", outcome=o); add("H03", "X", "X", "Same trend, without ACM papers", trend(A[~A.acm], y, "risk"), "Slope per tier, permutation p", outcome=o)
        add("H03", "X", "X", "Tier 4 v all others", two(A.assign(t4=(A.risk == 4).astype(float)), y, "t4"), "Risk difference, Fisher", outcome=o)
    C = A[["plan", "mem", "refl", "api", "ext"]].assign(multi=bins["Multi-agent or both"], acts=A.acts).dropna().astype(float)
    for a, b in combinations(C.columns, 2):
        t = pd.crosstab(C[a], C[b]); add("H04", "X", "B", f"{a} with {b}", dict(n=len(C), est=np.corrcoef(C[a], C[b])[0, 1], p=stats.fisher_exact(t)[1]), "Phi, Fisher", outcome="capabilities")
    V = A[["plan", "mem", "refl", "ext", "acts", "real", "sme", "esc", "code", "agentic", "reg"]].fillna(0).assign(multi=A.arch.isin(["Multi", "Both"])); X = V.to_numpy(float); fits = {}
    for k in range(1, 6): f = lca(X, k, SEED); fits[k] = (f, -2 * f[0] + (k * X.shape[1] + k - 1) * np.log(len(X)))
    k = min(fits, key=lambda q: fits[q][1]); f = fits[k][0]; rng = np.random.default_rng(SEED); st = []
    if k > 1:
        for b in range(60): i = np.unique(rng.integers(0, len(X), len(X))); st.append(ari(f[3][i], lca(X[i], k, b, 100)[3]))
        pd.DataFrame(f[2], columns=V.columns).assign(share=f[1], n=[(f[3] == j).sum() for j in range(k)]).to_csv(OUT / "latent_classes.csv", index=False); pd.DataFrame(dict(sno=A.sno, latent=f[3])).to_csv(OUT / "latent_membership.csv", index=False)
    add("H05", "X", "B", "Natural system types", dict(est=k, stat=np.median(st) if st else np.nan), "Latent classes chosen by BIC. stat = median bootstrap agreement (adjusted Rand)", "BIC " + ", ".join(f"{q}: {v[1]:.0f}" for q, v in fits.items()) + (". Unstable, do not use" if st and np.median(st) < .6 else ""))
    for a, b, nm in (("domain", "task", "Clinical domain by task"), ("domain", "ladder", "Clinical domain by evidence level"), ("task", "ladder", "Task by evidence level")):
        t = pd.crosstab(A[a], A[b]); n = t.to_numpy().sum(); E = np.outer(t.sum(1), t.sum(0)) / n; ch = ((t - E)**2 / E).to_numpy().sum(); rng = np.random.default_rng(SEED); ca, cb = pd.factorize(A[a])[0], pd.factorize(A[b])[0]
        def cs(p): M = np.zeros(E.shape); np.add.at(M, (ca, p), 1); EE = np.outer(M.sum(1), M.sum(0)) / n; return ((M - EE)**2 / EE).sum()
        p = (1 + sum(cs(rng.permutation(cb)) >= ch - 1e-9 for _ in range(4999))) / 5000
        z = (t - E) / np.sqrt(E * (1 - t.sum(1).to_numpy()[:, None] / n) * (1 - t.sum(0).to_numpy()[None] / n)); z = z.stack(); z = z[z.abs() > 2].sort_values()
        add("H06", "X", "B", nm, dict(n=int(n), stat=ch, p=p), "Chi-square, Monte Carlo p", "Cells beyond 2 standard residuals: " + "; ".join(f"{i[0]} x {i[1]} {v:+.1f}" for i, v in z.items()) + f". Empty cells {int((t == 0).to_numpy().sum())} of {t.size}"); t.to_csv(OUT / f"table_{a}_{b}.csv")
    four = A[["real", "sme", "esc", "reg"]].fillna(0); ob = int(four.all(axis=1).sum()); ex = len(A) * four.mean().prod(); rng = np.random.default_rng(SEED); nl = np.array([np.logical_and.reduce([rng.permutation(four[c].to_numpy(bool)) for c in four]).sum() for _ in range(9999)])
    add("H07", "X", "A", "Meet real data, expert, escalation and named rule together", dict(k1=ob, n1=len(A), est=ob / len(A), lo=wilson(ob, len(A))[0], hi=wilson(ob, len(A))[1], stat=ex, p=(1 + (nl >= ob).sum()) / 10000), "Share. stat = number expected if the four were independent, permutation p", "Studies " + ", ".join(map(str, A.sno[four.all(axis=1)])))
    nf = A.failures.map(lambda s: 0 if s.upper() in ("", "N/A", "NONE") else sum(len(z.split()) > 1 for z in re.split(r";|\.\s", s))); d = A.assign(nf=nf, lad=(A.ladder > 0).astype(float)).dropna(subset=["multi"])
    X = sm.add_constant(pd.DataFrame(dict(multi=d.multi, real=d.lad, sme=d.sme, lw=np.log(d.words / 1000)))); m = sm.GLM(d.nf, X, family=sm.families.Poisson()).fit(cov_type="HC3"); c = np.exp(m.conf_int())
    for v, nm in (("real", "Tested on real data"), ("sme", "Expert evaluation"), ("multi", "Multi-agent")): add("H08", "S", "B", nm, dict(n=len(d), odds=np.exp(m.params[v]), odds_lo=c.loc[v, 0], odds_hi=c.loc[v, 1], p=m.pvalues[v]), "Rate ratio for reported failures (in odds), Poisson with robust errors, adjusted for length", "Failure statements split at semicolons and sentences")
    for nm, q in (("Expert evaluation, only studies that report a failure", d[d.nf > 0]), ("Expert evaluation, without ACM papers", d[~d.acm]), ("Expert evaluation, sheet before 28 Sept", d.assign(sme=d.sno.map(B.set_index("sno").sme)).dropna(subset=["sme"]))):
        X = sm.add_constant(pd.DataFrame(dict(multi=q.multi, real=q.lad, sme=q.sme, lw=np.log(q.words / 1000)))); m = sm.GLM(q.nf, X, family=sm.families.Poisson()).fit(cov_type="HC3"); c = np.exp(m.conf_int().loc["sme"])
        add("H08", "X", "X", nm, dict(n=len(q), odds=np.exp(m.params["sme"]), odds_lo=c[0], odds_hi=c[1], p=m.pvalues["sme"]), "Rate ratio, same model")
    x, y = d[d.sme == 1].nf, d[d.sme == 0].nf; add("H08", "X", "X", "Failures reported per study: expert evaluation v none", dict(k1=int(x.sum()), n1=len(x), k0=int(y.sum()), n0=len(y), est=x.mean() - y.mean(), p=stats.mannwhitneyu(x, y).pvalue), "Difference in mean, Mann-Whitney", f"Means {x.mean():.2f} and {y.mean():.2f}")
    for th, p in FAIL.items(): s = A.failures.str.contains(p, case=False, regex=True); k = int(s.sum()); add("H08", "X", "B", f"Failure theme: {th}", dict(k1=k, n1=len(A), est=k / len(A), lo=wilson(k, len(A))[0], hi=wilson(k, len(A))[1]), "Share of studies, keyword themes")
    for i, nm in ((3, "Implemented or evaluated"), (2, "Designed for"), (1, "Mentioned only"), (0, "None named")): k = int((A.reg_depth == i).sum()); add("H09", "X", "A", nm, dict(k1=k, n1=len(A), est=k / len(A), lo=wilson(k, len(A))[0], hi=wilson(k, len(A))[1]), "Deepest use of any law or standard")
    add("H09", "X", "A", "Names a law or standard: acting v advisory", two(A, "reg", "acts"), "Risk difference, Fisher"); add("H09", "X", "B", "Names a law or standard: external calls or not", two(A, "reg", "ext"), "Risk difference, Fisher")
    for nm, g in A.groupby("venue_type"): k = int(g.repro.sum()); add("H10", "X", "B", f"Code and prompts, {nm.lower()}", dict(k1=k, n1=len(g), est=k / len(g), lo=wilson(k, len(g))[0], hi=wilson(k, len(g))[1]), "Share")
    add("H10", "X", "B", "Code and prompts, open or mixed v closed models", two(A.assign(o=A.access.map({"Open": 1., "Both": 1., "Closed": 0.})), "repro", "o"), "Risk difference, Fisher")
    for nm, g in A.groupby("income"): k = len(g); add("H11", "X", "B", nm, dict(k1=k, n1=len(A), est=k / len(A), lo=wilson(k, len(A))[0], hi=wilson(k, len(A))[1]), "Share of studies by author country")
    add("H11", "X", "B", "USA among author countries", dict(k1=int(A.countries.map(lambda c: "USA" in c).sum()), n1=len(A), est=A.countries.map(lambda c: "USA" in c).mean()), "Share")
    # H12 association atlas
    W = pd.DataFrame(bins).assign(**{"Clinical team": A.clin.astype(float), "Funding stated": A.funded.astype(float), "Journal": (A.venue_type == "Journal").astype(float), "Diagnosis or treatment task": A.risk.ge(3).astype(float), "Patient-facing task": (A.use == "Patient-facing").astype(float)})
    W = W.drop(columns=["Code and prompts"]); at = []
    for a, b in combinations(W.columns, 2): d = W[[a, b]].dropna(); at.append(dict(a=a, b=b, n=len(d), phi=np.corrcoef(d[a], d[b])[0, 1], p=stats.fisher_exact(pd.crosstab(d[a], d[b]))[1]))
    at = pd.DataFrame(at); at["q"] = bh(at.p); at.sort_values("p").to_csv(OUT / "association_atlas.csv", index=False); add("H12", "X", "X", "Pairs of properties that move together", dict(k1=int((at.q < .05).sum()), n1=len(at)), "All pairs, Fisher, Benjamini-Hochberg 5%", "Full list in association_atlas.csv")
    # R: soundness signals found by text search, not a risk-of-bias rating
    d = A.dropna(subset=["multi"]); sg = [c for c in A if c.startswith("sig_")]
    for c in sg: k = int(A[c].sum()); add("R01", "S", "B", c[4:], dict(k1=k, n1=len(A), est=k / len(A), lo=wilson(k, len(A))[0], hi=wilson(k, len(A))[1]), "Share of papers with the words", "Text signal, not a risk-of-bias rating. Two human raters are still needed")
    snd = A[["sig_Confidence interval reported", "sig_Repeated runs or spread", "sig_Significance test"]].any(axis=1) & (A.nonag == 1)
    for y, o in P3.values(): add("R02", "S", "B", "Only papers with a baseline and some measure of uncertainty", two(A[snd], y), "Risk difference, Fisher", outcome=o)
    sup = A.text.map(lambda t: bool(re.search(r"outperform|superior|state-of-the-art|surpass|better than", body(t)[:3500], re.I))); add("R03", "X", "B", "Claims superiority up front: no uncertainty reported v some", two(A.assign(v=sup.astype(float), lo_=(~A[["sig_Confidence interval reported", "sig_Repeated runs or spread", "sig_Significance test"]].any(axis=1)).astype(float)), "v", "lo_"), "Risk difference, Fisher")


# ---------------------------------------------------------------- V: what can be said of the architecture without raters
COMP = {"Data and context: standard interface": lambda A: A.text.map(lambda t: bool(re.search(r"\bFHIR\b|\bHL7\b", body(t)))), "Data and context: consent checked by the system": lambda A: A.sno.isin(CONSENT),
        "Agent core: verifier or critic": lambda A: A.sno.isin(VERIFY), "Agent core: retained memory": lambda A: A.mem == 1,
        "Action gate: permission required": lambda A: A.perm == 1, "Action gate: approval before acting": lambda A: A.lvl == 1, "Human interface: escalation path": lambda A: A.esc == 1, "Human interface: expert judged outputs": lambda A: A.sme == 1,
        "Governance: rule implemented": lambda A: A.reg_depth == 3, "Governance: audit trail": lambda A: A.sno.isin(AUDIT),
        "Assurance: simulation or benchmark": lambda A: A.setting.str.contains("Simulation|Benchmark"), "Assurance: shadow mode": lambda A: pd.Series(False, A.index), "Assurance: prospective data": lambda A: A.prosp == 1, "Assurance: pilot": lambda A: A.pilot == 1}
THEME = {"Wrong or fabricated content": ("Agent core",), "Reasoning or diagnostic error": ("Agent core", "Human interface"), "Tool, retrieval or action error": ("Action gate", "Agent core"), "Coordination or propagation": (),
         "Safety, security or privacy": ("Governance wrapper", "Action gate"), "Bias": ("Assurance loop",), "Latency or cost": ()}
CHECK = {"Standard interface and consent": lambda A: COMP["Data and context: standard interface"](A) & COMP["Data and context: consent checked by the system"](A), "Outputs verified": COMP["Agent core: verifier or critic"], "Human before irreversible action": lambda A: (A.irr != 1) & (A.acts != 1) | (A.esc == 1),
         "Clinicians judged outputs and can take over": lambda A: (A.sme == 1) & (A.esc == 1), "Compliance tested in the system": lambda A: A.reg_depth == 3, "Shadow mode run, code and prompts released": lambda A: pd.Series(False, A.index)}


def architecture(A):
    for nm, f in COMP.items(): k = int(f(A).sum()); add("V01", "Q", "B", nm, dict(k1=k, n1=len(A), est=k / len(A), lo=wilson(k, len(A))[0], hi=wilson(k, len(A))[1]), "Included studies that already do this", "Sheet fields or keywords. Shadow mode: no included study completed one (text search, study 87 plans it)")
    rep = A[A.failures.str.upper().ne("N/A") & A.failures.ne("")]; th = {t: rep.failures.str.contains(FAIL[t], case=False, regex=True) for t in FAIL}; M = pd.DataFrame(th)
    for t in FAIL: add("V02", "X", "B", t, dict(k1=int(M[t].sum()), n1=len(rep), est=M[t].mean()), "Studies reporting the theme", "Component that should act: " + (", ".join(THEME[t]) or "NONE in the present design"))
    un = [t for t in FAIL if not THEME[t]]; k = int((M[un].any(axis=1)).sum()); add("V02", "X", "B", "Reports at least one failure that no component handles", dict(k1=k, n1=len(rep), est=k / len(rep), lo=wilson(k, len(rep))[0], hi=wilson(k, len(rep))[1]), "Keyword themes mapped by rule", "Shows where the design must change before it is frozen. It is not an evaluation")
    add("V02", "X", "A", "Coordination failures: multi v single, among reporters", two(rep.assign(v=M["Coordination or propagation"].astype(float)), "v"), "Risk difference, Fisher")
    for c in ("Agent core", "Action gate", "Human interface", "Governance wrapper", "Assurance loop"):
        lost = [t for t in FAIL if THEME[t] and set(THEME[t]) == {c}]; add("V07", "X", "B", f"Without {c}", dict(k1=int(M[lost].any(axis=1).sum()) if lost else 0, n1=len(rep)), "Studies whose theme loses its only component", "Rule-based first look: " + (", ".join(lost) or "no unique theme"))
    for s in (5, 10, 20, 40): add("V09", "X", "B", f"High-risk share {s}%", dict(est=100 * (s / 100 * .95 + (1 - s / 100) * .05)), "Human reviews per 100 actions if the gate finds 95% of high-risk actions and wrongly flags 5% of the rest", "Assumed error rates, change them in architecture()")
    S = pd.DataFrame({k: f(A).astype(int) for k, f in CHECK.items()}); S.assign(sno=A.sno, total=S.sum(axis=1)).to_csv(OUT / "checklist_scores.csv", index=False)
    for q in S: k = int(S[q].sum()); add("V12", "X", "B", q, dict(k1=k, n1=len(A), est=k / len(A), lo=wilson(k, len(A))[0], hi=wilson(k, len(A))[1]), "Studies meeting the checklist question")
    kg = S[["Standard interface and consent", "Outputs verified", "Human before irreversible action", "Compliance tested in the system"]].sum(axis=1); hi, lo = kg[A.ladder >= 2], kg[A.ladder == 0]; bm = stats.brunnermunzel(hi, lo)
    add("V12", "X", "B", "Known groups: prospective or pilot v no real data", dict(n=len(hi) + len(lo), est=np.mean([(a > b) + .5 * (a == b) for a in hi for b in lo]), stat=S.sum(axis=1).median(), p=bm.pvalue), "Chance that the better-tested study scores higher on the four questions that do not ask about evidence. stat = median total of six")
    for i, w in {"V03": "Coverage of unseen failures", "V04": "Agreement of the mapping", "V05": "Out-of-scope failures and decoy design", "V06": "Comparison with rival designs", "V08": "Severity of missed failures", "V10": "Relevance judged by clinicians", "V11": "Agreement on the checklist"}.items():
        add(i, "Q" if i in ("V04", "V11") else "S", "B", w, {}, "NOT RUN", {"V04": "Needs two outside raters. Forms: failure_mapping_A and _B", "V08": "Needs clinicians. Column 'Harm if missed' in the failure mapping forms", "V10": "Needs 8 to 10 clinicians. Form: clinician_rating"}.get(i, "Needs outside raters, and material from outside these papers that is not collected yet" if i != "V11" else "Needs two raters. The form is not made yet"))


def main():
    OUT.mkdir(exist_ok=True); R.clear(); A, B = included("after"), included("before")
    with ProcessPoolExecutor(WORKERS) as pool: primary(A, B, pool)
    quality(A, B); shape(A, B); rivals(A, B); spec_curve(A, B); weaknesses(A); the_map(A, B); architecture(A)
    T = pd.DataFrame(R); T["fam"] = T.id.str[0]; T["p_adj"] = np.nan
    m = (T.tier == "P") & T.p.notna(); T.loc[m, "p_adj"] = holm(T.loc[m, "p"])
    for f in "DGHR": m = (T.tier == "S") & (T.fam == f) & T.p.notna(); T.loc[m, "p_adj"] = bh(T.loc[m, "p"])
    T.sort_values(["id"], kind="stable").to_csv(OUT / "results.csv", index=False)
    log = T[T.p.notna()][["id", "tier", "label", "outcome", "name", "method", "est", "lo", "hi", "p", "p_adj"]]; log.to_csv(OUT / "test_log.csv", index=False)
    A.drop(columns=["text", "authors", "archtext", "limits", "future", "countries", "gov", "failures"]).to_csv(OUT / "study_table.csv", index=False)
    print(f"{T.id.nunique()} analyses, {len(T)} estimates, {len(log)} p-values, not run: {', '.join(T[T.method == 'NOT RUN'].id)}")
    return T


if __name__ == "__main__": main()
