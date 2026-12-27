"""Checks behind the story of the paper, added on 26 December 2026 while the blueprint was made. Exploratory: they were thought of after the data were known.
S01 share of the three parts that each study has, for doing, testing and safety, and the gap between them (whole teams are drawn again 5,000 times).
S02 the eight regions of the Venn diagram of the three groups.   S03 is there any study with benchmark data and prospective data?
S05 the gap between doing and testing for each way to pick three of seven abilities and three of six forms of testing.
S04 which parts of the proposed architecture the five studies that meet the whole bar already have (word and code counts, not a judgement of quality)."""
from itertools import combinations, product

from analysis import COMP
from common import *
from extra_coding import MAINT

A = included("after"); N = len(A); A["maint"] = A.sno.isin(MAINT).astype(float); rng = np.random.default_rng(SEED); out = []
PARTS = {"do": ["mem", "plan", "api"], "tested": ["real", "sme", "prosp"], "safe": ["esc", "reg", "maint"]}
S = pd.DataFrame({k: (A[v] == 1).mean(axis=1) for k, v in PARTS.items()}); S["cluster"] = A.cluster; S["acm"] = A.acm; S["do - tested"], S["do - safe"] = S.do - S.tested, S.do - S.safe; COLS = ["do", "tested", "safe", "do - tested", "do - safe"]


def interval(Q, B=5000):
    g = Q.groupby("cluster")[COLS].agg(["sum", "size"]); s = np.stack([g[c]["sum"].to_numpy() for c in COLS], 1); n = g[COLS[0]]["size"].to_numpy(); i = rng.integers(0, len(n), (B, len(n))); return np.percentile(s[i].sum(1) / n[i].sum(1)[:, None], [2.5, 97.5], axis=0)


for lab, Q in (("all", S), ("without ACM papers", S[~S.acm])):
    lo, hi = interval(Q); out += [("S01", f"{c}, {lab}", len(Q), Q[c].mean(), a, b) for c, a, b in zip(COLS, lo, hi)]
for c in ("tested", "safe"): d = S.do - S[c]; out += [("S01", f"studies that do more than {c}", N, (d > 1e-9).sum(), None, None), ("S01", f"studies equal on do and {c}", N, (d.abs() < 1e-9).sum(), None, None), ("S01", f"studies that do less than {c}", N, (d < -1e-9).sum(), None, None)]
G = {k: (A[v] == 1).any(axis=1) for k, v in PARTS.items()}; tot = 0
for k in product([True, False], repeat=3): m = np.all([G[q] == x for q, x in zip(PARTS, k)], axis=0); tot += m.sum(); out.append(("S02", " + ".join(q for q, x in zip(PARTS, k) if x) or "none", N, m.sum(), None, None)); print(out[-1][1], int(m.sum()), A.sno[m].tolist() if m.sum() < 5 else "")
assert tot == N
bench = A.setting.str.contains("Benchmark", case=False); both = bench & (A.prosp == 1); out += [("S03", "benchmark data", N, bench.sum(), None, None), ("S03", "prospective data", N, (A.prosp == 1).sum(), None, None), ("S03", "both", N, both.sum(), None, None)]
FIVE = A[(A.real == 1) & (A.sme == 1) & (A.esc == 1) & (A.reg == 1)]; W = pd.DataFrame({k: np.asarray(f(A), dtype=float) for k, f in COMP.items()}).assign(sno=A.sno, Maintenance=A.maint).set_index("sno").loc[FIVE.sno]; W.T.astype(int).to_csv(OUT / "five_full_bar_studies.csv")
half = lambda pool: [(A[list(c)] == 1).mean(axis=1).mean() for c in combinations(pool, 3)]; gap = np.array([x - y for x in half(["plan", "mem", "refl", "api", "ext", "acts", "ismulti"]) for y in half(["real", "sme", "prosp", "pilot", "nonag", "agentic"])])
out += [("S05", f"{len(gap)} choices of parts, median gap (lowest to highest)", N, float(np.median(gap)), gap.min(), gap.max()), ("S05", "choices with a gap above zero", len(gap), int((gap > 0).sum()), None, None)]
print(W.T.astype(int).to_string()); T = pd.DataFrame(out, columns=["id", "name", "n", "value", "lo", "hi"]); T.to_csv(OUT / "story_checks.csv", index=False); print(T.round(3).to_string())
