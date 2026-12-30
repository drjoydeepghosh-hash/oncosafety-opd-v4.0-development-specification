// LAYER C – patient-specific findings. Qualitative flags only: no finding carries an invented percentage.
import type { Derived, PatientInput } from './patient';
import { round } from './calc';
import { FLAG_LABEL } from './flags';
export interface Finding { key: string; label: string; value: string }
export function findings(p: PatientInput, d: Derived): Finding[] {
  const out: Finding[] = []; const add = (key: string, label: string, value = '') => out.push({ key, label, value });
  const L = d.lab, f = p.flags, c = p.charlson;
  if (d.age !== null) { if (d.age >= 75) add('age75', 'Age ≥75', `${d.age} years`); if (d.age >= 65) add('age65', 'Age ≥65', `${d.age} years`); if (d.age > 60) add('age61', 'Age >60', `${d.age} years`); }
  if (d.ecog !== null && d.ecog >= 2) add('ecog2', `ECOG ${d.ecog}`);
  if (d.bmi !== null) { if (d.bmi >= 30) add('bmi30', 'BMI ≥30', `${round(d.bmi)} kg/m²`); if (d.bmi < 18.5) add('bmiLow', 'BMI <18.5', `${round(d.bmi)} kg/m²`); }
  if (d.w !== null && d.w < 77) add('weightUnder77', 'Weight <77 kg', `${d.w} kg`);
  if (d.crcl !== null) { const v = `${Math.round(d.crcl)} mL/min, Cockcroft–Gault`; if (d.crcl < 80) add('crcl80', 'CrCl <80 mL/min', v); if (d.crcl < 60) add('crcl60', 'CrCl <60 mL/min', v); if (d.crcl < 45) add('crcl45', 'CrCl <45 mL/min', v); if (d.crcl < 30) add('crcl30', 'CrCl <30 mL/min', v); }
  else if (d.ckdepi !== null || L.egfr !== undefined) { const e = d.ckdepi ?? L.egfr!; const v = `eGFR ${Math.round(e)} mL/min/1.73 m²`; if (e < 60) add('crcl60', 'Reduced kidney function', v); if (e < 30) add('crcl30', 'Severely reduced kidney function', v); }
  if (L.hb !== undefined && L.hb < 10) add('hb10', 'Haemoglobin <10 g/dL', `${round(L.hb)} g/dL`);
  if (L.anc !== undefined && L.anc < 1.5) add('anc15', 'ANC <1.5 ×10⁹/L', `${round(L.anc, 2)} ×10⁹/L`);
  if (L.plt !== undefined && L.plt < 100) add('pltLow', 'Platelets <100 ×10⁹/L', `${round(L.plt, 0)} ×10⁹/L`);
  if (L.alb !== undefined && L.alb < 3.5) add('albLow', 'Albumin <3.5 g/dL', `${round(L.alb)} g/dL`);
  if (L.bili !== undefined && L.bili > 1.2) add('biliHigh', 'Bilirubin >1.2 mg/dL', `${round(L.bili, 1)} mg/dL`);
  if ((d.astX ?? 0) > 3 || (d.altX ?? 0) > 3) add('astHigh', 'AST or ALT >3 × ULN', [d.astX && `AST ${round(d.astX)}×`, d.altX && `ALT ${round(d.altX)}×`].filter(Boolean).join(', '));
  if (L.na !== undefined && (L.na < 130 || L.na > 150)) add('naAbn', L.na < 130 ? 'Sodium <130 mmol/L' : 'Sodium >150 mmol/L', `${L.na} mmol/L`);
  if (L.k !== undefined && L.k < 3.5) add('lowK', 'Potassium <3.5 mmol/L', `${L.k} mmol/L`);
  if (L.k !== undefined && L.k > 5.5) add('highK', 'Potassium >5.5 mmol/L', `${L.k} mmol/L`);
  if (L.mg !== undefined && L.mg < 1.7) add('lowMg', 'Magnesium <1.7 mg/dL', `${round(L.mg, 2)} mg/dL`);
  if (L.ca !== undefined && L.ca > 10.5) add('highCa', 'Calcium >10.5 mg/dL', `${round(L.ca)} mg/dL`);
  if (p.q.fall === 'yes') add('falls', 'Fall in the last 6 months'); if (p.q.adl === 'yes') add('adl', 'Needs help with daily activities');
  if (p.q.weight === 'yes') add('weightLoss', 'Recent unintentional weight loss'); if (p.q.mobility === 'yes') add('mobility', 'Reduced mobility');
  if (p.q.tox === 'yes') add('priorTox', 'Significant toxicity with earlier anticancer treatment');
  if (c.chf || f.heartFailure) add('heartFailure', 'Heart failure'); if (c.mi || f.angina) add('cad', 'Coronary artery disease'); if (c.pvd) add('pvd', 'Peripheral vascular disease'); if (c.cva) add('cva', 'Stroke / TIA');
  if (c.copd) add('copd', 'Chronic pulmonary disease'); if (c.dm1 || c.dm2) add('diabetes', c.dm2 ? 'Diabetes with end-organ damage' : 'Diabetes'); if (c.liver1 || c.liver3) add('liverDisease', c.liver3 ? 'Moderate or severe liver disease' : 'Mild liver disease');
  if (c.pud) add('ulcer', 'Peptic ulcer disease'); if (c.dementia) add('dementia', 'Dementia'); if (c.aids) add('hiv', 'AIDS'); if (c.ckd) add('ckd', 'Chronic kidney disease');
  if (c.ctd || f.autoimmune) add('autoimmune', 'Autoimmune / connective tissue disease');
  if (c.dm2 || f.neuropathy) { if (f.neuropathy) add('neuropathy', 'Existing peripheral neuropathy'); }
  if (d.lvef !== null && d.lvef < 50) add('lvefLow', 'LVEF <50%', `${d.lvef}%`);
  for (const k of ['hypertension', 'qt', 'ild', 'transplant', 'hearing', 'vte', 'anticoag', 'warfarin', 'recentSurgery', 'bleedingRisk', 'infection', 'priorFN', 'priorPlatinum', 'priorAnthra', 'priorChestRT', 'priorPelvicRT', 'priorICI', 'priorIrAE', 'priorReaction', 'steroidUse', 'nephrotoxicMeds', 'azole', 'effusion', 'ibd', 'smoker', 'ocular', 'osteoporosis', 'seizure', 'liveAlone', 'fertility'])
    if (f[k]) add(k, FLAG_LABEL[k]);
  if (p.hbv === 'pos') add('hbvPos', 'Hepatitis B: HBsAg or anti-HBc positive'); if (!p.hbv || p.hbv === 'unknown') add('hbvUnknown', 'Hepatitis B status not recorded');
  if (p.dpyd === 'def') add('dpydDef', 'DPYD variant / DPD deficiency'); if (!p.dpyd || p.dpyd === 'unknown') add('dpydUnknown', 'DPYD status not recorded');
  if (p.ugt === 'pm') add('ugtPoor', 'UGT1A1 poor metaboliser'); if (!p.ugt || p.ugt === 'unknown') add('ugtUnknown', 'UGT1A1 status not recorded');
  return out;
}
/** General meaning of a finding, independent of the drug. Keys absent here are only shown when a drug module uses them. */
export const GENERAL: Record<string, string> = {
  fertility: 'Agree contraception, pregnancy testing and fertility preservation before the first dose.',
  age75: 'Consider geriatric assessment (advised by ASCO from age 65).', ecog2: 'Reduced reserve. Many trials excluded ECOG ≥2, so published rates may understate risk.', bmiLow: 'Undernutrition. Consider dietitian review.',
  crcl60: 'Check renal dose guidance for every drug.', crcl30: 'Check every renally cleared drug. Some are contraindicated.', hb10: 'Less reserve for anaemia and fatigue.', anc15: 'Higher neutropenia and infection risk.', pltLow: 'Higher bleeding risk and more dose delays.', albLow: 'May reflect inflammation or poor nutrition.',
  biliHigh: 'Check hepatic dose guidance. Look for obstruction.', astHigh: 'Check hepatic dose guidance and cause.', naAbn: 'Correct and find the cause.', lowK: 'Correct before treatment. Arrhythmia risk.', highK: 'Correct before treatment. Arrhythmia risk.', lowMg: 'Correct before treatment.', highCa: 'Treat before systemic therapy.',
  falls: 'Marker of frailty. Assess gait, medicines and bone health.', adl: 'Marker of frailty. Consider geriatric assessment.', weightLoss: 'Nutrition risk. Consider dietitian review.', mobility: 'Marker of frailty; adds to thrombosis risk.', priorTox: 'Review which drug, grade, and whether it could recur.',
  infection: 'Treat and reassess before immunosuppressive therapy.', priorFN: 'Raises the case for G-CSF prophylaxis.', dementia: 'Check consent, adherence and caregiver support.', liveAlone: 'Plan who will help if the patient becomes unwell.', hiv: 'Check antiretroviral interactions and prophylaxis.', ckd: 'Check renal dose guidance for every drug.',
  priorReaction: 'Record the drug and reaction. Check cross-reactivity.', heartFailure: 'Watch fluid load.', transplant: 'Involve the transplant team.', hbvPos: 'ASCO advises antiviral prophylaxis planning for HBsAg-positive patients on systemic therapy.', lvefLow: 'Consider cardiology review.',
};
