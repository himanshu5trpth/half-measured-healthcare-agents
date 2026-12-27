"""Data layer and statistics helpers. Nothing here writes to the source sheets.

load("after")  = current sheet, load("before") = sheet before the 28 Sept 2026 verification pass.
If inputs/freeze_v3.csv exists (sno + any columns named as below), its values replace the coded fields.
"""
import json, re, sys
from collections import Counter
from functools import lru_cache
from pathlib import Path

import numpy as np
import openpyxl
import pandas as pd
from scipy import stats

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT, FIG, PACK = HERE / "results", HERE / "figures", HERE / "human_coding"
SHEETS = {"after": ROOT / "Agentic_Healthcare_Papers.xlsx",
          "before": ROOT / "Agentic_Healthcare_Papers.backup-2026-09-28.xlsx"}
SEED = 20261225
sys.path.insert(0, str(ROOT / "Analysis"))
from governance_coding import CODES as GOV, REGULATORY  # the existing manual coding of frameworks
Z = stats.norm.ppf(.975)

# ---------------------------------------------------------------- coding rules (fixed before results)
TASK = {"Diagnosis & Decision Support": "Diagnosis", "Patient Engagement & Support": "Patient engagement",
        "Medical QA, Reasoning & Education": "Medical QA", "Workflow, Administration & Governance": "Workflow",
        "Risk Prediction & Monitoring": "Risk prediction", "Documentation, Extraction & Coding": "Documentation",
        "Treatment & Medication Planning": "Treatment", "Clinical Research & Data Analysis": "Research"}
USE = {"Diagnosis": "Clinical decision", "Treatment": "Clinical decision", "Risk prediction": "Clinical decision",
       "Patient engagement": "Patient-facing", "Medical QA": "Knowledge and workflow", "Workflow": "Knowledge and workflow",
       "Documentation": "Knowledge and workflow", "Research": "Knowledge and workflow"}
DOM4 = {"General & Multi-specialty Medicine": "General", "Mental & Behavioural Health": "Mental and neuro",
        "Neurology & Dementia": "Mental and neuro", "Oncology": "Hospital specialties",
        "Medical Imaging & Radiology": "Hospital specialties", "Critical & Emergency Care": "Hospital specialties",
        "Rare Diseases & Genetics": "Hospital specialties", "Chronic & Preventive Care": "Other",
        "Health Informatics & Administration": "Other", "Other Specialties": "Other"}
MODAL = {"Clinical text": r"Clinical Text|EHR Clinical Notes", "Structured records": r"Structured EHR|Tabular|Laboratory|Medication",
         "Imaging and video": r"Medical Imaging|Digital Pathology|Video", "Signals and sensors": r"Vital|Waveform|Physiological|Wearable|Medical Device",
         "Audio and speech": r"Audio|Speech", "Patient-reported": r"Patient-Reported", "Genomic and omics": r"Genomic|Omics", "Web data": r"Web"}
TECH = {"Retrieval": r"\brag\b|retriev", "Knowledge graph": r"knowledge graph|\bkg\b|ontolog", "Tool or function calling": r"tool|function call|\bapi\b",
        "MCP": r"\bmcp\b|model context protocol", "Fine-tuning or RL": r"fine-?tun|reinforcement|\brl\b|lora|dpo|ppo",
        "Debate or consensus": r"debate|consensus|voting", "Chain of thought or ReAct": r"chain[- ]of[- ]thought|\bcot\b|react",
        "Agent framework": r"langchain|langgraph|autogen|crewai|camel|n8n|\badk\b|metagpt"}
FAMILY = {"GPT": r"\bgpt(?!-oss)|chatgpt|openai o1|\bo1\b", "Llama": r"llama|med42|vicuna", "Gemini or PaLM": r"gemini|palm", "Qwen": r"qwen",
          "Claude": r"claude", "DeepSeek": r"deepseek", "Mistral": r"mistral|mixtral", "Gemma or MedGemma": r"gemma", "GPT-OSS": r"gpt-?oss"}
FAIL = {"Wrong or fabricated content": r"hallucinat|inaccura|incorrect|fabricat|factual",
        "Reasoning or diagnostic error": r"reasoning|misdiagnos|diagnostic error|misclassif",
        "Tool, retrieval or action error": r"\btool|retriev|action|execution|\bapi\b|parsing|format",
        "Coordination or propagation": r"consensus|propagat|conflict|disagree|coordinat|debate|agents? (fail|misroute)|routing",
        "Safety, security or privacy": r"safety|unsafe|harm|injection|leak|attack|privacy|jailbreak",
        "Bias": r"\bbias", "Latency or cost": r"latency|\bcost|slow|time-?out|computational"}
# weakness -> (what the authors would have to say about it)
ACK = {"No real patient data": r"real[- ]world|real (patient|clinical)|clinical (data|validation|deployment|setting|practice|environment)|synthetic|simulated|simulation|vignette|benchmark",
       "No expert evaluation": r"clinician|physician|expert|human (evaluat|review|validat|rater|judg)|user stud|llm[- ]as[- ]a?[- ]?judge|specialist",
       "No prospective data": r"prospective|clinical trial|randomi[sz]ed|deployment|deploy(ed)? in|pilot|live (clinical|hospital|environment)|real[- ]time clinical|real[- ]world (validation|clinical|evaluation|testing|deployment|trial)",
       "No non-agentic baseline": r"baseline|compar(e|ed|ison|ative|ing)|ablation|head[- ]to[- ]head|benchmark(ing)? against",
       "No agentic baseline": r"(other|existing|alternative|competing) (agent|multi|framework|system|method)|compar(e|ed|ison|ative|ing)|baseline|head[- ]to[- ]head",
       "Acts without escalation": r"escalat|human[- ]in[- ]the[- ]loop|oversight|supervis|human (approval|review|control)|clinician (approval|control|review)",
       "No regulation or standard named": r"privacy|regulat|hipaa|gdpr|complian|governance|ethic|\bfda\b|legal|certif",
       "Code or prompts not released": r"reproducib|open[- ]sourc|release|code (is|will|avail)|proprietary|closed[- ](source|model|weight)|publicly avail"}
SIGNAL = {"Ablation reported": r"\bablation", "Confidence interval reported": r"95 ?% ?ci|confidence interval|\bCI[:,] ?\d",
          "Repeated runs or spread": r"standard deviation|\bSD\b|± ?\d|random seeds?|(three|five|ten|multiple|\d+) (independent |repeated )?(runs|trials)|repeated (runs|experiments)",
          "Significance test": r"p ?[<=] ?0?\.\d|p-value|wilcoxon|mcnemar|t-test|mann[- ]whitney|chi-squared?|fisher.s exact",
          "Cost or latency measured": r"latency|(token|api|inference|computational) (cost|usage)|cost per|inference time|runtime|seconds per",
          "Data leakage discussed": r"data (leakage|contamination)|test[- ]set (leakage|contamination)|training data contamination|memori[sz]ation"}
CLIN = (r"[A-Z][\w'’.-]+(?: [A-Z][\w'’.-]+){0,4} Hospitals?\b[ ,]|Medical (?:Center|Centre|School|College|University|Sciences)\b|(?<!American )(?:School|College|Faculty|Department|Division|Dept\.?) of (?:Clinical |General |Internal |Emergency )?"
        r"(?:Medicine|Surgery|Radiology|Neurology|Neurosurgery|Psychiatry|Oncology|Nursing|Pharmacy|Cardiology|Pathology|Paediatrics|Pediatrics|Anesthesi|Obstetric|Ophthalm|Dermatolog|Rehabilitation)|"
        r"Mayo Clinic|Cleveland Clinic|Health System\b|Cancer Center|Cancer Centre|\bM\.?D\.?, |, M\.?D\.?\b|NHS (?:Foundation )?Trust")
CAP = ["plan", "mem", "refl", "api", "ext", "acts", "ismulti"]
ASR = ["real", "sme", "prosp", "esc", "reg", "nonag", "code"]
INCOME_LM = {"India", "Pakistan", "Morocco", "Tunisia", "Vietnam", "Ukraine"}  # lower-middle income, World Bank grouping as remembered; confirm
UPPER_M = {"Brazil", "China", "Thailand", "Turkiye"}


@lru_cache
def texts():
    return {int(k): v["text"] for k, v in json.loads((ROOT / "Analysis" / "paper_texts.json").read_text(encoding="utf-8")).items() if v and v.get("text")}


def body(t):
    """Paper text without the reference list."""
    m = [x.start() for x in re.finditer(r"\n\s*(?:\d+\.? )?R\s?(?:eferences|EFERENCES|EFERENCES AND NOTES)\b", t)]
    return t[:m[-1]] if m and m[-1] > .4 * len(t) else t


def limits_part(t):
    """Sentences around explicit limitation language, used as the generous check for acknowledgement."""
    b = body(t)
    return " ".join(b[max(0, m.start() - 150):m.end() + 1500] for m in re.finditer(r"(?i)\blimitations?\b|future (work|research|studies|direction)", b))


def norm_name(x):
    return re.sub(r"[^a-z ]", "", x.strip().lower()).strip()


def clusters(D):
    names = {r.sno: {n for n in map(norm_name, re.split(r";|,|&| and ", str(r.authors))) if len(n) > 5 and " " in n} for r in D.itertuples()}
    parent = {s: s for s in names}
    def find(a):
        while parent[a] != a: a = parent[a]
        return a
    owner = {}
    for s, ns in names.items():
        for n in sorted(ns):
            if n in owner: parent[find(s)] = find(owner[n])
            else: owner[n] = s
    return D.sno.map(find)


@lru_cache
def rows(version):
    out = {}
    for r in openpyxl.load_workbook(SHEETS[version], read_only=True, data_only=True).worksheets[0].iter_rows(min_row=3, values_only=True):
        try: s = int(float(r[0]))
        except (TypeError, ValueError): continue
        out[s] = r
    return out


def agent_count(txt):
    words = dict(zip("two three four five six seven eight nine ten eleven twelve thirteen".split(), range(2, 14)))
    m = re.search(r"(\d+)(?:\s+(?:[\w\-/]+\s+){0,5}?)(?:agents?|agent roles|components|modules)", txt, re.I)
    if m and 1 < int(m[1]) < 100: return int(m[1])
    m = re.search(r"\b(" + "|".join(words) + r")\b", txt, re.I)
    return words[m[1].lower()] if m else np.nan


@lru_cache
def load(version="after"):
    status = {s: str(r[52]) for s, r in rows("after").items() if r[52] in ("Included", "Excluded")}
    dt = pd.read_csv(ROOT / "Analysis" / "domain_task_coding.csv").set_index("S. No.").to_dict("index")
    T, D = texts(), []
    yes = lambda v: True if str(v).strip() == "Yes" else False if str(v).strip() == "No" else np.nan
    for s, r in rows(version).items():
        if s not in status: continue
        c = lambda i: "" if r[i] is None else str(r[i]).strip()
        lvl = c(27)[:1]; t = T.get(s, ""); b = body(t); front = b[:6000] + " " + t[-6000:]
        ctry = {{"United Kingdom": "UK", "Republic of Korea": "South Korea", "United Arab Emirates": "UAE"}.get(x.strip(), x.strip()) for x in c(11).split("/") if x.strip()}
        venue = c(4); src = c(7)
        d = dict(sno=s, status=status[s], reason=str(rows("after")[s][53] or "").split(":")[0], title=c(1), authors=c(2), year=int(float(r[3])), venue=venue, source=src,
                 country=c(11), countries=ctry, funded=c(12).upper() not in ("", "N/A"), model=c(14), size=c(15),
                 access=c(16) if c(16) in ("Open", "Closed", "Both") else "Not stated",
                 arch=c(17) if c(17) in ("Multi", "Single", "Both") else None, n_agents=1 if c(17) == "Single" else agent_count(c(18)),
                 plan=yes(r[19]), mem=yes(r[20]), refl=yes(r[21]), api=yes(r[22]), tech=c(23), modality=c(24), lvl=int(lvl) if lvl in "0123" and lvl else np.nan,
                 ext=yes(r[28]), clinical_action="Clinical" in c(29), perm=yes(r[30]), irr=yes(r[31]), esc=yes(r[32]), public=yes(r[34]), setting=c(36), design=c(37),
                 sme=yes(r[38]), nonag=yes(r[40]), agentic=yes(r[41]), failures=c(42), ready=c(44), code=yes(r[45]), prompts=yes(r[46]), limits=c(49), future=c(50), archtext=c(18) + " " + c(23) + " " + c(25),
                 task=TASK[dt[s]["Task Category"]] if s in dt else None, domain=dt[s]["Domain Category"] if s in dt else None,
                 gov=GOV.get(s, {}), text=t, words=len(re.findall(r"\w+", b)),
                 clin=bool(re.search(CLIN, front)), limsec=bool(re.search(r"(?m)^\s*(?:[\d.]+\s*|[IVX]+\.\s*)?(?:Strengths and )?Limitations?\b", b)))
        for k, p in SIGNAL.items(): d["sig_" + k] = bool(re.search(p, b, re.I if k != "Confidence interval reported" else 0) or (k == "Confidence interval reported" and re.search("confidence interval", b, re.I)))
        D.append(d)
    D = pd.DataFrame(D)
    f = HERE / "inputs" / "freeze_v3.csv"
    if version == "after" and f.exists():
        v3 = pd.read_csv(f).set_index("sno")
        for col in v3.columns.intersection(D.columns): D[col] = D.sno.map(v3[col]).where(D.sno.isin(v3.index), D[col])
        print("Using frozen human coding:", f)
    # derived fields
    D["real"] = D.setting.str.contains("Real World").astype(float)                      # blank counts as no, as in the plan and the draft
    D["real_raw"] = D.real.where(~D.setting.isin(["", "None", "N/A"]))
    D["prosp_raw"] = D.design.map({"Prospective": 1., "Both": 1., "Retrospective": 0.})
    D["prosp"] = D.prosp_raw.fillna(0.)
    D["pilot"] = (D.ready == "Pilot Study").astype(float)
    for c in ("plan mem refl api ext perm irr esc public sme nonag agentic code prompts".split()): D[c] = D[c].astype(float)
    D["acm"] = (D.source == "ACM Digital Library")
    D["acts"] = np.where(D.lvl.isna(), np.nan, (D.lvl >= 2)); D["multi"] = D.arch.map({"Multi": 1., "Single": 0.})
    D["reg"] = D.gov.map(lambda g: float(bool(set(g) & REGULATORY)))
    order = {"E": 3, "D": 2, "M": 1}
    D["reg_depth"] = D.gov.map(lambda g: max([order[v] for k, v in g.items() if k in REGULATORY], default=0))
    D["repro"] = ((D.code == 1) & (D.prompts == 1)).astype(float)
    D["use"] = D.task.map(USE); D["dom4"] = D.domain.map(DOM4)
    v = D.venue.str.lower()
    D["venue_type"] = np.where(v.str.contains("arxiv|medrxiv|preprint") | D.source.str.lower().isin(["arxiv", "medrxiv"]), "Preprint",
                       np.where(v.str.contains(r"proceedings of the acm on (?:human|interactive)|journal|transactions|letters|access|nature|npj|cureus|parkinsonism|acta |advances in|translational|science china"), "Journal", "Conference"))
    D["ladder"] = np.select([D.pilot == 1, D.prosp == 1, D.real == 1], [3, 2, 1], 0)
    D["realism"] = D.real.fillna(0) + D.sme.fillna(0) + D.prosp
    D["data4"] = np.select([D.real != 1, D.prosp == 1, D.public == 1], ["Synthetic, simulated or examination", "Prospective or live", "Public real records"], "Local real records")
    risk = D.task.map({"Workflow": 1, "Documentation": 1, "Research": 1, "Medical QA": 1, "Patient engagement": 2, "Risk prediction": 2, "Diagnosis": 3, "Treatment": 3})
    D["risk"] = np.where((D.acts == 1) & D.clinical_action & (risk >= 2), 4, risk)
    D["applies_real"] = D.task.isin(["Diagnosis", "Treatment", "Risk prediction", "Patient engagement", "Documentation"])
    D["applies_prosp"] = D.task.isin(["Diagnosis", "Treatment", "Risk prediction", "Patient engagement"])
    D["income"] = D.countries.map(lambda c: "Includes lower-middle income" if c & INCOME_LM else "Includes upper-middle income" if c & UPPER_M else "High income only")
    a = D.archtext.str.lower()
    D["subtype"] = np.where(D.arch == "Single", "Single agent", np.where(~D.arch.isin(["Multi", "Both"]), None,
                    np.select([a.str.contains(r"debate|consensus|voting|disagree|peer-to-peer|argument"), a.str.contains(r"orchestrat|supervisor|coordinator|manager|director|hierarch|central|planner|controller|router|host "),
                               a.str.contains(r"sequen|pipeline|stage|chain|then ")], ["Debate or consensus", "Manager with workers", "Fixed pipeline"], "Role-based, other")))
    D["cluster"] = clusters(D)
    D["ismulti"] = D.arch.isin(["Multi", "Both"]).astype(float)
    D["capability"] = D[CAP].fillna(0).sum(axis=1); D["assurance"] = D[ASR].fillna(0).sum(axis=1)
    return D


def included(version="after"): return load(version).query("status=='Included'").reset_index(drop=True)


# ---------------------------------------------------------------- statistics
def wilson(k, n):
    if n == 0: return np.nan, np.nan
    p, d = k / n, 1 + Z**2 / n
    h = Z * np.sqrt(p * (1 - p) / n + Z**2 / (4 * n * n)) / d
    m = (p + Z**2 / (2 * n)) / d
    return max(0., m - h), min(1., m + h)


def rd(k1, n1, k0, n0):
    """Risk difference with Newcombe interval, ratio, and Fisher exact p."""
    p1, p0 = k1 / n1, k0 / n0
    (l1, u1), (l0, u0) = wilson(k1, n1), wilson(k0, n0)
    d = p1 - p0
    return dict(k1=int(k1), n1=int(n1), k0=int(k0), n0=int(n0), est=d, lo=d - np.hypot(p1 - l1, u0 - p0), hi=d + np.hypot(u1 - p1, p0 - l0),
                ratio=p1 / p0 if p0 else np.nan, p=stats.fisher_exact([[k1, n1 - k1], [k0, n0 - k0]])[1])


def two(D, y, a="multi"):
    x = D[[a, y]].dropna().astype(float); g1, g0 = x[x[a] == 1][y], x[x[a] == 0][y]
    return rd(g1.sum(), len(g1), g0.sum(), len(g0))


def holm(p):
    p = np.asarray(p, float); o = np.argsort(p); m = len(p); a = np.empty(m)
    a[o] = np.minimum(1, np.maximum.accumulate((m - np.arange(m)) * p[o])); return a


def bh(p):
    p = np.asarray(p, float); o = np.argsort(p)[::-1]; m = len(p); a = np.empty(m)
    a[o] = np.minimum.accumulate(p[o] * m / np.arange(m, 0, -1)); return np.minimum(a, 1)


def expit(x): return 1 / (1 + np.exp(-np.clip(x, -35, 35)))


def firth(X, y, flic=True):
    """Firth logistic regression; flic re-estimates the intercept so mean prediction equals the observed share."""
    b = np.zeros(X.shape[1])
    for _ in range(60):
        p = expit(X @ b); w = p * (1 - p)
        inv = np.linalg.pinv((X.T * w) @ X); h = w * np.einsum("ij,jk,ik->i", X, inv, X)
        s = inv @ (X.T @ (y - p + h * (.5 - p))); m = np.abs(s).max(); b = b + s * min(1, 3 / max(m, 1e-12))
        if m < 1e-6: break
    if flic:
        off = X[:, 1:] @ b[1:]
        for _ in range(50):
            p = expit(b[0] + off); st = (y - p).sum() / max((p * (1 - p)).sum(), 1e-9); b[0] += np.clip(st, -2, 2)
            if abs(st) < 1e-8: break
    return b


def design(D, cov, a="multi"):
    """Intercept, exposure, then dummies for the listed covariates."""
    X = [np.ones(len(D)), D[a].to_numpy(float)]
    for c in cov:
        v = D[c]
        if v.dtype == bool or set(pd.unique(v.dropna())) <= {0., 1., 0, 1}: X.append(v.fillna(0).to_numpy(float))
        else:
            for l in sorted(pd.unique(v.dropna()), key=str)[1:]: X.append((v == l).to_numpy(float))
    return np.column_stack(X)


def std_rd(X, y):
    b = firth(X, y); X1, X0 = X.copy(), X.copy(); X1[:, 1], X0[:, 1] = 1, 0
    return expit(X1 @ b).mean() - expit(X0 @ b).mean(), np.exp(b[1])


def adjusted(D, y, cov, B=2000, seed=SEED):
    """Standardised risk difference and conditional odds ratio; percentile interval from resampling author clusters."""
    d = D[["multi", y, "cluster"] + cov].dropna(subset=["multi", y]); X, Y = design(d, cov), d[y].to_numpy(float)
    est, orr = std_rd(X, Y); rng = np.random.default_rng(seed)
    idx = [np.flatnonzero(d.cluster.to_numpy() == c) for c in pd.unique(d.cluster)]; out = []
    for _ in range(B):
        i = np.concatenate([idx[j] for j in rng.integers(0, len(idx), len(idx))])
        if 0 < X[i, 1].sum() < len(i) and 0 < Y[i].sum() < len(i): out.append(std_rd(X[i], Y[i]))
    o = np.array(out); lo, hi = np.percentile(o[:, 0], [2.5, 97.5]); ol, oh = np.percentile(o[:, 1], [2.5, 97.5])
    return dict(n=len(d), est=est, lo=lo, hi=hi, odds=orr, odds_lo=ol, odds_hi=oh)


def mh_rd(D, y, strat, a="multi"):
    """Mantel-Haenszel risk difference (Greenland-Robins variance)."""
    num = den = var = 0; used = 0
    for _, g in D[[a, y, strat]].dropna().groupby(strat):
        g1, g0 = g[g[a] == 1][y].astype(float), g[g[a] == 0][y].astype(float); n1, n0 = len(g1), len(g0)
        if not n1 or not n0: continue
        n, k1, k0 = n1 + n0, g1.sum(), g0.sum(); w = n1 * n0 / n; used += n
        num += w * (k1 / n1 - k0 / n0); den += w; var += (k1 * (n1 - k1) * n0**3 + k0 * (n0 - k0) * n1**3) / (n1 * n0 * n * n)
    e, se = num / den, np.sqrt(var) / den
    return dict(n=used, est=e, lo=e - Z * se, hi=e + Z * se)


def kappa(x, y):
    x, y = list(map(str, x)), list(map(str, y)); L = sorted(set(x) | set(y)); n = len(x)
    po = np.mean([a == b for a, b in zip(x, y)]); cx, cy = Counter(x), Counter(y); pe = sum(cx[l] * cy[l] for l in L) / n**2
    q = [(cx[l] + cy[l]) / (2 * n) for l in L]; pg = sum(v * (1 - v) for v in q) / max(len(L) - 1, 1)
    return po, (po - pe) / (1 - pe) if pe < 1 else 1., (po - pg) / (1 - pg)
