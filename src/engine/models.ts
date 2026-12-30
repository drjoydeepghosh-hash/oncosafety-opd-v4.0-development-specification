// LAYER A – validated patient-level models. Scores are never combined with published regimen rates (Layer B) or with modifiers (Layer C).
import { comorbReviewed, type Derived, type PatientInput } from './patient';
export interface ModelResult {
  id: string; name: string; scope: 'overall' | 'specific'; status: 'calculated' | 'incomplete' | 'not_applicable';
  score?: number; maxScore?: number; category?: string; endpoint: string; risk?: string; population: string; limitations: string[];
  missing: string[]; reason?: string; items: { label: string; points: number; detail: string }[]; refs: string[];
}
type Item = { label: string; pts: number; met: boolean | null; detail: string };
function tally(items: Item[]) {
  return { missing: items.filter((i) => i.met === null).map((i) => i.label), score: items.reduce((s, i) => s + (i.met ? i.pts : 0), 0), max: items.reduce((s, i) => s + i.pts, 0),
    items: items.filter((i) => i.met !== null).map((i) => ({ label: i.label, points: i.met ? i.pts : 0, detail: i.detail })) };
}
const lt = (v: number | null | undefined, cut: number) => (v === null || v === undefined ? null : v < cut);
const pick = (v: string, yes: string[]) => (v === '' || v === 'unknown' ? null : yes.includes(v));
const f1 = (v: number | null | undefined, u = '') => (v === null || v === undefined ? 'not entered' : `${Math.round(v * 100) / 100}${u}`);

const EARLY = new Set(['neo', 'adj']);
export const isBreast = (dx: string) => dx.startsWith('br_');
export function isEarlyBreastChemo(p: PatientInput, d: Derived) { return isBreast(p.dx) && EARLY.has(p.setting) && d.cytotoxics.length > 0; }

/** CARG chemotherapy toxicity tool. Hurria 2011 (PMID 21810685); external validation 2016 (PMID 27185838). */
export function cargBand(s: number) { return s <= 5 ? { cat: 'Low', dev: 30, val: 36.7 } : s <= 9 ? { cat: 'Intermediate', dev: 52, val: 62.4 } : { cat: 'High', dev: 83, val: 70.2 }; }
export function carg(p: PatientInput, d: Derived): ModelResult {
  const base: ModelResult = {
    id: 'carg', name: 'CARG chemotherapy toxicity tool', scope: 'overall', status: 'not_applicable', endpoint: 'Grade 3–5 toxicity during the chemotherapy course',
    population: 'Age ≥65, solid tumour, starting a new cytotoxic chemotherapy regimen (derivation n = 500; validation n = 250)', missing: [], items: [], refs: ['21810685', '27185838'],
    limitations: ['Group-level risk. It does not predict what will happen to this patient.', 'US cohorts. Discrimination was moderate (AUC 0.72 in derivation, 0.65 in validation).', 'Does not guide dose by itself.'],
  };
  const na = (reason: string) => ({ ...base, reason });
  if (!d.dx || !d.drugs.length) return na('Diagnosis or regimen not entered.');
  if (d.dx.family === 'heme') return na('CARG was developed in solid tumours, not haematological cancers.');
  if (!d.cytotoxics.length) return na('CARG applies only to cytotoxic chemotherapy. This regimen has none.');
  if (d.age === null) return na('Age not entered.');
  if (d.age < 65) return na('CARG was developed in patients aged 65 or older.');
  if (d.radiation) return na('CARG was not validated for concurrent chemoradiotherapy.');
  if (isBreast(p.dx) && !p.setting) return na('Enter the treatment setting so the correct breast cancer model can be used.');
  if (isEarlyBreastChemo(p, d)) return na('CARG-BC is the model developed for early breast cancer chemotherapy.');
  if (d.drugs.some((x) => x.type === 'ici')) base.limitations = [...base.limitations, 'Developed before checkpoint inhibitors. Immune-related toxicity is not captured.'];
  if (d.drugs.some((x) => ['targeted', 'antibody', 'adc'].includes(x.type))) base.limitations = [...base.limitations, 'Added toxicity from targeted agents is not captured.'];
  const items: Item[] = [
    { label: 'Age ≥72', pts: 2, met: d.age >= 72, detail: `${d.age} years` },
    { label: 'GI or GU cancer', pts: 2, met: d.dx.cargSite === 'gi' || d.dx.cargSite === 'gu', detail: d.dxName },
    { label: 'Standard dose from the start', pts: 2, met: p.intensity === '' ? null : p.intensity === 'standard', detail: p.intensity },
    { label: 'More than one chemotherapy drug', pts: 2, met: d.cytotoxics.length > 1, detail: `${d.cytotoxics.length} cytotoxic drug(s)` },
    { label: `Haemoglobin <${p.sex === 'male' ? 11 : 10} g/dL`, pts: 3, met: p.sex ? lt(d.lab.hb, p.sex === 'male' ? 11 : 10) : null, detail: f1(d.lab.hb, ' g/dL') },
    { label: 'Creatinine clearance <34 mL/min (Jelliffe)', pts: 3, met: lt(d.jel, 34), detail: f1(d.jel === null ? null : Math.round(d.jel), ' mL/min') },
    { label: 'Hearing fair or worse', pts: 2, met: pick(p.carg.hearing, ['fair', 'poor', 'deaf']), detail: p.carg.hearing },
    { label: 'Fall in the last 6 months', pts: 3, met: pick(p.q.fall, ['yes']), detail: p.q.fall },
    { label: 'Needs help to take medicines', pts: 1, met: pick(p.carg.meds, ['some', 'unable']), detail: p.carg.meds },
    { label: 'Walking one block limited', pts: 2, met: pick(p.carg.walk, ['little', 'lot']), detail: p.carg.walk },
    { label: 'Social activity limited at least sometimes', pts: 1, met: pick(p.carg.social, ['some', 'most', 'all']), detail: p.carg.social },
  ];
  const t = tally(items);
  if (t.missing.length) return { ...base, status: 'incomplete', missing: t.missing, items: t.items, reason: 'CARG can be used here, but items are missing.' };
  const b = cargBand(t.score);
  return { ...base, status: 'calculated', score: t.score, maxScore: t.max, items: t.items, category: b.cat, risk: `${b.dev}% in the derivation cohort; ${b.val}% in the validation cohort` };
}

/** CARG-BC. Magnuson 2021 (PMID 33444080). */
export function cargBcBand(s: number) { return s <= 5 ? { cat: 'Low', dev: 19, val: 27 } : s <= 11 ? { cat: 'Intermediate', dev: 54, val: 45 } : { cat: 'High', dev: 87, val: 76 }; }
export function cargBc(p: PatientInput, d: Derived): ModelResult {
  const base: ModelResult = {
    id: 'cargbc', name: 'CARG-BC (breast cancer) score', scope: 'overall', status: 'not_applicable', endpoint: 'Grade 3–5 toxicity during neoadjuvant or adjuvant chemotherapy',
    population: 'Age ≥65, stage I–III breast cancer, neoadjuvant or adjuvant chemotherapy', missing: [], items: [], refs: ['33444080'],
    limitations: ['Group-level risk. It does not predict what will happen to this patient.', 'AUC 0.75 in development, 0.69 in validation.'],
  };
  const na = (reason: string) => ({ ...base, reason });
  if (!isBreast(p.dx)) return na('For breast cancer only.');
  if (!isEarlyBreastChemo(p, d)) return na('For neoadjuvant or adjuvant chemotherapy only.');
  if (d.age === null || d.age < 65) return na('Developed in patients aged 65 or older.');
  if (/^M1/.test(p.m) || /^IV/.test(d.stage)) return na('For stage I–III disease only.');
  const items: Item[] = [
    { label: 'Anthracycline in the regimen', pts: 1, met: d.drugs.some((x) => /^Anthracycline/.test(x.cls)), detail: '' },
    { label: 'Stage II or III', pts: 3, met: p.cargbc.stage ? p.cargbc.stage === '23' : null, detail: '' },
    { label: 'Planned treatment longer than 3 months', pts: 4, met: pick(p.cargbc.duration, ['yes']), detail: p.cargbc.duration },
    { label: 'Abnormal liver function tests', pts: 3, met: pick(p.cargbc.lft, ['yes']), detail: p.cargbc.lft },
    { label: `Haemoglobin ≤${p.sex === 'male' ? 13 : 12} g/dL`, pts: 3, met: d.lab.hb === undefined || !p.sex ? null : d.lab.hb <= (p.sex === 'male' ? 13 : 12), detail: f1(d.lab.hb, ' g/dL') },
    { label: 'Fall in the last 6 months', pts: 4, met: pick(p.q.fall, ['yes']), detail: p.q.fall },
    { label: 'Walking more than a mile limited', pts: 3, met: pick(p.cargbc.mile, ['yes']), detail: p.cargbc.mile },
    { label: 'Little or no one to give advice in a crisis', pts: 3, met: pick(p.cargbc.crisis, ['yes']), detail: p.cargbc.crisis },
  ];
  const t = tally(items);
  if (t.missing.length) return { ...base, status: 'incomplete', missing: t.missing, items: t.items, reason: 'CARG-BC can be used here, but items are missing.' };
  const b = cargBcBand(t.score);
  return { ...base, status: 'calculated', score: t.score, maxScore: t.max, items: t.items, category: b.cat, risk: `${b.dev}% in the development cohort; ${b.val}% in the validation cohort` };
}

/** Cisplatin acute kidney injury score. Motwani 2018 (PMID 29320311). Only the published anchor points are reported. */
export const CIS_ANCHORS: Record<string, string> = { '0': '3% (95% CI 3–5)', '3.5': '12% (95% CI 11–14)', '8.5': '51% (95% CI 43–60)' };
export function cisplatinAki(p: PatientInput, d: Derived): ModelResult {
  const base: ModelResult = {
    id: 'cisaki', name: 'Cisplatin kidney injury score (Motwani)', scope: 'specific', status: 'not_applicable', endpoint: 'Creatinine rise ≥0.3 mg/dL within 14 days of the first course',
    population: 'Adults receiving a first course of cisplatin', missing: [], items: [], refs: ['29320311'],
    limitations: ['Applies to the first course only.', 'The source abstract gives predicted risk at scores 0, 3.5 and 8.5 only. The app does not estimate values in between.'],
  };
  if (!d.drugs.some((x) => x.id === 'cisplatin')) return { ...base, reason: 'Regimen does not contain cisplatin.' };
  if (d.age === null) return { ...base, reason: 'Age not entered.' };
  if (d.age > 90) return { ...base, reason: 'Published age bands end at 90.' };
  const mg = p.cisMg.trim() ? Number(p.cisMg) : null;
  const agePts = d.age > 70 ? 2.5 : d.age > 60 ? 1.5 : 0, mgPts = mg === null ? 0 : mg > 150 ? 3 : mg > 100 ? 1 : 0;
  const items: Item[] = [
    { label: 'Age', pts: agePts, met: true, detail: `${d.age} years` },
    { label: 'Total cisplatin dose in the first course', pts: mgPts, met: mg === null || Number.isNaN(mg) ? null : true, detail: `${mg} mg` },
    { label: 'Hypertension', pts: 2, met: p.flags.hypertension ? true : comorbReviewed(p) ? false : null, detail: p.flags.hypertension ? 'yes' : 'no' },
    { label: 'Albumin ≤3.5 g/dL', pts: 2, met: d.lab.alb === undefined ? null : d.lab.alb <= 3.5, detail: f1(d.lab.alb, ' g/dL') },
  ];
  const t = tally(items);
  if (t.missing.length) return { ...base, status: 'incomplete', missing: t.missing, items: t.items, reason: 'Items are missing.' };
  const a = CIS_ANCHORS[String(t.score)];
  return { ...base, status: 'calculated', score: t.score, maxScore: 9.5, items: t.items, risk: a ?? 'No published value for this exact score. Reference points: score 0 = 3%, 3.5 = 12%, 8.5 = 51%' };
}

/** Khorana score for chemotherapy-associated VTE. Khorana 2008 (PMID 18216292). */
export function khoranaBand(s: number) { return s === 0 ? { cat: 'Low', r: '0.8% derivation; 0.3% validation' } : s <= 2 ? { cat: 'Intermediate', r: '1.8% derivation; 2.0% validation' } : { cat: 'High', r: '7.1% derivation; 6.7% validation' }; }
export function khorana(p: PatientInput, d: Derived): ModelResult {
  const base: ModelResult = {
    id: 'khorana', name: 'Khorana VTE score', scope: 'specific', status: 'not_applicable', endpoint: 'Symptomatic venous thromboembolism over a median of 2.5 months',
    population: 'Ambulatory patients starting chemotherapy for a solid tumour or lymphoma', missing: [], items: [], refs: ['18216292'],
    limitations: ['Thrombosis only. It is not a chemotherapy-toxicity score.', 'Uses pre-chemotherapy blood counts.'],
  };
  if (!d.dx || d.dx.khoranaSite === 'na') return { ...base, reason: 'Not developed for this cancer type.' };
  if (!d.cytotoxics.length) return { ...base, reason: 'Developed in patients starting chemotherapy.' };
  const s = d.dx.khoranaSite, hb = d.lab.hb;
  const items: Item[] = [
    { label: 'Cancer site', pts: s === 'very_high' ? 2 : s === 'high' ? 1 : 0, met: true, detail: d.dxName },
    { label: 'Platelets ≥350 ×10⁹/L', pts: 1, met: d.lab.plt === undefined ? null : d.lab.plt >= 350, detail: f1(d.lab.plt) },
    { label: 'Hb <10 g/dL or ESA use', pts: 1, met: p.esa === 'yes' ? true : hb === undefined ? null : hb < 10, detail: f1(hb, ' g/dL') },
    { label: 'Leucocytes >11 ×10⁹/L', pts: 1, met: d.lab.tlc === undefined ? null : d.lab.tlc > 11, detail: f1(d.lab.tlc) },
    { label: 'BMI ≥35 kg/m²', pts: 1, met: d.bmi === null ? null : d.bmi >= 35, detail: f1(d.bmi) },
  ];
  const t = tally(items);
  if (t.missing.length) return { ...base, status: 'incomplete', missing: t.missing, items: t.items, reason: 'Items are missing.' };
  const b = khoranaBand(t.score);
  return { ...base, status: 'calculated', score: t.score, maxScore: 6, items: t.items, category: b.cat, risk: b.r };
}
export const runModels = (p: PatientInput, d: Derived) => [carg(p, d), cargBc(p, d), cisplatinAki(p, d), khorana(p, d)];

/** Models considered and deliberately switched off. Shown in the app and in the README. */
export const NOT_IMPLEMENTED = [
  { name: 'CRASH score', ref: '22072065', why: 'Needs a per-regimen Chemotox (MAX2) value plus MMSE, MNA, IADL, LDH and diastolic pressure. The full regimen table could not be verified, so no score is shown and nothing is substituted for it.' },
  { name: 'MASCC risk index', ref: '10944139', why: 'Made for patients who already have febrile neutropenia. It is not a pre-treatment prediction.' },
];
