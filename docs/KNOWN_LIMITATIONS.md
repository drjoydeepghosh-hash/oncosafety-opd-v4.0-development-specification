# Known limitations

## Check before clinical use
1. **Regimen doses need sign-off.** Of 584 dose lines, 172 were found in a cited PubMed abstract, 24 say "per protocol", and the rest are reference schedules not confirmed from a source. Use `regimen-dose-review.csv`.
2. **Drug toxicity lists and safety notes are qualitative.** 33 of the 54 safety modules cite a publication. The other 21 rest on recognised prescribing-information warnings, with no citation attached. They need clinician review against current labels.
3. **No clinical validation.** Passing software tests does not show that the app improves or is safe for care.

## Published rates
- 143 of 279 regimens have at least one stored rate. For the others the report says none is stored.
- Values were checked against PubMed abstracts. Three records use full text. Abstracts often leave out grade, attribution, dose or follow-up; the report says so when that happens.
- A rate appears only when the patient's cancer matches the trial population. Settings can still differ, and the note says when they do.
- Related data (another schedule or a similar regimen) is labelled "related data".

## Models
- **CARG:** age 65 or over, solid tumours, new cytotoxic chemotherapy. Not used for chemoradiotherapy, or for immunotherapy or targeted therapy alone.
- **CARG-BC:** early breast cancer only. A later review prints 2 points for stage II–III; the app uses the 3 points in the original paper.
- **Cisplatin kidney injury:** risk is given only at scores 0, 3.5 and 8.5, the values published in the abstract.
- **CRASH** is switched off. Its regimen toxicity table could not be verified. No substitute is shown.
- None of these was developed in India.

## Staging
Stage groups are calculated only for exocrine pancreas (AJCC 8), distal bile duct (AJCC 8) and lung (TNM 9). For every other cancer the clinician selects the stage. T, N and M lists for other sites are generic and may include categories that do not apply.

## Diagnoses with no curated regimen
Hepatoblastoma (adult), other pleural malignancy, high-grade meningioma, retinoblastoma (adult), and "Other malignancy". Use a custom regimen.

## Other
- Adults only (18 or over). No dose calculation or prescribing.
- No drug-interaction database.
- Patient sheets are in English only.
- eGFR (CKD-EPI) and CrCl (Cockcroft–Gault, actual weight) can differ. In obesity or low muscle mass both can mislead.
