# Clinical calculation validation

Software verification only: it shows that the code matches the cited source. It is not clinical validation. Tests are in `tests/unit/calc.test.ts` and `tests/unit/models.test.ts`.

| Calculation | Source | How it was checked |
|---|---|---|
| BMI | kg/m² | Hand-worked value |
| BSA | Mosteller, PMID 3657876 | 180 cm, 80 kg = 2.00 m² |
| eGFR | CKD-EPI 2021, PMID 34554658 | Hand-worked from the published equation, both sexes, at and on both sides of the creatinine knot |
| CrCl | Cockcroft–Gault, PMID 1244564 | 40 y, 72 kg, creatinine 1.0: 100 (men), 85 (women) |
| CrCl for CARG | Jelliffe, as given in PMID 11207037 | Three hand-worked values |
| Unit conversions | Creatinine ÷88.4, bilirubin ÷17.1, Mg ×2.43, Ca ×4.008, g/L ÷10 | 11 conversions, including lakh/µL platelets |
| Charlson | 1987 weights, PMID 3558716 (table in PMID 33033568) | Every weight, all exclusive pairs, maximum 33 |
| CARG | PMID 21810685, 27185838 | Every item alone, both sides of the age, Hb and CrCl limits, bands, maximum 23, seven exclusions, missing items |
| CARG-BC | PMID 33444080 | Minimum, maximum 24, Hb limit, bands, exclusions |
| Cisplatin kidney injury | PMID 29320311 | Both sides of each age, dose and albumin limit; anchors only |
| Khorana | PMID 18216292 | Site groups, both sides of each limit, bands |
| Pancreas stage, AJCC 8 | PMID 40507371 | Every T/N/M cell |
| Distal bile duct stage, AJCC 8 | PMID 29510611 | Every T/N/M cell |
| Lung stage, TNM 9 | PMID 40663374 | All 35 M0 cells, and M1 |

## Not checked
- The papers' own worked patient examples; none was found in the sources available. Expected values were worked by hand from the published formula or table.
- Results against another commercial or hospital calculator.

## Missing data
A calculation with a missing input gives no result. A score with a missing or "Unknown" item is shown as incomplete, with the items still needed.

## Published rates
All 634 stored numbers were compared with the PubMed abstract by script. 621 matched. The other 13 come from two trials, ECHELON-1 and RATIFY, and were checked in the full text.
