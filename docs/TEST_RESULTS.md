# Test results – 30 December 2026

All patients are synthetic. Browser tests ran against the production build.

| Suite | Passed | Failed |
|---|---|---|
| Unit: calculations, models, data, reports, Word files | 131 | 0 |
| V3.2 baseline (Chromium) | 7 | 0 |
| Chromium: desktop and Android sizes | 64 | 0 |
| Chromium: iPhone and iPad sizes | 62 | 0 |
| Firefox: desktop | 31 | 0 |
| WebKit (Safari engine): desktop | 30 | 0 |
| WebKit: iPhone size | 28 | 0 |

Skipped on purpose: the 118-diagnosis sweep and the keyboard test run on desktop only; reading the clipboard back and PDF page counts run in Chromium only; offline runs in Chromium and Firefox only; and a screenshot helper that is not a test.

## Covered
- Twelve clinical scenarios. Eleven are in `tests/scenarios.ts`; the custom regimen has its own tests.
- Every diagnosis with its staging and regimen list, every dropdown, the five questions, setting filter, custom regimen.
- Missing and invalid values, out-of-date reports, Clear All Data, refresh, no storage, no outside request.
- Copy, Word download, print, offline, no sideways scrolling, touch-target size.
- Reports for every regimen in every indication (942 combinations): no broken text, no percentage in the patient sheet.
- 22 Word files: valid structure, then rendered in LibreOffice. Clinician reports are 2 pages and patient sheets 1 page. A sample was inspected by eye.

## Faults found by testing and fixed
- A ticked risk factor could be missing from the report when the regimen had no note for it.
- The CrCl <30 warning could be dropped from the risk list.
- Clot symptoms were missing from the urgent list for lenalidomide regimens; pregnancy advice was missing.
- Full-dose FOLFIRINOX data was labelled "same regimen" for mFOLFIRINOX.
- Offline start failed on servers that send a `Vary` header.
- Printing used the phone table layout.

## Not verified
- A physical iPhone, iPad or Android device. Phone results come from emulated screen sizes.
- Offline use in Safari. The WebKit test tool does not support it.
- Microsoft Word itself, on desktop or iPhone, and pasting into Word, Google Docs or a hospital system.
- Microsoft Edge and Google Chrome as shipped (tests used Chromium).
- A live HTTPS deployment.
- Clinical validity.
