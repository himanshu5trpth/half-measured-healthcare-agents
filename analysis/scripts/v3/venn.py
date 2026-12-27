"""Which studies have which of five parts: real patient data, can act, expert review, a named rule, maintenance. Every study is counted once.
Table only (venn_regions.csv and sheet S13). The figure of the paper is the lotus in lotus.py."""
from itertools import product
from common import *
from extra_coding import MAINT

SETS = [("real", "Real Patient Data"), ("sme", "Expert Review"), ("gov", "Named Rule"), ("maint", "Maintenance"), ("acts", "Can Act")]


def regions(A):
    F = pd.DataFrame(dict(sno=A.sno, real=A.real == 1, acts=A.acts == 1, sme=A.sme == 1, gov=A.reg == 1, maint=A.sno.isin(MAINT))); return {k: sorted(F.sno[(F[[s[0] for s in SETS]] == list(k)).all(axis=1)]) for k in product([False, True], repeat=5)}


def table(A):
    """One row for each region with the numbers of its papers."""
    return pd.DataFrame([{**{s[1]: "yes" if q else "" for s, q in zip(SETS, k)}, "parts": sum(k), "studies": len(v), "paper numbers": ", ".join(map(str, v))} for k, v in regions(A).items()]).sort_values(["parts", "studies"], ascending=False)


if __name__ == "__main__":
    A = included("after"); T = table(A); assert T.studies.sum() == len(A); T.to_csv(OUT / "venn_regions.csv", index=False); print("Overlap table written. Studies by number of parts:", T.groupby("parts").studies.sum().to_dict())
