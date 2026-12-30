import { describe, expect, it } from 'vitest';
import { bmi, bsaMosteller, charlson, CHARLSON, ckdEpi2021, cockcroftGault, jelliffe, parseNum, toCanonical } from '../../src/engine/calc';
import { distalBileDuct8, lung9, pancreas8, STAGING } from '../../src/data/staging';

describe('body size', () => {
  it('BMI = kg / m²', () => { expect(bmi(70, 175)).toBeCloseTo(22.857, 3); expect(bmi(null, 175)).toBeNull(); });
  it('Mosteller BSA: √(cm × kg / 3600)', () => { expect(bsaMosteller(80, 180)).toBeCloseTo(2, 10); expect(bsaMosteller(70, 170)).toBeCloseTo(1.818, 3); });
});
describe('kidney function', () => {
  // Hand-worked from the published equation, on both sides of each κ knot.
  it('CKD-EPI 2021', () => {
    expect(ckdEpi2021(0.7, 50, 'female')).toBeCloseTo(142 * 0.9938 ** 50 * 1.012, 6); expect(ckdEpi2021(0.9, 50, 'male')).toBeCloseTo(142 * 0.9938 ** 50, 6);
    expect(Math.round(ckdEpi2021(1.0, 50, 'male')!)).toBe(92); expect(Math.round(ckdEpi2021(1.0, 50, 'female')!)).toBe(69);
    expect(Math.round(ckdEpi2021(2.0, 70, 'male')!)).toBe(35); expect(Math.round(ckdEpi2021(0.5, 30, 'female')!)).toBe(129);
  });
  it('Cockcroft–Gault, with 0.85 for women', () => { expect(cockcroftGault(1, 40, 72, 'male')).toBeCloseTo(100, 10); expect(cockcroftGault(1, 40, 72, 'female')).toBeCloseTo(85, 10); expect(cockcroftGault(1.9, 78, 55, 'male')).toBeCloseTo(24.93, 2); });
  it('Jelliffe with BSA term', () => { expect(jelliffe(1, 20, 'male', 1.73)).toBeCloseTo(98, 10); expect(jelliffe(1, 70, 'female', 1.73)).toBeCloseTo(52.2, 10); expect(jelliffe(2, 70, 'male', 1.73)).toBeCloseTo(29, 10); });
  it('eGFR and CrCl are different quantities', () => expect(Math.round(ckdEpi2021(1.9, 78, 'male')!)).not.toBe(Math.round(cockcroftGault(1.9, 78, 55, 'male')!)));
  it('missing input gives null, never a default', () => { expect(ckdEpi2021(null, 50, 'male')).toBeNull(); expect(ckdEpi2021(1, 50, '')).toBeNull(); expect(cockcroftGault(1, 50, null, 'male')).toBeNull(); expect(jelliffe(1, 50, 'male', null)).toBeNull(); });
});
describe('units', () => {
  it.each([['hb', '120', 'g/L', 12], ['alb', '35', 'g/L', 3.5], ['creat', '88.4', 'µmol/L', 1], ['bili', '17.1', 'µmol/L', 1], ['tlc', '7200', '/µL (mm³)', 7.2], ['anc', '1500', '/µL (mm³)', 1.5], ['plt', '1.5', 'lakh/µL', 150], ['plt', '150000', '/µL (mm³)', 150], ['mg', '1', 'mmol/L', 2.43], ['ca', '2.5', 'mmol/L', 10.02], ['crp', '1', 'mg/dL', 10]] as const)('%s %s %s → %d', (id, v, u, x) => expect(toCanonical(id, v, u)).toBeCloseTo(x, 6));
  it('strict number parsing', () => { for (const bad of ['', 'abc', '1,2', '-1', '1e3', '12.', '<1', '1 2']) expect(parseNum(bad)).toBeNull(); expect(parseNum(' 12.5 ')).toBe(12.5); expect(parseNum('0')).toBe(0); });
});
describe('Charlson (1987 weights)', () => {
  it('weights match the published table', () => { const w = (n: number) => CHARLSON.filter((c) => c.weight === n).map((c) => c.id).sort(); expect(w(1)).toEqual(['chf', 'copd', 'ctd', 'cva', 'dementia', 'dm1', 'liver1', 'mi', 'pud', 'pvd']); expect(w(2)).toEqual(['ckd', 'dm2', 'hemi', 'leuk', 'lymph', 'tumour2']); expect(w(3)).toEqual(['liver3']); expect(w(6)).toEqual(['aids', 'met6']); });
  it('severity pairs never count twice', () => { expect(charlson({ dm1: true, dm2: true })).toBe(2); expect(charlson({ liver1: true, liver3: true })).toBe(3); expect(charlson({ tumour2: true, met6: true })).toBe(6); });
  it('sum', () => { expect(charlson({})).toBe(0); expect(charlson({ chf: true, copd: true, dm2: true })).toBe(4); expect(charlson(Object.fromEntries(CHARLSON.map((c) => [c.id, true])))).toBe(33); });
});
describe('staging', () => {
  const P = { IA: ['T1N0'], IB: ['T2N0'], IIA: ['T3N0'], IIB: ['T1N1', 'T2N1', 'T3N1'], III: ['T1N2', 'T2N2', 'T3N2', 'T4N0', 'T4N1', 'T4N2'], 0: ['TisN0'] };
  it('pancreas AJCC 8, every cell', () => { for (const [g, l] of Object.entries(P)) for (const k of l) expect(pancreas8(k.slice(0, -2), k.slice(-2), 'M0'), k).toBe(g); expect(pancreas8('TX', 'NX', 'M1')).toBe('IV'); });
  const B = { I: ['T1N0'], IIA: ['T1N1', 'T2N0'], IIB: ['T2N1', 'T3N0', 'T3N1'], IIIA: ['T1N2', 'T2N2', 'T3N2'], IIIB: ['T4N0', 'T4N1', 'T4N2'], 0: ['TisN0'] };
  it('distal bile duct AJCC 8, every cell', () => { for (const [g, l] of Object.entries(B)) for (const k of l) expect(distalBileDuct8(k.slice(0, -2), k.slice(-2), 'M0'), k).toBe(g); });
  it('lung TNM 9, every cell', () => {
    const rows = `T1a IA1 IIA IIB IIIA IIIB|T1b IA2 IIA IIB IIIA IIIB|T1c IA3 IIA IIB IIIA IIIB|T2a IB IIB IIIA IIIB IIIB|T2b IIA IIB IIIA IIIB IIIB|T3 IIB IIIA IIIA IIIB IIIC|T4 IIIA IIIA IIIB IIIB IIIC`.split('|').map((r) => r.split(' '));
    for (const [t, ...g] of rows) ['N0', 'N1', 'N2a', 'N2b', 'N3'].forEach((n, i) => expect(lung9(t!, n, 'M0'), t + n).toBe(g[i])); expect(lung9('T1a', 'N0', 'M1b')).toBe('IVA'); expect(lung9('T1a', 'N0', 'M1c1')).toBe('IVB');
  });
  it('incomplete TNM gives no stage', () => { for (const f of [pancreas8, distalBileDuct8, lung9]) { expect(f('', 'N0', 'M0')).toBeNull(); expect(f('T3', 'NX', 'M0')).toBeNull(); expect(f('TX', 'N0', 'M0')).toBeNull(); expect(f('T3', 'N0', '')).toBeNull(); } });
  it('only three systems are calculated; each cites a source', () => { const a = Object.values(STAGING).filter((s) => s.group); expect(a.map((s) => s.id).sort()).toEqual(['tnm_distalbd8', 'tnm_lung9', 'tnm_pancreas8']); a.forEach((s) => expect(s.ref).toMatch(/^\d+$/)); });
});
