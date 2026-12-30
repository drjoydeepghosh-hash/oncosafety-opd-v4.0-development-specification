// Exports every regimen dose for pharmacist / protocol sign-off.
import { readFileSync, writeFileSync } from 'node:fs'; const j = (f) => JSON.parse(readFileSync(new URL(`../src/data/generated/${f}.json`, import.meta.url)));
const D = j('drugs'), X = Object.fromEntries(j('diagnoses').map((d) => [d.id, d.name])); const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const rows = [['Regimen', 'Cycle', 'Drug', 'Dose in app', 'Schedule in app', 'Dose found in PubMed abstract (PMID)', 'Used for', 'Checked by', 'Date', 'Correct? / change needed']];
for (const r of j('regimens')) for (const c of r.components) rows.push([r.name, r.cycle, D[c.drug].name, c.dose, c.schedule, c.confirmedIn ?? 'NOT CONFIRMED - check protocol', [...new Set(r.indications.map((i) => X[i.dx]))].join('; '), '', '', '']);
writeFileSync(new URL('../docs/regimen-dose-review.csv', import.meta.url), '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n') + '\r\n'); console.log(rows.length - 1, 'dose lines');
