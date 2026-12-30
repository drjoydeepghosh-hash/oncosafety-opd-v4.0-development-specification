# V3.2 compared with V4.0

## Faults found in the supplied V3.2 file
| Fault | V4.0 |
|---|---|
| 50 of 111 diagnoses had no regimen | 5 of 118, each with a clear message and custom regimen |
| "Upper tract urothelial carcinoma" value broken by a line break | Fixed |
| Leftover report code wrote literal `\n` | Removed; tests check for it |
| CARG gastrointestinal/genitourinary points missed several cancers | Set per diagnosis |
| CARG counted non-chemotherapy drugs, for example in VRd | Only cytotoxic drugs count |
| Toxicities guessed from words in the regimen name | Taken from a drug database |
| Automatic staging for pancreas only | Also distal bile duct and lung |
| No height, weight, BMI, BSA or eGFR; Charlson typed as a number | Calculated; Charlson itemised |
| No installable or offline version | Added |

## Difference from the specification's description
The specification lists five quick questions. In V3.2 the equivalent fields were CARG items. V4.0 has the five questions as specified, and asks the original CARG items separately when the patient is eligible.

## Kept from V3.2
All diagnoses, and every V3.2 regimen under the same diagnosis (checked by test). Histology, biomarkers, line, setting, stage details, custom regimen, starting dose, febrile neutropenia and emetic risk, all laboratory limits, consistency warnings, both reports, copy, Word, print and clear.
