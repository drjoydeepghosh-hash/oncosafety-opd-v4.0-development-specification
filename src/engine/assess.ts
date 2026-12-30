import { EVIDENCE, MODULES, TOXICITIES, type Evidence, type SafetyModule } from '../data';
import { comorbReviewed, derive, validate, type Derived, type Issue, type PatientInput } from './patient';
import { findings, GENERAL, type Finding } from './findings';
import { runModels, type ModelResult } from './models';
import { charlson, LABS, round } from './calc';

export const NO_MODEL = 'No validated individualized severe-toxicity probability is available for this patient and regimen.';
export interface Modifier { finding: Finding; notes: { drug: string; text: string }[]; general?: string }
export interface Assessment {
  p: PatientInput; d: Derived; issues: Issue[]; models: ModelResult[]; overall: ModelResult | null; overallIncomplete: ModelResult | null; specific: ModelResult[]; otherRecorded: string[];
  evidence: Evidence[]; hiddenEvidence: number; urgent: string[]; modifiers: Modifier[]; modules: SafetyModule[]; charlson: number | null;
  tox: { common: string[]; serious: string[] }; missing: string[]; support: string[]; intensityNote: string;
}
const GENERAL_ALWAYS = new Set(['fertility', 'age75', 'ecog2', 'crcl60', 'crcl30', 'hb10', 'anc15', 'pltLow', 'albLow', 'biliHigh', 'astHigh', 'naAbn', 'lowK', 'highK', 'lowMg', 'highCa', 'falls', 'adl', 'weightLoss', 'mobility', 'priorTox', 'infection', 'priorFN', 'dementia', 'liveAlone', 'hiv', 'ckd', 'priorReaction', 'heartFailure', 'transplant', 'hbvPos', 'lvefLow', 'bmiLow']);

/** Drug-derived toxicity list: ordered by how many drugs share it, then by drug order. */
export function toxicityProfile(d: Derived) {
  const rank = (field: 'common' | 'serious') => { const m = new Map<string, number>(); d.drugs.forEach((x) => x[field].forEach((t, i) => m.set(t, (m.get(t) ?? 0) + 1 - i * 0.05))); return [...m.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]); };
  const common = rank('common'), serious = rank('serious').filter((t) => !common.includes(t));
  if (d.radiation) common.push('radiation');
  if (d.types.has('cytotoxic') && common.includes('neutropenia') && !serious.includes('febrile_neutropenia')) serious.unshift('febrile_neutropenia');
  return { common, serious };
}
export function matchEvidence(p: PatientInput, d: Derived) {
  if (!d.regimen) return { shown: [] as Evidence[], hidden: 0 };
  const all = EVIDENCE.filter((e) => e.regimens.includes(d.regimen!.id)); const shown = all.filter((e) => e.dx.includes(p.dx));
  shown.sort((a, b) => (a.match === b.match ? 0 : a.match === 'exact' ? -1 : 1));
  return { shown, hidden: all.length - shown.length };
}
const HEC = new Set(['cisplatin', 'carmustine', 'dacarbazine', 'streptozocin']);
export function isHighEmetic(p: PatientInput, d: Derived) {
  const ids = new Set(d.drugs.map((x) => x.id));
  return [...ids].some((i) => HEC.has(i)) || (p.dx.startsWith('br_') && ids.has('cyclophosphamide') && (ids.has('doxorubicin') || ids.has('epirubicin')));
}
export function assess(p: PatientInput): Assessment {
  const d = derive(p), issues = validate(p), fs = findings(p, d), models = runModels(p, d), L = d.lab;
  const overall = models.find((m) => m.scope === 'overall' && m.status === 'calculated') ?? null;
  const modules = d.modules.map((m) => MODULES[m]).filter(Boolean);
  const urgent: string[] = [];
  if (L.anc !== undefined && L.anc < 1) urgent.push(`ANC ${round(L.anc, 2)} ×10⁹/L (<1.0). Review before any myelosuppressive treatment.`);
  if (L.plt !== undefined && L.plt < 75) urgent.push(`Platelets ${round(L.plt, 0)} ×10⁹/L (<75). Review before treatment.`);
  if (L.bili !== undefined && L.bili > 2) urgent.push(`Bilirubin ${round(L.bili)} mg/dL (>2). Find the cause and check hepatic dose guidance.`);
  if (d.crcl !== null && d.crcl < 30) urgent.push(`CrCl ${Math.round(d.crcl)} mL/min (<30). Check every renally cleared drug.`);
  if (L.hb !== undefined && L.hb < 8) urgent.push(`Haemoglobin ${round(L.hb)} g/dL (<8). Assess symptoms and cause.`);
  if (L.k !== undefined && (L.k < 3 || L.k > 6)) urgent.push(`Potassium ${L.k} mmol/L. Correct urgently.`);
  if (L.na !== undefined && L.na < 125) urgent.push(`Sodium ${L.na} mmol/L (<125). Assess urgently.`);
  if (L.ca !== undefined && L.ca > 12) urgent.push(`Calcium ${round(L.ca)} mg/dL (>12). Treat before systemic therapy.`);
  if (p.flags.infection) urgent.push('Active infection recorded. Treat and reassess before systemic therapy.');
  if (d.ecog === 4) urgent.push('ECOG 4. Reconsider the aim of systemic therapy.');
  if (p.dpyd === 'def' && d.modules.includes('fluoropyrimidine')) urgent.push('DPYD variant or DPD deficiency with a fluoropyrimidine. Do not start without pharmacogenetic dose review.');
  if (d.crcl !== null && d.crcl < 30 && d.drugs.some((x) => x.id === 'capecitabine')) urgent.push('CrCl <30 mL/min: capecitabine should generally be avoided; some labels contraindicate it.');
  if (p.hbv === 'pos' && d.modules.includes('antiCD20')) urgent.push('Hepatitis B marker positive with an anti-CD20 antibody. Plan antiviral prophylaxis first.');
  if (p.flags.transplant && d.types.has('ici')) urgent.push('Transplant recipient with a checkpoint inhibitor. Discuss graft-loss risk first.');

  const mods: Modifier[] = [];
  for (const f of fs) {
    const notes = modules.flatMap((m) => m.risks.filter((r) => r[0] === f.key).map((r) => ({ drug: m.title, text: r[1] })));
    if (notes.length || GENERAL_ALWAYS.has(f.key)) mods.push({ finding: f, notes, general: GENERAL[f.key] });
  }
  // One line per renal / age concept: keep the most specific threshold that has a message.
  const dropped = new Set<string>();
  const drop = (weaker: string, stronger: string) => { const s = mods.find((m) => m.finding.key === stronger), i = mods.findIndex((m) => m.finding.key === weaker); if (s && i >= 0) { const w = mods[i]!; w.notes.forEach((n) => { if (!s.notes.some((x) => x.drug === n.drug)) s.notes.push(n); }); s.general ??= w.general; mods.splice(i, 1); dropped.add(weaker); } };
  drop('crcl80', 'crcl60'); drop('crcl60', 'crcl45'); drop('crcl45', 'crcl30'); drop('crcl60', 'crcl30'); drop('age61', 'age65'); drop('age65', 'age75'); drop('priorICI', 'priorIrAE'); drop('ckd', 'crcl60'); drop('ckd', 'crcl45'); drop('ckd', 'crcl30');

  // A factor the clinician ticked must never disappear silently, even when no drug module mentions it.
  const auto = new Set(['age65', 'age61', 'crcl80', 'crcl45', 'weightUnder77', 'bmi30', 'hbvUnknown', 'dpydUnknown', 'ugtUnknown']);
  const shownKeys = new Set(mods.map((m) => m.finding.key));
  const otherRecorded = fs.filter((f) => !shownKeys.has(f.key) && !auto.has(f.key) && (!dropped.has(f.key) || f.key === 'priorICI')).map((f) => f.label);
  for (const [id, label] of [['mi', 'Myocardial infarction'], ['hemi', 'Hemiplegia'], ['tumour2', 'Second solid tumour'], ['leuk', 'Second cancer: leukaemia'], ['lymph', 'Second cancer: lymphoma'], ['met6', 'Second metastatic tumour']] as const) if (p.charlson[id] && !(id === 'mi' && fs.some((f) => f.key === 'cad'))) otherRecorded.push(label);

  const missing: string[] = [];
  if (d.ecog === null) missing.push('ECOG'); if (d.h === null || d.w === null) missing.push('height / weight (BMI, BSA, CrCl)');
  for (const id of ['hb', 'tlc', 'anc', 'plt', 'creat', 'bili', 'ast', 'alt', 'alb'] as const) if (L[id] === undefined) missing.push(LABS.find((l) => l.id === id)!.short);
  if ((L.ast !== undefined && d.astX === null) || (L.alt !== undefined && d.altX === null)) missing.push('AST / ALT upper limit (×ULN not calculated)');
  if (!d.stage) missing.push('stage'); if (!comorbReviewed(p)) missing.push('comorbidities');
  const q = Object.values(p.q).filter((v) => !v || v === 'unknown').length; if (q) missing.push(`${q} of 5 quick questions`);

  const support: string[] = [];
  const fnDx = matchEvidence(p, d);
  if (p.fnRisk === 'high') support.push('Protocol febrile neutropenia risk ≥20%: ASCO recommends primary G-CSF prophylaxis.');
  else if (p.fnRisk === 'mid') support.push('Protocol febrile neutropenia risk 10–20%: decide on G-CSF from patient factors (age, previous FN, marrow reserve, comorbidity).');
  else if (p.fnRisk === 'low') support.push('Protocol febrile neutropenia risk <10%: routine primary G-CSF is not usually needed.');
  else if (d.cytotoxics.length || d.types.has('adc')) support.push('Febrile neutropenia risk category not entered. Confirm it from your protocol to decide on G-CSF.');
  if (isHighEmetic(p, d)) support.push('High emetic risk (MASCC/ESMO 2023): four-drug prophylaxis with NK₁ antagonist, 5-HT₃ antagonist, dexamethasone and olanzapine.');
  else if (p.emetic) support.push(`Emetic risk entered as ${p.emetic}. Use the matching MASCC/ESMO prophylaxis.`);
  if (d.age !== null && d.age >= 65 && (d.cytotoxics.length || d.types.has('ici') || d.types.has('targeted'))) support.push('Age ≥65: ASCO advises geriatric assessment to guide management.');
  if ((!p.hbv || p.hbv === 'unknown') && [...d.types].some((t) => !['endocrine', 'supportive'].includes(t))) support.push('Hepatitis B status not recorded. ASCO advises HBsAg, anti-HBc and anti-HBs testing before systemic anticancer therapy.');
  const cs = comorbReviewed(p) ? charlson(p.charlson) : null;
  return {
    p, d, issues, models, overall, overallIncomplete: overall ? null : models.find((m) => m.scope === 'overall' && m.status === 'incomplete') ?? null,
    specific: models.filter((m) => m.scope === 'specific' && m.status !== 'not_applicable'), otherRecorded, evidence: fnDx.shown, hiddenEvidence: fnDx.hidden, urgent: [...new Set(urgent)], modifiers: mods, modules, charlson: cs,
    tox: toxicityProfile(d), missing, support, intensityNote: p.intensity === 'reduced' ? 'A reduced starting dose is planned. The published rates below are for the trial dose.' : '',
  };
}
export const toxName = (id: string) => TOXICITIES[id]?.clinician ?? id;
