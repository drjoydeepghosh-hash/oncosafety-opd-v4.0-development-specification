import { mkdirSync, writeFileSync } from 'node:fs'; import JSZip from 'jszip'; import { XMLValidator } from 'fast-xml-parser'; import { describe, expect, it } from 'vitest';
import { assess, NO_MODEL } from '../../src/engine/assess'; import { clinicianReport, patientReport } from '../../src/report/build'; import { toHtml, toPlain, type Doc } from '../../src/report/blocks'; import { makeDocxBuffer } from '../../src/report/docx';
import { REGIMENS } from '../../src/data'; import { emptyPatient, validate } from '../../src/engine/patient'; import { FLAGS } from '../../src/engine/flags'; import { CHARLSON } from '../../src/engine/calc'; import { SCENARIOS } from '../scenarios'; import { toInput } from './patients';
const OUT = 'test-results/docx'; mkdirSync(OUT, { recursive: true });
const FORBIDDEN = /how likely are serious side effects/i;
function sane(doc: Doc) { const t = toPlain(doc); expect(t).not.toMatch(/\\n|undefined|NaN|\[object|null|\*\*/); expect(toHtml(doc)).not.toMatch(/\\n|undefined|NaN/); return t; }
async function checkDocx(buf: Buffer, doc: Doc) {
  const z = await JSZip.loadAsync(buf); for (const f of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'word/_rels/document.xml.rels']) expect(z.file(f), f).toBeTruthy();
  for (const f of Object.keys(z.files).filter((x) => /\.(xml|rels)$/.test(x))) expect(XMLValidator.validate(await z.file(f)!.async('string')), f).toBe(true);
  const x = await z.file('word/document.xml')!.async('string'); expect(x).toMatch(/<w:pgSz[^>]*w:w="11906"[^>]*w:h="16838"/); expect(x).toContain('w:numPr'); expect(x).toContain('12355B'); expect(x).not.toContain('\\n');
  const text = x.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  for (const b of doc.blocks) if (b.t === 'h2') expect(text).toContain(b.text);
}
describe.each(SCENARIOS)('$id: $title (synthetic)', (s) => {
  const p = toInput(s), a = assess(p), c = clinicianReport(a), q = patientReport(a);
  it('is valid', () => expect(validate(p).filter((i) => i.level === 'error')).toEqual([]));
  it('clinician report', () => { const t = sane(c); for (const e of s.expect.clinician) typeof e === 'string' ? expect(t).toContain(e) : expect(t).toMatch(e); (s.expect.notClinician ?? []).forEach((e) => expect(t).not.toMatch(e)); ['1. PATIENT SUMMARY', '2. TOXICITY RISK', '3. REGIMEN TOX', '4. PATIENT-SPECIFIC', '5. CLINICAL CONS', '6. EVIDENCE'].forEach((h) => expect(t).toContain(h)); });
  it('patient report', () => { const t = sane(q); s.expect.patient.forEach((e) => expect(t).toMatch(e)); expect(t).not.toMatch(FORBIDDEN); expect(t).not.toMatch(/\d\s?%|CARG|Khorana|probability|validated/i); });
  it('Word files', async () => { for (const d of [c, q]) { const b = await makeDocxBuffer(d); writeFileSync(`${OUT}/${s.id}_${d.kind}.docx`, b); await checkDocx(b, d); } writeFileSync(`${OUT}/${s.id}.txt`, toPlain(c) + '\n\n=====\n\n' + toPlain(q)); });
});
describe('all regimens', () => it('every regimen in every indication gives clean reports', () => {
  let k = 0; for (const r of REGIMENS) for (const i of r.indications) { const p = { ...emptyPatient(), dx: i.dx, setting: i.setting, regimen: r.id, age: '60', sex: 'female' as const }; const a = assess(p); const t = sane(clinicianReport(a)), u = sane(patientReport(a)); expect(t, r.id).toContain(NO_MODEL); expect(u).not.toMatch(FORBIDDEN); expect(u, r.id).not.toMatch(/\d\s?%/); k++; } expect(k).toBeGreaterThan(600);
}));
describe('safety behaviour', () => {
  it('every risk factor and comorbidity that is ticked appears in the report', () => { for (const r of ['folfox', 'pembro', 'osi', 'rchop']) for (const f of FLAGS) { const p = { ...emptyPatient(), dx: 'nsclc', regimen: r, age: '40', sex: 'male' as const, flags: { [f.id]: true } }; const a = assess(p); const t = toPlain(clinicianReport(a)).split('4. PATIENT-SPECIFIC')[1]!.split('5. CLINICAL')[0]!; expect(t, `${r}/${f.id}`).toContain(f.id === 'angina' ? 'Coronary artery disease' : f.id === 'autoimmune' ? 'Autoimmune' : f.label); }
    for (const c of CHARLSON) { const p = { ...emptyPatient(), dx: 'nsclc', regimen: 'osi', age: '40', sex: 'male' as const, charlson: { [c.id]: true } }; const a = assess(p); expect(a.modifiers.length + a.otherRecorded.length, c.id).toBeGreaterThan(0); expect(toPlain(clinicianReport(a))).toContain(c.label); } });
  it('user text cannot inject markup or line breaks', () => { const p = toInput(SCENARIOS[1]!); p.label = '<img src=x onerror=alert(1)>**x**\nY'; const h = toHtml(clinicianReport(assess(p))); expect(h).not.toContain('<img'); expect(h).toContain('&lt;img'); });
  it('custom regimen never shows published rates', () => { const p = toInput(SCENARIOS[1]!); p.regimen = 'custom'; p.custom = { name: 'Own', basedOn: 'folfox', cycle: '14 days', radiation: false, drugs: [{ drug: 'oxaliplatin', name: '', cls: '', dose: '65 mg/m² IV', schedule: 'Day 1' }, { drug: '', name: 'Newdrug', cls: 'cytotoxic', dose: '', schedule: '' }] }; const a = assess(p); expect(a.evidence).toEqual([]); expect(toPlain(clinicianReport(a))).toMatch(/No published rates are shown for custom regimens/); });
  it('published rates are limited to the trial population', () => { const p = { ...emptyPatient(), dx: 'sarcoma', regimen: 'cp_lung', age: '60', sex: 'male' as const }; p.dx = 'melanoma'; expect(assess(p).evidence).toEqual([]); });
  it('invalid values are rejected, not used', () => { const p = toInput(SCENARIOS[1]!); p.labs.hb = { v: '125', u: 'g/dL' }; p.age = '17'; p.labs.anc = { v: '9', u: '' }; const f = validate(p).filter((i) => i.level === 'error').map((i) => i.field); expect(f).toEqual(expect.arrayContaining(['lab-hb', 'age', 'lab-anc'])); });
});
