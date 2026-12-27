"""The lotus of the introduction (fig_lotus): an overview in three layers, read from the heart outwards.
Heart = the included studies, three inner petals = the groups with the studies that have at least one part of them, nine outer petals = the parts, each with its number and share of studies.
Petals lie on top of each other as in a flower. An overlap of two petals has no meaning, and colour shows only the group. Every pair of parts goes to lotus_overlaps.csv for the supplement.
Counts come from the sheet at run time."""
from itertools import combinations

from diagrams import *

W, H, OX, OY = 504, 292, 252, 243  # canvas and heart
GROUPS = [("What They\nCan Do", "#F4C6CF", "#FCEBEE", "#A8485C", -57), ("How They\nAre Tested", "#D3C4E3", "#F1EBF6", "#6F548C", 0), ("What Keeps\nThem Safe", "#BFD5F0", "#E9F1FB", "#46699E", 57)]  # name, fill of the group, fill of its parts, outline and numbers, angle
STEP = 21.6  # degrees between neighbouring outer petals


def petal(phi, half, R, lo=0., n=90, p=1.8):
    """Pointed petal along phi degrees from upright, half points wide on each side, R points long, from the share lo of its length to the tip. A larger p moves the widest place towards the tip."""
    s = np.linspace(lo, 1, n); w = half * np.sin(np.pi * s ** p) ** 1.08; o = np.radians(phi); a, b = np.array([np.sin(o), -np.cos(o)]), np.array([np.cos(o), np.sin(o)])
    return np.array([OX, OY]) + np.vstack([np.outer(s * R, a) - np.outer(w, b), (np.outer(s * R, a) + np.outer(w, b))[::-1]])


def parts(A):
    s = lambda q: A[q] == 1
    return [("Memory", s("mem")), ("Planning", s("plan")), ("Tools\nand API", s("api")), ("Real Patient\nData", s("real")), ("Expert\nReview", s("sme")), ("Prospective\nData", s("prosp")), ("Path to\na Human", s("esc")), ("Named\nRule", s("reg")), ("Maintenance", A.sno.isin(MAINT))]


def write(c, phi, r, inside, front, lines, z):
    """Upright centred lines (text, size, colour) around the point r on the axis of a petal, checked to stay inside it and clear of the petals in front."""
    o = np.radians(phi); x, y = OX + r * np.sin(o), OY - r * np.cos(o); hs = [1.12 * q for _, q, _ in lines]; y -= sum(hs) / 2; hit = lambda Q, X: MPath(np.vstack([Q, Q[:1]])).contains_points(X)
    for (t, q, col), h in zip(lines, hs):
        w = c.text_size(t, q, True)[0] / 2
        X = [(x + i * w, y + j * h) for i in (-1, 1) for j in (.15, .85)]
        if not hit(inside, X).all() or any(hit(Q, X).any() for Q in front): print("CHECK text crosses an edge:", t)
        c.label(x, y + h / 2, t, 0, q, True, color=col, z=z); y += h


def main():
    A = included("after"); N = len(A); c = Canvas(W, H, "fig_lotus"); P = [(nm, has.to_numpy(bool), GROUPS[i // 3], STEP * (i - 4)) for i, (nm, has) in enumerate(parts(A))]; dark = "#1F2933"
    for i in sorted(range(9), key=lambda i: -abs(i - 4)):
        nm, has, g, phi = P[i]; z = 3 - .3 * abs(i - 4) + (.1 if i > 4 else 0); c.poly(petal(phi, 35, 239), g[2], g[3], lw=.9, z=z)
    for i, (nm, has, g, phi) in enumerate(P): d = np.sign(phi); write(c, phi + 1.7 * d, 168, petal(phi, 35, 239), [petal(phi - STEP * d, 35, 239)] if d else [], [(t, 8.8, dark) for t in nm.split("\n")] + [(str(has.sum()), 13, g[3]), (f"{100 * has.mean():.0f}%", 8.6, g[3])], 6)
    total = {g[0]: np.any([p[1] for p in P if p[2] is g], axis=0) for g in GROUPS}  # studies with at least one part of the group
    for k, g in enumerate((GROUPS[0], GROUPS[2], GROUPS[1])): c.poly(petal(g[4], 43, 133, p=1.35), g[1], g[3], lw=.9, z=7 + .2 * k); write(c, g[4] * 1.04, 86, petal(g[4], 43, 133, p=1.35), [], [(t, 9.4, dark) for t in g[0].split("\n")] + [(str(total[g[0]].sum()), 12.5, g[3]), (f"{100 * total[g[0]].mean():.0f}%", 8.6, g[3])], 8)
    q = np.linspace(0, 2 * np.pi, 160); disc = lambda x, y, r: np.c_[x + r * np.cos(q), y + r * np.sin(q)]; c.poly(disc(OX, OY, 45), "#FFFFFF", "#4D4D4D", lw=.9, z=9)
    [c.label(OX, OY - 17 + 11 * k, t, 0, 9.2, True, color=dark, z=10) for k, t in enumerate(("LLM-Based", "Agents in", "Healthcare"))]; c.label(OX, OY + 21, f"{N} studies", 0, 8.4, color="#4D4D4D", z=10); c.save()
    flat = lambda t: t.replace("\n", " "); pd.DataFrame([(f"{flat(a[0])} + {flat(b[0])}", int((a[1] & b[1]).sum())) for a, b in combinations(P, 2)], columns=["parts", "studies with both"]).to_csv(OUT / "lotus_overlaps.csv", index=False)
    print("Groups, at least one part:", {flat(k): (int(v.sum()), round(100 * v.mean())) for k, v in total.items()})
    print("Lotus written:", {flat(p[0]): (int(p[1].sum()), round(100 * p[1].mean())) for p in P})


if __name__ == "__main__": main()
