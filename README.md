# The Half-Measured Healthcare Agent

**Capability is not assurance.** A systematic review and open dataset of 147 studies of LLM-based healthcare agents.

[Explore the website](https://himanshu5trpth.github.io/half-measured-healthcare-agents/) · [Dataset on Hugging Face](https://huggingface.co/datasets/himanshu5trpth/half-measured-healthcare-agents) · [Download the study table](dataset/healthcare_agents_147.xlsx)

![Reference architecture from the review](images/architecture.png)

## What is The Half-Measured Healthcare Agent?

The Half-Measured Healthcare Agent is a systematic review and open-data release on AI agents in healthcare that are built on large language models. It asks what these agents can do, how they were tested, and what safeguards and maintenance arrangements the studies report.

The review screened 206 records and included 147 studies from 2024 through September 2026: 81 conference papers, 52 journal articles, and 14 preprints. The paper introduces a reference architecture, a blueprint teams can adapt to their own systems, and a 15-item readiness checklist. This repository contains the study data, screening records, codebook, statistical results, analysis code, figure notebook, and website.

**At a glance**

| Item | Detail |
|---|---|
| Design | Systematic review and open data release |
| Included studies | 147 |
| Records screened | 206 (59 not accepted) |
| Coverage | 2024 through September 2026 |
| Study table | 147 rows and 81 columns |
| Screening log | 206 records with decisions and reasons |
| Codebook | 135 entries |
| Estimates | 553 results with intervals and methods |
| Formats | CSV, XLSX, JSON, Jupyter notebook, Python |
| Licenses | Code: Apache 2.0; data, texts, and figures: CC BY 4.0 |
| Patient data | None |

## What the review found

**Capability is not assurance.** The headline percentages are unweighted mean shares of three selected items in each category, not overall capability, testing, or safety scores.

- Across 147 studies, the unweighted mean share reported was 71% for the three selected abilities, 40% for the three selected testing forms, and 25% for the three selected safeguards.
- Ability led testing in 684 of 700 ways to choose three of seven abilities against three of six testing forms. In 16 choices it tied or fell behind.
- Of 45 studies of agents that act, 24 described no route to a person who decides. Only one described a route and also had prospective data. A described route is not a tested route.
- More reported ability did not clearly track more testing or assurance (Spearman rank correlation 0.12, 95% interval −0.04 to 0.27). The analysis is exploratory and not causal.
- Maintenance is thinnest: six studies built, measured, or specified a part, 23 named the need, and in 118 the review found no mention.
- The review found no study that completed a shadow test, where the agent works beside staff and nobody acts on it.

### Figures from the paper

**Reported capability, testing and safeguards**

![Capability and assurance](images/capability_assurance.png)

**Who can intervene when an agent acts?**

![Human oversight](images/oversight.png)

**Maintenance after deployment**

![Maintenance](images/maintenance.png)

## What is in this repository?

| Folder | What it holds | License |
|---|---|---|
| [`dataset/`](dataset/) | The 147 studies, all 206 records with the reason for each decision, the codebook, the results, and the numbers behind the figures. Start with the [study table](dataset/healthcare_agents_147.xlsx), [CSV](dataset/healthcare_agents_147.csv), [JSON](website/data/studies.json), [codebook](website/data/fields.json), [all 206 records](dataset/healthcare_agents_all_206_records.xlsx), or [statistical results](dataset/statistical_results.xlsx). | CC BY 4.0 |
| [`notebook/`](notebook/) | A Jupyter notebook that draws 22 graphs of the paper again. Open [Graphs_of_the_paper.ipynb](notebook/Graphs_of_the_paper.ipynb). | Code: Apache 2.0; data: CC BY 4.0 |
| [`analysis/`](analysis/) | The scripts and result tables of the analysis, and a script that checks the main numbers: [verify.py](analysis/verify.py). | Code: Apache 2.0; tables: CC BY 4.0 |
| [`website/`](website/) | The website with the demo, the blueprint, the graphs, and the study table. | Code: Apache 2.0; texts, data, and figures: CC BY 4.0 |

The [dataset guide](dataset/README.md) explains each file. The [codebook](website/data/fields.json) defines every column.

## Quick start

**Look at the data.** Open [dataset/healthcare_agents_147.xlsx](dataset/healthcare_agents_147.xlsx).

**Check the main numbers.** Needs Python 3.10 or newer.

```bash
pip install pandas numpy scipy
python analysis/verify.py
```

**Draw the graphs again.**

```bash
cd notebook
pip install -r requirements.txt
jupyter lab Graphs_of_the_paper.ipynb
```

**Run the website on your computer.** Needs Node 24.

```bash
cd website/site
npm ci
npm run sync
npm run dev
```

## Use this resource in an evidence synthesis

This release is designed to be checked, not quoted from memory.

- Cite the paper and dataset, and state the version or date you used.
- Use the 147-study table and the codebook. State which columns and rules produced a count.
- Report denominators, such as “24 of 45.” Do not turn “not reported” into “absent.”
- Do not describe the 71/40/25 shares as overall capability, testing, or safety scores.
- For programs, start with [website/data/studies.json](website/data/studies.json); for field definitions, use [website/data/fields.json](website/data/fields.json).

## Questions researchers ask

**How many studies does the review include?** It screened 206 records and included 147 studies: 81 conference papers, 52 journal articles, and 14 preprints.

**What are the 71%, 40%, and 25% figures?** They are unweighted mean shares for three selected abilities, three selected testing forms, and three selected safeguards. They are not overall capability, testing, or safety scores.

**Does “not reported” mean the system lacks the feature?** No. It means the review found no evidence for the item in the paper. The system may still have the feature.

**What are the main limitations?** Two authors searched eight sources and resolved inclusion by discussion; there is no agreement statistic, and some entries may be wrong. Scopus, Web of Science, and Embase were not searched. The data record what papers report.

**Does the dataset contain patient data?** No. It describes published papers and preprints. The website demo uses illustrative cases and outputs written in advance.

**How should I cite it?** Use the citation under [How to cite this work](#how-to-cite-this-work) and include the dataset version or access date.

## Read with care

- *Not reported* means the review found no evidence in the paper. The system may still have the part. An empty cell means not stated or not applicable.
- The data show what papers report. A difference between groups is not a cause.
- The review did not search Scopus, Web of Science, or Embase. Two authors searched eight sources and settled inclusion by discussion; there is no agreement statistic. Some entries can be wrong.
- The ACM Digital Library supplies most studies from 2024, so trends over the years need care.
- This is not medical advice, a ranking, or a certificate.
- The demo shows illustrative cases with outputs written in advance. No patient data are in this repository.

## How to cite this work

If you use the paper, data, code, or figures, please cite:

> Himanshu Tripathi, Sagar Neupane, Taye Akinrele, Joseph Boadi, Sudip Mittal, Subash Neupane, and Shahram Rahimi. The Half-Measured Healthcare Agent. 2026. Manuscript. Dataset: https://huggingface.co/datasets/himanshu5trpth/half-measured-healthcare-agents. Code: https://github.com/himanshu5trpth/half-measured-healthcare-agents.

## License and credit

Code is under the [Apache License 2.0](LICENSE). Data, texts, and figures are under [CC BY 4.0](LICENSE-DATA). You may use both, including in products, if you name the source. The papers of the 147 studies belong to their authors and publishers. We share our notes and links, not the papers.

## Acknowledgments

We thank the [Predictive Analytics and Technology Integration (PATENT) Laboratory](https://sites.ua.edu/patent/) at The University of Alabama.
