import { emptyPatient, type PatientInput } from '../../src/engine/patient';
import type { LabId } from '../../src/engine/calc';
import type { Scenario } from '../scenarios';
export function toInput(s: Scenario): PatientInput {
  const p = emptyPatient(); Object.assign(p, { dx: s.dx, setting: s.setting ?? '', regimen: s.regimen, age: s.age, sex: s.sex, height: s.h ?? '', weight: s.w ?? '', ecog: s.ecog ?? '', intensity: s.intensity ?? '', stage: s.stage ?? '' });
  if (s.tnm) [p.t, p.n, p.m] = s.tnm; Object.assign(p.q, s.q); Object.assign(p.carg, s.carg);
  for (const [k, v] of Object.entries(s.labs ?? {})) { const [n, u] = v.split(' '); p.labs[k as LabId] = { v: n!, u: u ?? '' }; }
  if (s.labs?.ast) p.astUln = p.altUln = '40'; s.charlson?.forEach((c) => (p.charlson[c] = true)); s.flags?.forEach((f) => (p.flags[f] = true)); return p;
}
