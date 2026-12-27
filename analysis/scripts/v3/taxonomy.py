"""The taxonomy, one figure (fig_taxonomy): a tree that opens downwards through three bands.
Counts come from the sheet at run time. The layer below, with every value, goes to taxonomy_values.csv for the supplement."""
from diagrams import *
from extra_coding import AUDIT, EXPERTS, GAIN, MAINT, SCALE, VERIFY

LAST = "Maintenance After Deployment"


def tree_of(A):
    N = len(A); M = {q: v for q, v in MAINT.items() if q in set(A.sno)}; part = lambda k: sum(k in v[1] for v in M.values()); depth = lambda d: sum(v[0] == d for v in M.values())
    has = lambda col, p: int(A[col].str.contains(p, case=False, regex=True).sum()); s = lambda c: int((A[c] == 1).sum()); m = lambda *k: has("modality", "|".join(MODAL[x] for x in k))
    fr = lambda names: int(A.gov.map(lambda g: bool(set(g) & names)).sum()); fail = lambda *t: int(A.failures.str.contains("|".join(FAIL[x] for x in t), case=False, regex=True).sum()); txt = lambda p: int(A.text.map(lambda t: bool(re.search(p, body(t)))).sum())
    top = lambda c, n: f"{n} groups, largest " + " ".join(f"{k.lower().replace('&', 'and')} ({v})" for k, v in A[c].value_counts().head(1).items()); rd_ = lambda *k: int(A.ready.isin(k).sum())
    return [("Clinical Context and Data", [
        ("Clinical Application", [("Clinical domain", top("domain", 10)), ("Healthcare task", top("task", 8)), ("Kind of use", "clinical, administrative or both")]),
        ("Input and Data Modality", [("Text and structured clinical data", m("Clinical text", "Structured records")), ("Visual data", m("Imaging and video")), ("Physiological and acoustic data", m("Signals and sensors", "Audio and speech")), ("Patient-reported data", m("Patient-reported")), ("Molecular and external data", m("Genomic and omics", "Web data"))])]),
        ("Agentic System Design and Autonomy", [
        ("Model Foundation", [("GPT family used", has("model", FAMILY["GPT"])), ("Model size stated", has("size", r"\d\s*(?:B\b|billion)")), ("Open model used", int(A.access.isin(["Open", "Both"]).sum()))]),
        ("Agent Organization", [("Single-agent", int((A.arch == "Single").sum())), ("Multi-agent", int((A.arch == "Multi").sum())), ("Both compared", int((A.arch == "Both").sum())), ("Agent roles", None), ("Manager-led coordination", int((A.subtype == "Manager with workers").sum()))]),
        ("Agentic Capabilities", [("Planning", s("plan")), ("Memory", s("mem")), ("Reflection", s("refl")), ("API interaction", s("api")), ("External systems", s("ext"))]),
        ("Enabling Technologies", [("Retrieval and grounding", has("tech", TECH["Retrieval"])), ("Reasoning and planning", has("tech", TECH["Chain of thought or ReAct"])), ("Agent orchestration", has("tech", TECH["Agent framework"])), ("Knowledge graphs", has("tech", TECH["Knowledge graph"])), ("Learning and adaptation", has("tech", TECH["Fine-tuning or RL"]))]),
        ("Autonomy and Action", [("Advisory only", int((A.lvl == 0).sum())), ("Approval required", int((A.lvl == 1).sum())), ("Bounded action", int((A.lvl == 2).sum())), ("Autonomous action", int((A.lvl == 3).sum())), ("System permissions", s("perm"))])]),
        ("Evaluation, Failure and Safety", [
        ("Evaluation Design", [("Real patient data", s("real")), ("Benchmark or simulation", has("setting", "Benchmark|Simulation")), ("Prospective data", s("prosp")), ("Public data", s("public")), ("Evaluation metrics", None)]),
        ("Human and Comparative Evidence", [("Expert evaluation", s("sme")), ("Non-agentic baseline", s("nonag")), ("Agentic baseline", s("agentic"))]),
        ("Failure Modes", [("Model and reasoning", fail("Wrong or fabricated content", "Reasoning or diagnostic error")), ("Tool, retrieval and action", fail("Tool, retrieval or action error")), ("Agent coordination", fail("Coordination or propagation")), ("Safety, security and privacy", fail("Safety, security or privacy")), ("Cost and latency", fail("Latency or cost"))]),
        ("Safety Mechanisms", [("Human escalation", s("esc")), ("Verification or critic", len(VERIFY & set(A.sno))), ("Audit trail", len(AUDIT & set(A.sno))), ("Risk management", None)])]),
        ("Clinical Translation and Governance", [
        ("Clinical Readiness", [("Concept or prototype", rd_("Concept / Framework", "Prototype")), ("Benchmark or simulation", rd_("Benchmark Evaluation", "Simulation")), ("Retrospective clinical", rd_("Retrospective Clinical Evaluation")), ("Pilot study", rd_("Pilot Study"))]),
        ("Healthcare Integration", [("Clinical-system integration", None), ("FHIR or HL7 mentioned", txt(r"\bFHIR\b|\bHL7\b")), ("External connectivity", s("ext"))]),
        ("Governance and Regulation", [("Privacy and data protection", fr({"HIPAA", "GDPR", "National privacy law"})), ("AI governance", fr({"EU AI Act", "NIST AI RMF", "ISO/IEC", "WHO", "Other AI ethics guidance"})), ("Device regulation", fr({"FDA", "Other device regulators"})), ("Ethics review", fr({"IRB / ethics committee", "Declaration of Helsinki"}))]),
        ("Reproducibility", [("Code available", s("code")), ("Dataset available", s("public")), ("Prompts available", s("prompts")), ("Code and prompts", s("repro"))])]),
        (LAST, [("Monitoring and Response", [("Performance or drift", part("W")), ("Incident handling", part("I"))]), ("Updating", [("Knowledge or guidelines", part("K")), ("Model or software", part("S"))]), ("Change Control", [("Versions and changes", part("V")), ("Retirement", part("R"))]),
        ("Attention Given", [("Part built or measured", depth(2)), ("Need named only", depth(1)), ("No passage found", N - len(M))])])]


COL = dict(root=("#A9D8D8", "#DDF1F0", "#1F5560"), dom=("#9DC3E6", "#EDF4FB", "#D6E6F6", "#1F4E79"), dim=("#C9B8E8", "#E8DFF6", "#4B3B78"), att=("#B5DCC8", "#E3F2EA", "#2C5F4B"))

BAND = dict(dom=("Agentic Healthcare Domains", "#9DC3E6", "#F1F7FC", "#1F4E79", "#DCE9F7"), dim=("Healthcare Agentic Dimensions", "#C9B8E8", "#F8F5FC", "#4B3B78", "#E8DFF6"), att=("Clinical and LLM-Based\nAgentic System Attributes", "#B5DCC8", "#F2F9F5", "#2C5F4B", "#DFF0E7"))
LN = "#5B6B8C"


def nice(s): return " ".join(w if k and w in ("or", "of", "after") else "-".join(p[:1].upper() + p[1:] for p in w.split("-")) for k, w in enumerate(s.replace(" and ", " & ").split()))


def split(s): return re.findall(r"[^\s-]+-?", s)  # a line may also break after a hyphen


def longest(c, s, size): return max(c.text_size(w, size, False)[0] for w in split(s))


def fold(c, s, w, size):
    """Wrap to the width w, also after hyphens."""
    L = [""]
    for k in split(s):
        q = L[-1] + ("" if L[-1][-1:] in ("", "-") else " ") + k
        if L[-1] and c.text_size(q, size, False)[0] > w: L.append(k)
        else: L[-1] = q
    return "\n".join(L)


def fork(c, x0, y0, bus, ends, y1):
    """One parent opens into its children: down, along one shared line, and down again with round turns."""
    for x in ends: c.line([(x0, y0), (x, y1)] if abs(x - x0) < .5 else [(x0, y0), (x0, bus), (x, bus), (x, y1)], LN, lw=.8, r=5)


def survey_box(c, x, n):
    """Top of the tree."""
    c.box(x - 72, 2, 144, 50, "", "#EFFAF9", r=6); c.box(x - 72, 2, 144, 16, "Survey Domain", "#A9D8D8", size=11.6, bold=True, color="#1F5560", r=5); c.box(x - 66, 20.5, 132, 28.5, f"LLM-Based Agentic AI\nin Healthcare (n = {n})", "#DDF1F0", size=11, color="#1F5560", r=4)


def band(c, W, y, h, key, size=13): name, head, body_, col, _ = BAND[key]; c.side(2, y, W - 4, h, 44, name, head, body_, col, size=size, r=8)


def overview(A, p=44, first=0):
    """Every level is a band with its name at 90 degrees on the left, and the tree opens downwards through the bands. No legend is needed.
    Neighbouring branches sit at two heights (one up, one down), so each block may be almost two columns wide and the letters stay large on the page."""
    tree = tree_of(A); N = len(A); isn = lambda v: isinstance(v, (int, np.integer)); fd, fa = 11.4, 11; lh = fa * 1.14; hw = p - 4; W = 0; cols = []; note = lambda nm, v: str(v) if isn(v) else {"Clinical domain": "10 groups", "Healthcare task": "8 groups", "Kind of use": "3 kinds"}.get(nm, "")
    for b, (dom, dims) in enumerate(tree):
        for dim, att in dims: cols.append((b, dim, att, 51 + hw + p * len(cols) + 3 * b))
    W = cols[-1][3] + hw + 5; c = Canvas(1000, 400, "probe"); txt = [[(fold(c, nice(nm), 2 * hw - 10, fa), note(nm, v)) for nm, v in att] for _, _, att, _ in cols]; wd = lambda t, bold=False: c.text_size(t, fa, bold)[0]; beside = lambda q: bool(q[1]) and wd(q[0].split("\n")[-1]) + wd(q[1], True) + 4 <= 2 * hw - 9; size = lambda q: lh * (q[0].count("\n") + 1 + (bool(q[1]) and not beside(q))) + 4; stack = lambda q: sum(map(size, q)) + 5 * (len(q) - 1)
    y1, h1, hd = 60, 68, 41; y2 = y1 + h1 + 5; h2 = 18 + 2 * hd + 8 + 7; y3 = y2 + h2 + 5; low = [(k + first) % 2 for k in range(len(cols))]; up = {k: y3 + 13 for k in range(len(cols)) if not low[k]}; end = {k: up[k] + stack(txt[k]) for k in up}  # upper branches first, a lower branch starts below its two neighbours
    top = {**up, **{k: max(end[q] for q in (k - 1, k + 1) if q in end) + 13 for k in range(len(cols)) if low[k]}}; H = max(top[k] + stack(txt[k]) for k in top) + 9; h3 = H - y3; plt.close(c.fig); c = Canvas(W, H + 2, "fig_taxonomy"); rows_ = []; [band(c, W, y, h, q) for y, h, q in ((y1, h1, "dom"), (y2, h2, "dim"), (y3, h3, "att"))]
    cen = [np.mean([q[3] for q in cols if q[0] == b]) for b in range(len(tree))]; root = (W + 45) / 2; survey_box(c, root, N); fork(c, root, 52, y1 + 10, cen, y1 + 21)
    for b, (dom, _) in enumerate(tree):
        c.box(cen[b] - 58, y1 + 21, 116, 38, fold(c, nice(dom), 108, 12), BAND["dom"][4], size=12, color=BAND["dom"][3], r=5, z=4)
        for k, q in enumerate(cols):
            if q[0] == b: fork(c, cen[b], y1 + 59, y2 + 9, [q[3]], y2 + 18 + low[k] * (hd + 8))
    for k, ((b, dim, att, x), T) in enumerate(zip(cols, txt)):
        yd = y2 + 18 + low[k] * (hd + 8); c.box(x - hw, yd, 2 * hw, hd, fold(c, nice(dim), 2 * hw - 3, fd), BAND["dim"][4], size=fd, color=BAND["dim"][3], r=5, z=4, check=False); y = top[k]; bus = y - 6; rail = x - hw + 1.8; w = 2 * hw - 7
        for (nm, v), (lb, nt) in zip(att, T):
            h_ = size((lb, nt)); c.line([(x, yd + hd), (x, bus), (rail, bus), (rail, y + h_ / 2), (rail + 5.2, y + h_ / 2)], LN, lw=.65, r=3.5)
            c.box(rail + 5.2, y, w, h_, "", BAND["att"][4], r=4.5); h = lh * (lb.count("\n") + 1); y0 = y + 2; L = lb.split("\n"); xb = rail + 5.2; a_, b_ = wd(L[-1]), wd(nt, True) if nt else 0; near = beside((lb, nt)); x0 = xb + (w - a_ - b_ - 3.5) / 2
            for r_, t in enumerate(L):
                last = near and r_ == len(L) - 1; c.box(x0 - 3 if last else xb, y0 + r_ * lh, a_ + 6 if last else w, lh, t, "none", size=fa, color=BAND["att"][3], check=False)
            if nt: c.box(x0 + a_ + .5 if near else xb, y0 + (h - lh if near else h), b_ + 6 if near else w, lh, nt, "none", size=fa, bold=True, color=BAND["att"][3], check=False)
            rows_.append(dict(branch=tree[b][0], dimension=dim, attribute=nm, studies=v if isn(v) else None, note="" if isn(v) else v or "defined in the text, not counted")); y += h_ + 5
    c.save(); print(f"  figure {W:.0f} x {H + 2:.0f}, smallest letters on a rotated page (550 x 370 pt): {fa * min(550 / W, 370 / (H + 2)):.1f} pt"); pd.DataFrame(rows_).to_csv(OUT / "taxonomy_counts.csv", index=False)


def values_of(A):
    """The layer below the attributes: the values that the sheet really holds, with their counts."""
    N = len(A); has = lambda col, p: int(A[col].str.contains(p, case=False, regex=True).sum()); s = lambda c, v=1: int((A[c] == v).sum()); vc = lambda c, ren={}: [(ren.get(k, k).replace(" & ", " and "), int(v)) for k, v in A[c].value_counts().items()]; tok = lambda *k: [(n, has("modality", re.escape(t))) for n, t in k]; down = lambda L: sorted(L, key=lambda t: -t[1])
    fr = lambda *k: [(n, int(A.gov.map(lambda g: t in g).sum())) for n, t in k]; M = {q: v for q, v in MAINT.items() if q in set(A.sno)}; mp = lambda k: [("Built, measured or specified", sum(k in v[1] and v[0] == 2 for v in M.values())), ("Only named", sum(k in v[1] and v[0] == 1 for v in M.values()))]; act = pd.Series([str(rows("after")[q][29]) for q in A.sno])
    band = [(0, 10, "Under 10B"), (10, 30, "10B to 30B"), (30, 70, "30B to 70B"), (70, 100, "70B to 100B"), (100, 1e9, "100B or more")]; found = [[float(x) for x in re.findall(r"(\d+(?:\.\d+)?)\s*(?:B\b|[Bb]illion)", t)] for t in A["size"]]
    ag = pd.cut(A.n_agents, [0, 1, 3, 6, 999], labels=["One", "2 to 3", "4 to 6", "7 or more"]); g = {k: len(v) for k, v in GAIN.items()}; ex = A[A.sme == 1].sno.map(EXPERTS); un = pd.Series([SCALE[q][0] for q in A.sno if q in SCALE]).value_counts(); ab = A[["plan", "mem", "refl", "api", "ext"]].fillna(0).sum(axis=1)
    return [("Clinical Context and Data", [
        ("Clinical Application", [("Healthcare task", vc("task")), ("Clinical domain", vc("domain", {"General & Multi-specialty Medicine": "General medicine", "Health Informatics & Administration": "Informatics and administration", "Medical Imaging & Radiology": "Imaging and radiology", "Mental & Behavioural Health": "Mental and behavioral health", "Neurology & Dementia": "Neurology and dementia", "Chronic & Preventive Care": "Chronic and preventive care", "Critical & Emergency Care": "Critical and emergency care", "Rare Diseases & Genetics": "Rare diseases and genetics", "Other Specialties": "Other specialties"})), ("Kind of use", [("Clinical", int((act == "Clinical").sum())), ("Administrative", int((act == "Administrative").sum())), ("Both", int(act.str.contains(",").sum()))])]),
        ("Input and Data Modality", [("Text and records", tok(("Clinical text", "Clinical Text"), ("Structured EHR", "Structured EHR"), ("Laboratory", "Laboratory"), ("Tables", "Tabular"), ("EHR notes", "EHR Clinical Notes"), ("Medication", "Medication"))), ("Visual", tok(("Medical imaging", "Medical Imaging"), ("Video", "Video"), ("Digital pathology", "Digital Pathology"))),
            ("Signals and sound", tok(("Audio", "Audio"), ("Speech", "Speech"), ("Vital signs", "Vital"), ("Wearables", "Wearable"), ("Physiological signals", "Physiological"), ("Waveforms", "Waveform"), ("Medical devices", "Medical Device"))), ("Patient, web and gene", tok(("Patient-reported", "Patient-Reported"), ("Web", "Web"), ("Genomic", "Genomic")))])]),
        ("Agentic System Design and Autonomy", [
        ("Model Foundation", [("Model family", down([(k, has("model", p)) for k, p in FAMILY.items()])), ("Access", vc("access", {"Both": "Open and closed"})), ("Stated size", [(n, sum(any(l <= x < h for x in f) for f in found)) for l, h, n in band])]),
        ("Agent Organization", [("Architecture", vc("arch", {"Multi": "Multi-agent", "Single": "Single-agent", "Both": "Both compared"})), ("Number of agents", [(k, int(v)) for k, v in ag.value_counts(sort=False).items()]), ("Way of cooperating", [(k, v) for k, v in vc("subtype") if k != "Single agent"])]),
        ("Agentic Capabilities", [("Ability", [("External systems", s("ext")), ("API use", s("api")), ("Memory", s("mem")), ("Planning", s("plan")), ("Reflection", s("refl"))]), ("How many of the five", [(("None", "One", "Two", "Three", "Four", "All five")[k], int((ab == k).sum())) for k in range(5, -1, -1)])]),
        ("Enabling Technologies", [("Technology", down([(k, has("tech", p)) for k, p in TECH.items()]))]),
        ("Autonomy and Action", [("Action level", [(n, s("lvl", i)) for i, n in enumerate(("Advisory only", "Approval required", "Bounded action", "Autonomous action"))]), ("What it may touch", [("System permissions", s("perm")), ("Irreversible actions", s("irr"))])])]),
        ("Evaluation, Failure and Safety", [
        ("Evaluation Design", [("Setting", [(k.capitalize(), has("setting", k)) for k in ("Real World", "Simulation", "Benchmark", "Conceptual")]), ("Timing of data", [(k, s("design", k)) for k in ("Retrospective", "Prospective", "Both")]), ("Counted in", [({"P": "Patients or records", "Q": "Questions or tasks", "U": "People who used it", "R": "Simulated runs", "I": "Images or signals"}[k], int(v)) for k, v in un.items()]),
            ("Rigor signals", down([(re.sub(" (reported|measured|discussed)", "", k), int(A["sig_" + k].sum())) for k in SIGNAL]))]),
        ("Human and Comparative Evidence", [("Experts who judged", [(n, int(((ex >= l) & (ex <= h)).sum())) for n, l, h in (("One", 1, 1), ("2 to 3", 2, 3), ("4 to 5", 4, 5), ("6 to 10", 6, 10), ("11 or more", 11, 999))] + [("Number not clear", int(ex.isna().sum()))]), ("Compared with", [("Non-agentic system", s("nonag")), ("Other agents", s("agentic"))]), ("Claimed result", [("Agent better", g["W"]), ("Mixed or equal", g["M"]), ("Agent worse", g["L"]), ("Not stated", s("nonag") - g["W"] - g["M"] - g["L"])])]),
        ("Failure Modes", [("Reported failure", down([(k, has("failures", p)) for k, p in FAIL.items()]))]),
        ("Safety Mechanisms", [("Mechanism", [("Path to a human", s("esc")), ("Verifier or critic", len(VERIFY & set(A.sno))), ("Audit trail", len(AUDIT & set(A.sno)))])])]),
        ("Clinical Translation and Governance", [
        ("Clinical Readiness", [("Stage reached", [(n, s("ready", k)) for n, k in (("Concept", "Concept / Framework"), ("Prototype", "Prototype"), ("Benchmark", "Benchmark Evaluation"), ("Simulation", "Simulation"), ("Retrospective clinical", "Retrospective Clinical Evaluation"), ("Pilot", "Pilot Study"))])]),
        ("Healthcare Integration", [("Link to clinical systems", [("External connectivity", s("ext")), ("FHIR or HL7 mentioned", int(A.text.map(lambda t: bool(re.search(r"\bFHIR\b|\bHL7\b", body(t)))).sum()))])]),
        ("Governance and Regulation", [("Privacy law", fr(("HIPAA", "HIPAA"), ("GDPR", "GDPR"), ("National privacy law", "National privacy law"))), ("AI governance", fr(("EU AI Act", "EU AI Act"), ("WHO", "WHO"), ("ISO/IEC", "ISO/IEC"), ("Other AI ethics", "Other AI ethics guidance"), ("NIST AI RMF", "NIST AI RMF"))), ("Device regulation", fr(("FDA", "FDA"), ("Other regulators", "Other device regulators"))), ("Research ethics", fr(("Ethics committee", "IRB / ethics committee"), ("Declaration of Helsinki", "Declaration of Helsinki"), ("Reporting guidelines", "Reporting guidelines")))]),
        ("Reproducibility", [("Shared", [("Dataset", s("public")), ("Prompts", s("prompts")), ("Code", s("code")), ("Code and prompts", s("repro"))])])]),
        (LAST, [("Monitoring and Response", [("Performance or drift", mp("W")), ("Incident handling", mp("I"))]), ("Updating", [("Knowledge or guidelines", mp("K")), ("Model or software", mp("S"))]), ("Change Control", [("Versions and changes", mp("V")), ("Retirement", mp("R"))]),
        ("Attention Given", [("Depth", [("No passage found", N - len(M)), ("Need named only", sum(v[0] == 1 for v in M.values())), ("Part built or measured", sum(v[0] == 2 for v in M.values()))])])])]


def main():
    A = included("after"); OUT.mkdir(exist_ok=True); overview(A)
    pd.DataFrame([dict(branch=d, dimension=k, attribute=a, value=n, studies=v) for d, dims in values_of(A) for k, atts in dims for a, vals in atts for n, v in vals]).to_csv(OUT / "taxonomy_values.csv", index=False)  # the layer below the figure, for the supplement
    print("Taxonomy written: one figure.")


if __name__ == "__main__": main()
