import { describe, expect, it } from 'vitest';
import { carg, cargBand, cargBc, cargBcBand, cisplatinAki, khorana, khoranaBand } from '../../src/engine/models';
import { derive, emptyPatient, type PatientInput } from '../../src/engine/patient';
type DeepLab = Record<string, string>;
const P = (x: Partial<PatientInput>, labs: DeepLab = {}): PatientInput => ({ ...emptyPatient(), dx: 'nsclc', setting: 'metastatic', regimen: 'cp_lung', age: '70', sex: 'male', height: '170', weight: '70', intensity: 'standard', q: { fall: 'no', adl: 'no', weight: 'no', mobility: 'no', tox: 'no' }, carg: { hearing: 'good', meds: 'none', walk: 'not', social: 'none' }, ...x, labs: Object.fromEntries(Object.entries({ hb: '14', tlc: '7', plt: '200', creat: '0.9', alb: '4', ...labs }).filter(([, v]) => v).map(([k, v]) => [k, { v, u: '' }])) });
const run = (f: typeof carg, p: PatientInput) => f(p, derive(p));
describe('CARG', () => {
  it('lowest profile: standard dose + polychemotherapy = 4, low', () => { const r = run(carg, P({})); expect(r).toMatchObject({ status: 'calculated', score: 4, category: 'Low' }); expect(r.risk).toBe('30% in the derivation cohort; 36.7% in the validation cohort'); });
  // Each item is switched on by itself against the base score of 4.
  it.each<[string, PatientInput, number]>([
    ['age 71 does not score', P({ age: '71' }), 4], ['age 72', P({ age: '72' }), 6], ['GI cancer', P({ dx: 'colon', regimen: 'folfox' }), 6], ['GU cancer', P({ dx: 'bladder', regimen: 'gemcarbo_bl' }), 6],
    ['reduced dose', P({ intensity: 'reduced' }), 2], ['male Hb 10.9', P({}, { hb: '10.9' }), 7], ['male Hb 11.0 does not score', P({}, { hb: '11' }), 4], ['female Hb 9.9', P({ sex: 'female' }, { hb: '9.9' }), 7], ['female Hb 10.0 does not score', P({ sex: 'female' }, { hb: '10' }), 4],
    ['CrCl <34', P({}, { creat: '2.5' }), 7], ['hearing fair', P({ carg: { hearing: 'fair', meds: 'none', walk: 'not', social: 'none' } }), 6], ['fall', P({ q: { fall: 'yes', adl: 'no', weight: 'no', mobility: 'no', tox: 'no' } }), 7],
    ['medicines with help', P({ carg: { hearing: 'good', meds: 'some', walk: 'not', social: 'none' } }), 5], ['walking limited a little', P({ carg: { hearing: 'good', meds: 'none', walk: 'little', social: 'none' } }), 6], ['social: some of the time', P({ carg: { hearing: 'good', meds: 'none', walk: 'not', social: 'some' } }), 5], ['social: a little of the time does not score', P({ carg: { hearing: 'good', meds: 'none', walk: 'not', social: 'little' } }), 4],
  ])('%s', (_n, p, s) => expect(run(carg, p)).toMatchObject({ status: 'calculated', score: s }));
  it('maximum is 23', () => { const r = run(carg, P({ dx: 'colon', regimen: 'folfox', age: '80', carg: { hearing: 'deaf', meds: 'unable', walk: 'lot', social: 'all' }, q: { fall: 'yes', adl: 'no', weight: 'no', mobility: 'no', tox: 'no' } }, { hb: '9', creat: '3' })); expect(r).toMatchObject({ score: 23, maxScore: 23, category: 'High' }); });
  it('bands', () => { expect([0, 5, 6, 9, 10, 19].map((s) => cargBand(s).dev)).toEqual([30, 30, 52, 52, 83, 83]); expect([5, 9, 10].map((s) => cargBand(s).val)).toEqual([36.7, 62.4, 70.2]); });
  it.each<[string, PatientInput]>([['age 64', P({ age: '64' })], ['immunotherapy only', P({ regimen: 'pembro' })], ['targeted only', P({ regimen: 'osi' })], ['blood cancer', P({ dx: 'dlbcl', regimen: 'rchop', setting: 'def' })], ['chemoradiation', P({ regimen: 'carbo_pac_rt', setting: 'def' })], ['early breast', P({ dx: 'br_tnbc', regimen: 'ddac', setting: 'adj', sex: 'female' })], ['breast, setting blank', P({ dx: 'br_tnbc', regimen: 'ddac', setting: '', sex: 'female' })]])('not used: %s', (_n, p) => { const d = derive(p); expect(d.drugs.length).toBeGreaterThan(0); expect(run(carg, p).status).toBe('not_applicable'); });
  it('missing or Unknown item gives no score', () => { for (const p of [P({}, { hb: '' }), P({ q: { fall: 'unknown', adl: 'no', weight: 'no', mobility: 'no', tox: 'no' } }), P({ weight: '' }), P({ intensity: '' })]) { const r = run(carg, p); expect(r.status).toBe('incomplete'); expect(r.score).toBeUndefined(); expect(r.missing).toHaveLength(1); } });
});
describe('CARG-BC', () => {
  const B = (x: Partial<PatientInput>, labs: DeepLab = {}) => P({ dx: 'br_hrpos', regimen: 'tc_breast', setting: 'adj', sex: 'female', cargbc: { mile: 'no', crisis: 'no', duration: 'no', lft: 'no', stage: '1' }, ...x }, labs);
  it('all negative = 0; all positive = 24', () => { expect(run(cargBc, B({}))).toMatchObject({ score: 0, maxScore: 24, category: 'Low' }); expect(run(cargBc, B({ regimen: 'ddac', cargbc: { mile: 'yes', crisis: 'yes', duration: 'yes', lft: 'yes', stage: '23' }, q: { fall: 'yes', adl: 'no', weight: 'no', mobility: 'no', tox: 'no' } }, { hb: '12' }))).toMatchObject({ score: 24, category: 'High' }); });
  it('Hb threshold is ≤12 for women', () => { expect(run(cargBc, B({}, { hb: '12.0' })).score).toBe(3); expect(run(cargBc, B({}, { hb: '12.1' })).score).toBe(0); });
  it('bands', () => expect([5, 6, 11, 12].map((s) => cargBcBand(s).dev)).toEqual([19, 54, 54, 87]));
  it('not for metastatic or under 65', () => { expect(run(cargBc, B({ setting: 'metastatic' })).status).toBe('not_applicable'); expect(run(cargBc, B({ age: '60' })).status).toBe('not_applicable'); });
});
describe('cisplatin kidney injury', () => {
  const C = (x: Partial<PatientInput>, l: DeepLab = {}) => P({ regimen: 'cispem', age: '55', cisMg: '100', flags: { reviewed: true }, ...x }, l);
  it.each<[string, PatientInput, number]>([['zero', C({}), 0], ['60', C({ age: '60' }), 0], ['61', C({ age: '61' }), 1.5], ['70', C({ age: '70' }), 1.5], ['71', C({ age: '71' }), 2.5], ['101 mg', C({ cisMg: '101' }), 1], ['150 mg', C({ cisMg: '150' }), 1], ['151 mg', C({ cisMg: '151' }), 3], ['hypertension', C({ flags: { hypertension: true } }), 2], ['albumin 3.5', C({}, { alb: '3.5' }), 2], ['albumin 3.6', C({}, { alb: '3.6' }), 0]])('%s', (_n, p, s) => { const r = run(cisplatinAki, p); expect(derive(p).drugs.some((d) => d.id === 'cisplatin')).toBe(true); expect(r.score).toBe(s); });
  it('risk only at published anchor scores, no interpolation', () => { expect(run(cisplatinAki, C({})).risk).toMatch(/^3%/); expect(run(cisplatinAki, C({ age: '61', flags: { hypertension: true } })).risk).toMatch(/^12%/); expect(run(cisplatinAki, C({ cisMg: '120' })).risk).toMatch(/^No published value/); });
  it('hypertension not assumed absent when comorbidities were not reviewed', () => expect(run(cisplatinAki, C({ flags: {} })).status).toBe('incomplete'));
});
describe('Khorana', () => {
  it('sites and thresholds', () => { const K = (x: Partial<PatientInput>, l: DeepLab = {}) => run(khorana, P(x, l)).score; expect(K({ dx: 'pdac', regimen: 'gemnabp' })).toBe(2); expect(K({})).toBe(1); expect(K({ dx: 'colon', regimen: 'folfox' })).toBe(0); expect(K({}, { plt: '350' })).toBe(2); expect(K({}, { plt: '349' })).toBe(1); expect(K({}, { hb: '9.9' })).toBe(2); expect(K({}, { tlc: '11.1' })).toBe(2); expect(K({}, { tlc: '11' })).toBe(1); expect(K({ weight: '101.2' })).toBe(2); });
  it('bands', () => expect([0, 1, 2, 3].map((s) => khoranaBand(s).cat)).toEqual(['Low', 'Intermediate', 'Intermediate', 'High']));
});
