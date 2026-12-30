// Pure clinical calculators. Every function returns null when an input is missing: normal values are never assumed.
export type Sex = 'female' | 'male' | '';
export const round = (x: number, d = 1) => Math.round((x + Number.EPSILON) * 10 ** d) / 10 ** d;

export function bmi(kg: number | null, cm: number | null) { return kg && cm ? kg / (cm / 100) ** 2 : null; }
/** Mosteller, NEJM 1987 (PMID 3657876). */
export function bsaMosteller(kg: number | null, cm: number | null) { return kg && cm ? Math.sqrt((cm * kg) / 3600) : null; }
/** CKD-EPI 2021 creatinine equation, race-free (PMID 34554658). mL/min/1.73 m². */
export function ckdEpi2021(scr: number | null, age: number | null, sex: Sex) {
  if (!scr || !age || !sex) return null;
  const k = sex === 'female' ? 0.7 : 0.9, a = sex === 'female' ? -0.241 : -0.302;
  return 142 * Math.min(scr / k, 1) ** a * Math.max(scr / k, 1) ** -1.2 * 0.9938 ** age * (sex === 'female' ? 1.012 : 1);
}
/** Cockcroft–Gault, actual body weight (PMID 1244564). mL/min, not indexed to BSA. */
export function cockcroftGault(scr: number | null, age: number | null, kg: number | null, sex: Sex) {
  if (!scr || !age || !kg || !sex) return null;
  return ((140 - age) * kg) / (72 * scr) * (sex === 'female' ? 0.85 : 1);
}
/** Jelliffe 1973 with BSA term, as reproduced in PMID 11207037. This is the CrCl estimate used in the CARG derivation study. */
export function jelliffe(scr: number | null, age: number | null, sex: Sex, bsa: number | null) {
  if (!scr || !age || !sex || !bsa) return null;
  return ((98 - 0.8 * (age - 20)) / scr) * (sex === 'female' ? 0.9 : 1) * (bsa / 1.73);
}

// ---- Laboratory units ----
export interface LabDef { id: LabId; name: string; short: string; unit: string; units: Record<string, number>; plausible: [number, number]; dp: number; ref?: string }
export type LabId = 'hb' | 'tlc' | 'anc' | 'plt' | 'creat' | 'egfr' | 'bili' | 'ast' | 'alt' | 'alb' | 'na' | 'k' | 'mg' | 'ca' | 'alp' | 'crp';
// units: factor that converts the entered unit to the canonical unit.
const count = { '×10⁹/L': 1, '/µL (mm³)': 1 / 1000 };
export const LABS: LabDef[] = [
  { id: 'hb', name: 'Haemoglobin', short: 'Hb', unit: 'g/dL', units: { 'g/dL': 1, 'g/L': 0.1 }, plausible: [2, 25], dp: 1 },
  { id: 'tlc', name: 'Total leucocyte count', short: 'TLC', unit: '×10⁹/L', units: count, plausible: [0, 500], dp: 2 },
  { id: 'anc', name: 'Absolute neutrophil count', short: 'ANC', unit: '×10⁹/L', units: count, plausible: [0, 200], dp: 2 },
  { id: 'plt', name: 'Platelets', short: 'Plt', unit: '×10⁹/L', units: { ...count, 'lakh/µL': 100 }, plausible: [0, 3000], dp: 0 },
  { id: 'creat', name: 'Creatinine', short: 'Creat', unit: 'mg/dL', units: { 'mg/dL': 1, 'µmol/L': 1 / 88.4 }, plausible: [0.1, 20], dp: 2 },
  { id: 'egfr', name: 'eGFR (lab-reported)', short: 'eGFR (lab)', unit: 'mL/min/1.73 m²', units: { 'mL/min/1.73 m²': 1 }, plausible: [1, 200], dp: 0 },
  { id: 'bili', name: 'Total bilirubin', short: 'Bili', unit: 'mg/dL', units: { 'mg/dL': 1, 'µmol/L': 1 / 17.1 }, plausible: [0, 60], dp: 2 },
  { id: 'ast', name: 'AST', short: 'AST', unit: 'U/L', units: { 'U/L': 1 }, plausible: [1, 20000], dp: 0 },
  { id: 'alt', name: 'ALT', short: 'ALT', unit: 'U/L', units: { 'U/L': 1 }, plausible: [1, 20000], dp: 0 },
  { id: 'alb', name: 'Albumin', short: 'Alb', unit: 'g/dL', units: { 'g/dL': 1, 'g/L': 0.1 }, plausible: [0.5, 7], dp: 1 },
  { id: 'na', name: 'Sodium', short: 'Na', unit: 'mmol/L', units: { 'mmol/L': 1 }, plausible: [90, 200], dp: 0 },
  { id: 'k', name: 'Potassium', short: 'K', unit: 'mmol/L', units: { 'mmol/L': 1 }, plausible: [1, 10], dp: 1 },
  { id: 'mg', name: 'Magnesium', short: 'Mg', unit: 'mg/dL', units: { 'mg/dL': 1, 'mmol/L': 2.43 }, plausible: [0.3, 10], dp: 2 },
  { id: 'ca', name: 'Calcium (total)', short: 'Ca', unit: 'mg/dL', units: { 'mg/dL': 1, 'mmol/L': 4.008 }, plausible: [3, 20], dp: 1 },
  { id: 'alp', name: 'ALP', short: 'ALP', unit: 'U/L', units: { 'U/L': 1 }, plausible: [1, 20000], dp: 0 },
  { id: 'crp', name: 'CRP', short: 'CRP', unit: 'mg/L', units: { 'mg/L': 1, 'mg/dL': 10 }, plausible: [0, 1000], dp: 1 },
];
export const LAB = Object.fromEntries(LABS.map((l) => [l.id, l])) as Record<LabId, LabDef>;
/** Strict number parser: rejects text, signs and thousands separators instead of guessing. */
export function parseNum(s: string | undefined | null): number | null {
  const t = (s ?? '').trim();
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
export function toCanonical(id: LabId, value: string, unit: string): number | null {
  const v = parseNum(value), f = LAB[id].units[unit];
  return v === null || f === undefined ? null : v * f;
}

// ---- Charlson Comorbidity Index, original 1987 weights ----
export interface CharlsonItem { id: string; label: string; weight: number; excludes?: string[]; hint?: string }
export const CHARLSON: CharlsonItem[] = [
  { id: 'mi', label: 'Myocardial infarction', weight: 1 }, { id: 'chf', label: 'Congestive heart failure', weight: 1 },
  { id: 'pvd', label: 'Peripheral vascular disease', weight: 1 }, { id: 'cva', label: 'Cerebrovascular disease (stroke / TIA)', weight: 1 },
  { id: 'dementia', label: 'Dementia', weight: 1 }, { id: 'copd', label: 'Chronic pulmonary disease', weight: 1 },
  { id: 'ctd', label: 'Connective tissue disease', weight: 1 }, { id: 'pud', label: 'Peptic ulcer disease', weight: 1 },
  { id: 'liver1', label: 'Liver disease – mild', weight: 1, excludes: ['liver3'], hint: 'Chronic hepatitis, or cirrhosis without portal hypertension' },
  { id: 'dm1', label: 'Diabetes – uncomplicated', weight: 1, excludes: ['dm2'] },
  { id: 'dm2', label: 'Diabetes – with end-organ damage', weight: 2, excludes: ['dm1'], hint: 'Retinopathy, neuropathy or nephropathy' },
  { id: 'hemi', label: 'Hemiplegia', weight: 2 }, { id: 'ckd', label: 'Moderate or severe renal disease', weight: 2, hint: 'Original definition: creatinine >3 mg/dL, dialysis, transplant or uraemia' },
  { id: 'tumour2', label: 'Second solid tumour – non-metastatic', weight: 2, excludes: ['met6'], hint: 'A cancer other than the one being treated' },
  { id: 'leuk', label: 'Second cancer – leukaemia', weight: 2, hint: 'Other than the cancer being treated' }, { id: 'lymph', label: 'Second cancer – lymphoma', weight: 2, hint: 'Other than the cancer being treated' },
  { id: 'liver3', label: 'Liver disease – moderate or severe', weight: 3, excludes: ['liver1'], hint: 'Cirrhosis with portal hypertension' },
  { id: 'met6', label: 'Second solid tumour – metastatic', weight: 6, excludes: ['tumour2'], hint: 'A cancer other than the one being treated' }, { id: 'aids', label: 'AIDS', weight: 6 },
];
/** Only the heavier member of a mutually exclusive pair counts, whatever the UI state. */
export function charlson(sel: Record<string, boolean>): number {
  const on = (id: string) => !!sel[id];
  return CHARLSON.reduce((s, i) => {
    if (!on(i.id)) return s;
    const heavier = (i.excludes ?? []).some((e) => on(e) && CHARLSON.find((c) => c.id === e)!.weight > i.weight);
    return heavier ? s : s + i.weight;
  }, 0);
}
