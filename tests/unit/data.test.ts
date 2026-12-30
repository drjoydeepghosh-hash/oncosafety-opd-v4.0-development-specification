import { readFileSync } from 'node:fs'; import { describe, expect, it } from 'vitest';
import { DIAGNOSES, DRUGS, EVIDENCE, MODULES, PUBLICATIONS, REGIMENS, regimensFor, settingsFor, TOXICITIES } from '../../src/data';
import { STAGING } from '../../src/data/staging';
const v32 = JSON.parse(readFileSync('baseline/v32-catalogue.json', 'utf8')) as { cats: unknown; reg: Record<string, Record<string, string[]>>; st: Record<string, string> };
const n = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
describe('catalogue', () => {
  it('every diagnosis has a staging system and settings', () => { for (const d of DIAGNOSES) { expect(STAGING[d.staging], d.id).toBeTruthy(); expect(STAGING[d.staging]!.stages.length).toBeGreaterThan(1); expect(settingsFor(d).length).toBeGreaterThan(2); } });
  it('pancreatic rules only on pancreatic adenocarcinoma', () => expect(DIAGNOSES.filter((d) => d.staging === 'tnm_pancreas8').map((d) => d.id)).toEqual(['pdac']));
  it('regimen indications use settings that exist for that diagnosis', () => { for (const r of REGIMENS) for (const i of r.indications) { const d = DIAGNOSES.find((x) => x.id === i.dx)!; expect(settingsFor(d).some((s) => s.id === i.setting), `${r.id} ${i.dx} ${i.setting}`).toBe(true); } });
  it('every regimen component has a dose and schedule', () => { for (const r of REGIMENS) for (const c of r.components) expect(c.dose && c.schedule, `${r.id}/${c.drug}`).toBeTruthy(); });
  it('drug toxicity and module ids resolve', () => { for (const d of Object.values(DRUGS)) { [...d.common, ...d.serious].forEach((t) => expect(TOXICITIES[t], `${d.id} ${t}`).toBeTruthy()); d.modules.forEach((m) => expect(MODULES[m], `${d.id} ${m}`).toBeTruthy()); } });
});
describe('evidence traceability', () => {
  it('each rate has publication, PMID, DOI, population, endpoint and review date', () => { for (const e of EVIDENCE) { const p = PUBLICATIONS[e.pmid]!; expect(p, e.id).toBeTruthy(); expect(p.doi, e.pmid).toMatch(/^10\./); expect(p.title && p.journal && p.year).toBeTruthy(); expect(e.population && e.reviewed && e.dx.length).toBeTruthy(); expect(e.rates.length).toBeGreaterThan(0); e.rates.forEach((r) => { expect(r.endpoint && r.label, e.id).toBeTruthy(); expect(r.value, e.id).toMatch(/\d/); }); if (e.match === 'related') expect(e.note, e.id).toBeTruthy(); } });
  it('all module references resolve', () => Object.values(MODULES).forEach((m) => m.refs.forEach((r) => expect(PUBLICATIONS[r], m.id + r).toBeTruthy())));
});
describe('V3.2 content retained', () => {
  const missing: string[] = [];
  for (const [dx, sets] of Object.entries(v32.reg)) for (const [set, names] of Object.entries(sets)) for (const name of names) {
    const ds = DIAGNOSES.filter((d) => d.v32.some((x) => n(x) === n(dx))); const hit = ds.some((d) => regimensFor(d.id, '').some((r) => [r.name, ...r.aliases].some((a) => n(a) === n(name))));
    if (!hit) missing.push(`${dx} | ${set} | ${name}`);
  }
  it('every V3.2 regimen is reachable from the same diagnosis', () => expect(missing).toEqual([]));
});
