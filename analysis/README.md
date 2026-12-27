# Analysis

`python verify.py` reads the tables in `results/` and computes the main numbers of the paper again: the average shares, the rank correlation, the group counts, the Fisher tests with Holm correction, and the two keyword searches. It stops with an error if a number differs. It needs pandas, NumPy, and SciPy.

| Place | What it holds |
|---|---|
| `verify.py` | The check |
| `results/study_table.csv` | One row for each study with the fields of the analysis |
| `results/results.csv` | All estimates. `D10` holds the two scores, `G01` the keyword searches |
| `results/spec_curve.csv` | The 288 versions of the main comparison |
| `results/weakness_long.csv` | Eight gaps for each study. Keep the rows where `applies` and `present` are true. `notes` and `text` mark a keyword match and do not judge what the authors meant |
| `results/excluded_records.csv` | The 59 records that were not accepted, with the reason |
| `results/test_log.csv` | All statistical comparisons that were run |
| `results/deviations.csv` | What changed from the plan, and why |
| `scripts/v3/plan_freeze.json` | Hashes of the first plan and code. This is a local record and no public registration |
| `results/PRISMA_2020_checklist.csv` | Each item of PRISMA 2020 with its place in the paper |
| `results/Supplement_Tables.xlsx` | Codebook and study summaries |
| `scripts/` | The code behind the tables and figures, to read |

**What does not run from here.** The scripts in `scripts/` also need the full texts of the papers and the working sheets of the authors. We cannot share the full texts. What was found in them is stored as yes or no in the tables. To draw the graphs yourself, use the notebook in `../notebook`.

Most results outside the planned comparison are exploratory.
