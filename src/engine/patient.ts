import { DRUGS, DX, REG, type Component, type Diagnosis, type Drug, type DrugType, type Regimen } from '../data';
import { STAGING } from '../data/staging';
import { bmi, bsaMosteller, ckdEpi2021, cockcroftGault, jelliffe, parseNum, toCanonical, LABS, type LabId, type Sex } from './calc';

export type YNU = '' | 'yes' | 'no' | 'unknown';
export interface CustomDrug { drug: string; name: string; cls: DrugType | ''; dose: string; schedule: string }
export interface PatientInput {
  label: string; age: string; sex: Sex; height: string; weight: string; ecog: string; contact: string;
  dx: string; customDx: string; histology: string; biomarkers: string; setting: string; line: string;
  t: string; n: string; m: string; stage: string; stageDetail: string;
  regimen: string; custom: { name: string; basedOn: string; cycle: string; radiation: boolean; drugs: CustomDrug[] };
  cycles: string; intensity: '' | 'standard' | 'reduced'; doseNote: string; priorTx: string;
  fnRisk: string; emetic: string;
  charlson: Record<string, boolean>; flags: Record<string, boolean>; hbv: string; dpyd: string; ugt: string; lvef: string;
  labs: Partial<Record<LabId, { v: string; u: string }>>; astUln: string; altUln: string;
  q: { fall: YNU; adl: YNU; weight: YNU; mobility: YNU; tox: YNU };
  carg: { hearing: string; meds: string; walk: string; social: string };
  cargbc: { mile: string; crisis: string; duration: string; lft: string; stage: string };
  cisMg: string; esa: YNU;
}
export const emptyPatient = (): PatientInput => ({
  label: '', age: '', sex: '', height: '', weight: '', ecog: '', contact: '', dx: '', customDx: '', histology: '', biomarkers: '', setting: '', line: '',
  t: '', n: '', m: '', stage: '', stageDetail: '', regimen: '', custom: { name: '', basedOn: '', cycle: '', radiation: false, drugs: [] },
  cycles: '', intensity: '', doseNote: '', priorTx: '', fnRisk: '', emetic: '', charlson: {}, flags: {}, hbv: '', dpyd: '', ugt: '', lvef: '',
  labs: {}, astUln: '', altUln: '', q: { fall: '', adl: '', weight: '', mobility: '', tox: '' },
  carg: { hearing: '', meds: '', walk: '', social: '' }, cargbc: { mile: '', crisis: '', duration: '', lft: '', stage: '' }, cisMg: '', esa: '',
});

export interface Derived {
  dx: Diagnosis | undefined; dxName: string; regimen: Regimen | null; regimenName: string; isCustom: boolean; radiation: boolean;
  components: Component[]; drugs: Drug[]; types: Set<DrugType>; modules: string[]; cytotoxics: Drug[];
  age: number | null; h: number | null; w: number | null; bmi: number | null; bsa: number | null; ecog: number | null; lvef: number | null;
  lab: Partial<Record<LabId, number>>; ckdepi: number | null; cg: number | null; jel: number | null; crcl: number | null;
  stage: string; autoStage: string | null; astX: number | null; altX: number | null;
}
const has = (n: number | null, lo: number, hi: number) => (n !== null && n >= lo && n <= hi ? n : null);

export function customToDrug(c: CustomDrug, i: number): Drug {
  const k = DRUGS[c.drug];
  return k ?? { id: `custom${i}`, name: c.name.trim(), cls: 'Entered by clinician', type: (c.cls || 'other') as DrugType, common: [], serious: [], modules: [] };
}
export function derive(p: PatientInput): Derived {
  const dx = DX[p.dx];
  const isCustom = p.regimen === 'custom';
  const regimen = isCustom ? null : REG[p.regimen] ?? null;
  const live = p.custom.drugs.filter((d) => d.drug || d.name.trim());
  const components: Component[] = isCustom ? live.map((d, i) => ({ drug: customToDrug(d, i).id, dose: d.dose.trim(), schedule: d.schedule.trim() })) : regimen?.components ?? [];
  const drugs = isCustom ? live.map(customToDrug) : components.map((c) => DRUGS[c.drug]!);
  const age = has(parseNum(p.age), 18, 110), h = has(parseNum(p.height), 100, 230), w = has(parseNum(p.weight), 25, 300);
  const lab: Derived['lab'] = {};
  for (const l of LABS) {
    const e = p.labs[l.id]; if (!e?.v) continue;
    const v = toCanonical(l.id, e.v, e.u || l.unit);
    if (v !== null && v >= l.plausible[0] && v <= l.plausible[1]) lab[l.id] = v;
  }
  const scr = lab.creat ?? null, bsa = bsaMosteller(w, h);
  const cg = cockcroftGault(scr, age, w, p.sex);
  const sys = dx ? STAGING[dx.staging] : undefined;
  const autoStage = sys?.group ? sys.group(p.t, p.n, p.m) : null;
  const astU = parseNum(p.astUln), altU = parseNum(p.altUln);
  return {
    dx, dxName: p.dx === 'other' ? p.customDx.trim() || 'Other malignancy' : dx?.name ?? '', regimen, isCustom,
    regimenName: isCustom ? p.custom.name.trim() || (drugs.map((d) => d.name).join(' + ') || 'Custom regimen') : regimen?.name ?? '',
    radiation: isCustom ? p.custom.radiation : !!regimen?.radiation, components, drugs,
    types: new Set(drugs.map((d) => d.type)), cytotoxics: drugs.filter((d) => d.type === 'cytotoxic'),
    modules: [...new Set(drugs.flatMap((d) => d.modules))],
    age, h, w, bmi: bmi(w, h), bsa, ecog: p.ecog === '' ? null : Number(p.ecog), lvef: has(parseNum(p.lvef), 5, 90),
    lab, ckdepi: ckdEpi2021(scr, age, p.sex), cg, jel: jelliffe(scr, age, p.sex, bsa), crcl: cg,
    stage: autoStage ?? p.stage, autoStage,
    astX: lab.ast !== undefined && astU ? lab.ast / astU : null, altX: lab.alt !== undefined && altU ? lab.alt / altU : null,
  };
}

/** Unticked boxes mean "no" only once the clinician has confirmed the list, or ticked at least one item. */
export const comorbReviewed = (p: PatientInput) => !!p.flags.reviewed || Object.values(p.charlson).some(Boolean);
export interface Issue { field: string; msg: string; level: 'error' | 'warn' }
export function validate(p: PatientInput): Issue[] {
  const out: Issue[] = []; const E = (field: string, msg: string) => out.push({ field, msg, level: 'error' }); const W = (field: string, msg: string) => out.push({ field, msg, level: 'warn' });
  const d = derive(p);
  if (!p.dx) E('dx', 'Select a diagnosis.');
  if (p.dx === 'other' && !p.customDx.trim()) E('customDx', 'Enter the diagnosis.');
  if (!p.regimen) E('regimen', 'Select a regimen, or build a custom regimen.');
  if (p.regimen === 'custom' && !d.drugs.length) E('regimen', 'Add at least one drug to the custom regimen.');
  if (p.regimen === 'custom') p.custom.drugs.forEach((x) => { if (!x.drug && x.name.trim() && !x.cls) E('regimen', `Choose a drug type for “${x.name.trim()}”.`); });
  const num = (f: 'age' | 'height' | 'weight' | 'lvef', lo: number, hi: number, name: string, req = false) => {
    const v = p[f].trim(); if (!v) { if (req) E(f, `Enter ${name.toLowerCase()}.`); return; }
    const n = parseNum(v); if (n === null) E(f, `${name}: use digits only.`); else if (n < lo || n > hi) E(f, `${name} must be between ${lo} and ${hi}.`);
  };
  num('age', 18, 110, 'Age', true); if (!p.sex) E('sex', 'Select sex. The kidney-function and model calculations use it.');
  num('height', 100, 230, 'Height (cm)'); num('weight', 25, 300, 'Weight (kg)'); num('lvef', 5, 90, 'LVEF (%)');
  for (const l of LABS) { const e = p.labs[l.id]; if (!e?.v?.trim()) continue; const u = e.u || l.unit;
    const v = toCanonical(l.id, e.v, u); if (v === null) E('lab-' + l.id, `${l.name}: use digits only.`);
    else if (v < l.plausible[0] || v > l.plausible[1]) E('lab-' + l.id, `${l.name} ${e.v} ${u} is outside the plausible range. Check the value and unit.`); }
  if (d.lab.anc !== undefined && d.lab.tlc !== undefined && d.lab.anc > d.lab.tlc) E('lab-anc', 'ANC is higher than TLC. Check values and units.');
  for (const [f, n] of [['astUln', 'AST upper limit'], ['altUln', 'ALT upper limit'], ['cisMg', 'Cisplatin dose']] as const) if (p[f].trim() && !parseNum(p[f])) E(f, `${n}: use digits only, above 0.`);
  // Consistency checks (kept from V3.2 and extended)
  if (p.setting === 'adj' && /^M1/.test(p.m)) W('setting', 'Adjuvant setting with M1 disease. Check setting or stage.');
  if (p.setting === 'neo' && /^M1/.test(p.m)) W('setting', 'Neoadjuvant setting with M1 disease. Check setting or stage.');
  if (p.setting === 'metastatic' && p.m === 'M0') W('setting', 'Metastatic / advanced setting with M0. Check setting or stage.');
  if (p.sex === 'male' && ['ovarian', 'fallopian', 'endometrial', 'cervical', 'vulvar', 'vaginal', 'gtn', 'ut_sarcoma', 'ov_gct', 'ov_sct'].includes(p.dx)) W('sex', 'Recorded sex is male with a gynaecological cancer. Confirm.');
  if (p.sex === 'female' && ['prostate', 'testicular', 'penile', 'testis_lymph'].includes(p.dx)) W('sex', 'Recorded sex is female with a male-organ cancer. Confirm.');
  if (d.regimen && p.dx && !d.regimen.indications.some((i) => i.dx === p.dx)) W('regimen', `${d.regimen.name} is not listed in this app for ${d.dxName}. Confirm the indication.`);
  else if (d.regimen && p.setting && !d.regimen.indications.some((i) => i.dx === p.dx && i.setting === p.setting)) W('regimen', `${d.regimen.name} is listed for this diagnosis but not for the chosen setting. Confirm.`);
  return out;
}
