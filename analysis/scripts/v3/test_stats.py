"""Self-check: helpers against known answers, a planted effect, the false-positive rate, and the counts of the corpus. Run: python test_stats.py"""
from common import *
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.proportion import confint_proportions_2indep
import statsmodels.api as sm

rng = np.random.default_rng(1)
d = rd(31, 90, 24, 40); lo, hi = confint_proportions_2indep(31, 90, 24, 40, compare="diff", method="newcomb")
assert np.allclose([d["lo"], d["hi"]], [lo, hi], atol=1e-6)
p = rng.uniform(size=30)**3
assert np.allclose(holm(p), multipletests(p, method="holm")[1]) and np.allclose(bh(p), multipletests(p, method="fdr_bh")[1])
X = np.column_stack([np.ones(4000), rng.integers(0, 2, 4000), rng.normal(size=4000)]); y = (rng.uniform(size=4000) < expit(X @ [-.5, -1., .4])).astype(float)
assert np.allclose(firth(X, y), sm.Logit(y, X).fit(disp=0).params, atol=.01)
Xs = np.column_stack([np.ones(20), np.repeat([0, 1], 10)]).astype(float); assert np.isfinite(firth(Xs, Xs[:, 1])).all()          # complete separation still gives an answer
po, k, _ = kappa([1, 1, 0, 0], [1, 0, 0, 0]); assert abs(po - .75) < 1e-9 and abs(k - .5) < 1e-9
fake = lambda p1, p0: rd(rng.binomial(90, p1), 90, rng.binomial(40, p0), 40)["p"] < .05
fp, pw = np.mean([fake(.5, .5) for _ in range(2000)]), np.mean([fake(.2, .6) for _ in range(500)])
assert fp < .06 and pw > .95, (fp, pw)
g = pd.DataFrame(dict(multi=rng.integers(0, 2, 3000).astype(float), z=rng.integers(0, 3, 3000))); g["y"] = (rng.uniform(size=3000) < .5 - .2 * g.multi + .1 * g.z).astype(float)
assert abs(mh_rd(g, "y", "z")["est"] + .2) < .05
A, B, full = included("after"), included("before"), load("after")
assert len(A) == len(B) == 147 and len(full) == 206 and (full.reason == "Duplicate").sum() == 7
if not (HERE / "inputs" / "freeze_v3.csv").exists():
    r, q = two(A, "real"), two(B, "sme"); assert (r["k1"], r["n1"], r["k0"], r["n0"]) == (54, 90, 29, 39), r
    r = two(A, "prosp"); assert (r["k1"], r["k0"]) == (5, 10)
from extra_coding import MAINT, GAIN, EXPERTS, SCALE
ids, flat = set(A.sno), [s for v in GAIN.values() for s in v]
assert set(MAINT) | set(EXPERTS) | set(SCALE) | set(flat) <= ids and len(flat) == len(set(flat)) and all(set(v[1]) <= set("WKSVIR") for v in MAINT.values())
assert set(flat) <= set(A.sno[A.nonag == 1]) and set(EXPERTS) <= set(A.sno[A.sme == 1])                                              # a gain needs a comparison, an expert count needs an expert evaluation
print(f"All checks passed. False-positive rate {fp:.3f}, power for a planted 40-point gap {pw:.2f}")
