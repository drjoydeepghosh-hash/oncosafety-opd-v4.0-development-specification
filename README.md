# OncoSafety OPD 4.0

> [!WARNING]
> **Do not use the regimen doses for patient care until they have been signed off.** Only 172 of the 584 dose lines were confirmed in a published abstract. The rest are unconfirmed reference schedules or say "per protocol". A pharmacist or oncologist must check every dose against the local protocol, using [docs/regimen-dose-review.csv](docs/regimen-dose-review.csv). See also [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).

Decision support for treatment toxicity in the oncology outpatient clinic. It runs in the browser on Windows, macOS, iPhone, iPad and Android, and works offline once installed.

It supports a clinician's decision and does not make one. It is not a certified medical device and has not been clinically validated.

## Use it now
This repository holds the source. `npm install`, `npm run build` and `npm run build:single` create the `dist` and `dist-single` folders named below.

- **On a computer, without a server:** open `dist-single/OncoSafety_OPD_v4.0.html`. It cannot be installed on a phone.
- **On phones, or to install it:** put the `dist` folder on an HTTPS host. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/IPHONE_INSTALL.md](docs/IPHONE_INSTALL.md).

## What it does
1. You enter the cancer, regimen, age and sex (required), plus whatever else you have.
2. **Generate Assessment** shows a clinician report and a patient counselling sheet in the same screen.
3. Each report can be copied, downloaded as Word (.docx) or printed on A4.

The clinician report keeps three kinds of information apart and never combines them:
| Layer | Content |
|---|---|
| A | Validated patient-level scores: CARG, CARG-BC, cisplatin kidney injury, Khorana VTE |
| B | Published trial rates for the regimen, with population, grade, comparator and PMID |
| C | Patient risk factors, as words only |

When no overall toxicity model applies, the report says so and gives no percentage.

## Contents
118 diagnoses, 279 regimens, 162 drugs, 54 drug-safety modules, 409 published rates from PubMed-indexed papers.

## Privacy
Entries stay in the memory of the open tab. Nothing is stored or sent, and a content-security policy blocks connections to other sites. Refreshing or closing the page erases everything. Copied text and downloaded files are outside the app; treat them as patient records.

## Documents
| File | Content |
|---|---|
| [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) | Read before clinical use |
| [docs/CALCULATION_VALIDATION.md](docs/CALCULATION_VALIDATION.md) | Each formula, its source, and how it was checked |
| [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) | What was tested, and what was not |
| [docs/V32_COMPARISON.md](docs/V32_COMPARISON.md) | V3.2 faults found, and what changed |
| [docs/regimen-dose-review.csv](docs/regimen-dose-review.csv) | Every dose, for pharmacist sign-off |

## For developers
```
npm install
npm run dev            # local development
npm run build          # production PWA in dist/
npm run build:single   # one-file version in dist-single/
npm run test:unit      # calculations, data, reports, Word files
npm run test:baseline  # characterises the V3.2 file
npm run build && npm run test:e2e                              # Chromium
npx playwright install && PW_ENGINES=chromium,firefox,webkit npm run test:e2e
```
| Folder | Content |
|---|---|
| `data/` | Clinical databases as plain text (`|` separated). Edit these, then run `npm run data`, which rejects broken references |
| `src/engine/` | Calculators, models, risk factors. No screen code |
| `src/report/` | One report structure that feeds screen, clipboard, print and Word |
| `src/ui/` | Interface |
| `tests/` | Unit, browser and V3.2 baseline tests. All patients are synthetic |

To add a rate, add a line to `data/evidence.psv` with its PMID and an entry in `data/publications.json`. The build stops if the PMID, regimen or population is unknown.
