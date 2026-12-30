// Compiles the human-editable tables in /data into typed JSON used by the app. Fails on any broken reference.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULES } from '../data/safety-modules.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = (f) => path.join(root, 'data', f);
const errors = [];
const fail = (m) => errors.push(m);
const rows = (f, n) => fs.readFileSync(D(f), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
  const c = l.split('|').map((x) => x.trim());
  if (c.length !== n) fail(`${f}: ${c[0]} has ${c.length} columns, expected ${n}`);
  return c;
});
const list = (s, sep = ',') => (s ? s.split(sep).map((x) => x.trim()).filter(Boolean) : []);

const toxicities = Object.fromEntries(rows('toxicities.psv', 6).map(([id, clinician, patient, advice, urgent, monitor]) => [id, { id, clinician, patient, advice, urgent, monitor }]));
const moduleIds = new Set(MODULES.map((m) => m.id));
const drugs = {};
for (const [id, name, cls, type, common, serious, modules] of rows('drugs.psv', 7)) {
  if (drugs[id]) fail(`duplicate drug ${id}`);
  drugs[id] = { id, name, cls, type, common: list(common), serious: list(serious), modules: list(modules) };
  for (const t of [...drugs[id].common, ...drugs[id].serious]) if (!toxicities[t]) fail(`drug ${id}: unknown toxicity ${t}`);
  for (const m of drugs[id].modules) if (!moduleIds.has(m)) fail(`drug ${id}: unknown module ${m}`);
}
const diagnoses = rows('diagnoses.psv', 9).map(([id, name, group, cargSite, khoranaSite, staging, family, v32, aliases]) => ({ id, name, group, cargSite, khoranaSite, staging, family, v32: list(v32, ';'), aliases: list(aliases, ';') }));
const dxIds = new Set(diagnoses.map((d) => d.id));
if (dxIds.size !== diagnoses.length) fail('duplicate diagnosis id');
const SETTINGS = ['neo', 'adj', 'locally', 'def', 'metastatic', 'relapse', 'maint'];
const doseChecks = JSON.parse(fs.readFileSync(D('dose-checks.json'), 'utf8'));
const regimens = rows('regimens.psv', 8).map(([id, name, cycle, comps, ind, aliases, flags, note]) => {
  const components = list(comps, ';').map((c) => {
    const [drug, rest = ''] = c.split(/=(.*)/s); const [dose, schedule = ''] = rest.split('@');
    if (!drugs[drug]) fail(`regimen ${id}: unknown drug ${drug}`);
    return { drug, dose, schedule, confirmedIn: doseChecks[id]?.[drug] ?? null };
  });
  const indications = [];
  for (const part of list(ind, ';')) {
    const [dxs, sets] = part.split(':');
    for (const dx of list(dxs)) { if (!dxIds.has(dx)) fail(`regimen ${id}: unknown diagnosis ${dx}`);
      for (const s of list(sets, '+')) { if (!SETTINGS.includes(s)) fail(`regimen ${id}: unknown setting ${s}`); indications.push({ dx, setting: s }); } }
  }
  const f = list(flags);
  return { id, name, cycle, components, indications, aliases: list(aliases, /;(?! )/), radiation: f.includes('rt'), specialist: f.includes('specialist'), note };
});
const regIds = new Set(regimens.map((r) => r.id));
if (regIds.size !== regimens.length) fail('duplicate regimen id');

// [group, printed definition]. Endpoint classes stay separate: they must never be pooled or compared.
const TYPES = {
  TR3: ['overall', 'Treatment-related, grade ≥3'], TR34: ['overall', 'Treatment-related, grade 3–4'], TR35: ['overall', 'Treatment-related, grade 3–5'],
  AE3: ['overall', 'Any cause, grade ≥3'], AE34: ['overall', 'Any cause, grade 3–4'], TE3: ['overall', 'Treatment-emergent, grade ≥3'], TE34: ['overall', 'Treatment-emergent, grade 3–4'],
  AN3: ['overall', 'Grade ≥3 (attribution not stated in abstract)'], AN34: ['overall', 'Grade 3–4 (attribution not stated in abstract)'], AN35: ['overall', 'Grade 3–5 (attribution not stated in abstract)'], AN3o: ['overall', 'Grade 3 (attribution not stated in abstract)'],
  G2: ['specific', 'Grade ≥2'], G23: ['specific', 'Grade 2–3'], G24: ['specific', 'Grade 2–4'], G3: ['specific', 'Grade ≥3'], G3o: ['specific', 'Grade 3'], G34: ['specific', 'Grade 3–4'], G35: ['specific', 'Grade 3–5'], G4: ['specific', 'Grade 4'], G5: ['specific', 'Grade 5 (fatal)'], GR35: ['specific', 'Treatment-related, grade 3–5'],
  TR3s: ['specific', 'Treatment-related, grade ≥3'], TR34s: ['specific', 'Treatment-related, grade 3–4'], AE34s: ['specific', 'Any cause, grade 3–4'], TE34s: ['specific', 'Treatment-emergent, grade 3–4'],
  HG: ['specific', 'High grade (3–4)'], MAJ: ['specific', '“Major” toxicity as defined in the trial'], CSIG: ['specific', 'Clinically significant, as defined in the trial'], SEV: ['specific', 'Severe, as defined in the trial'], HAEM: ['specific', 'Haematological toxicity, as reported in abstract'],
  NS: ['specific', 'Grade not stated in abstract'], ANY: ['specific', 'Any grade'], TRANY: ['specific', 'Treatment-related, any grade'], TEANY: ['specific', 'Treatment-emergent, any grade'],
  SAE: ['serious', 'Serious adverse event'], RSAE: ['serious', 'Related serious adverse event'], TD: ['serious', 'Treatment-related death'], FAE: ['serious', 'Fatal adverse event, any cause'], LATE: ['serious', 'Late toxicity, grade 3–4'], OTH: ['serious', 'Other safety endpoint'],
};
const publications = JSON.parse(fs.readFileSync(D('publications.json'), 'utf8'));
const H = ['br_hrpos', 'br_her2', 'br_tnbc', 'br_other'], HN = ['hnscc', 'oral', 'oropharynx', 'hypopharynx', 'larynx', 'sinonasal'], OV = ['ovarian', 'fallopian', 'peritoneal'];
// Published rates are only shown for a patient whose diagnosis is in the trial population. First match wins.
const POP = [
  [/uveal/i, ['uveal']], [/lung or GI neuroendocrine|GEP-NET/i, ['gepnet', 'pnet', 'pulm_carcinoid']], [/pancreatic cancer/i, ['pdac']], [/biliary/i, ['icca', 'ecca_d', 'ecca_p', 'gallbladder', 'ampullary']],
  [/anal squamous/i, ['anal']], [/hepatocellular/i, ['hcc']], [/oesophageal|gastric|GEJ/i, ['gastric', 'gej', 'esophageal']], [/colorectal|colon/i, ['colon', 'rectal']], [/nasopharyngeal/i, ['nasopharynx']],
  [/HER2-positive|HER2-positive breast/i, ['br_her2', 'br_other']], [/HR-positive/i, ['br_hrpos', 'br_other']], [/TNBC/i, ['br_tnbc', 'br_other']], [/HER2-low/i, ['br_hrpos', 'br_tnbc', 'br_other']], [/breast/i, H],
  [/NSCLC/, ['nsclc']], [/SCLC/, ['sclc']], [/mesothelioma/i, ['mesothelioma']], [/HNSCC/, HN], [/ovarian/i, OV], [/cervical/i, ['cervical']], [/endometrial/i, ['endometrial']], [/trophoblastic/i, ['gtn']],
  [/prostate|mCRPC/i, ['prostate']], [/urothelial|bladder/i, ['bladder', 'utuc', 'urethral']], [/renal cell/i, ['rcc']], [/large B-cell/i, ['dlbcl']], [/Hodgkin/, ['hl']], [/Indolent and mantle/i, ['fl', 'mcl', 'mzl', 'wm']], [/follicular lymphoma/i, ['fl']], [/T-cell lymphoma/i, ['ptcl']],
  [/myeloma/i, ['mm', 'pcl']], [/AML/, ['aml']], [/ALL\b/, ['all', 'ball']], [/CLL/, ['cll']], [/osteosarcoma/i, ['osteosarcoma']], [/soft tissue sarcoma/i, ['sts', 'ut_sarcoma', 'phyllodes']], [/melanoma/i, ['melanoma']], [/differentiated thyroid/i, ['thyroid_dtc']], [/medullary thyroid/i, ['thyroid_mtc']], [/glioblastoma/i, ['gbm']],
];
const REVIEWED = '2026-12-30';
const evidence = rows('evidence.psv', 7).map(([id, pmid, regs, match, note, population, rates]) => {
  if (!publications[pmid]) fail(`evidence ${id}: PMID ${pmid} not in publications.json`);
  for (const r of list(regs, ';')) if (!regIds.has(r)) fail(`evidence ${id}: unknown regimen ${r}`);
  if (!['exact', 'related'].includes(match)) fail(`evidence ${id}: match ${match}`);
  const pop = POP.find(([re]) => re.test(population)); if (!pop) fail(`evidence ${id}: population not mapped: ${population}`);
  let comparator = '';
  const parsed = list(rates, ';').map((r) => {
    const [type, rest] = r.split(/:(.*)/s); const [label, value] = rest.split(/=(.*)/s); const [v, c = ''] = value.split(/\/(.*)/s);
    if (!TYPES[type]) fail(`evidence ${id}: unknown endpoint type ${type}`);
    const m = c.match(/^(.*?)\s+with\s+(.*)$/s); if (m) comparator = m[2];
    return { group: TYPES[type]?.[0], endpoint: TYPES[type]?.[1], label, value: v, comparator: m ? m[1] : c };
  });
  const p = publications[pmid];
  return { id, pmid, regimens: list(regs, ';'), match, note, population, dx: pop ? pop[1] : [], comparatorArm: comparator, rates: parsed, source: ['ev_ratify', 'ev_echelon1', 'ev_echelon1_c'].includes(id) ? 'full text' : 'abstract', doseText: p?.doseText ?? null, followUp: p?.followUp ?? null, reviewed: REVIEWED };
});
for (const m of MODULES) for (const r of m.refs) if (!publications[r]) fail(`module ${m.id}: PMID ${r} missing`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const out = path.join(root, 'src/data/generated'); fs.mkdirSync(out, { recursive: true });
const w = (n, o) => fs.writeFileSync(path.join(out, n), JSON.stringify(o));
w('toxicities.json', toxicities); w('drugs.json', drugs); w('diagnoses.json', diagnoses); w('regimens.json', regimens); w('evidence.json', evidence); w('publications.json', publications); w('modules.json', Object.fromEntries(MODULES.map((m) => [m.id, m])));
console.log(`data: ${diagnoses.length} diagnoses, ${regimens.length} regimens, ${Object.keys(drugs).length} drugs, ${evidence.length} evidence records (${evidence.reduce((a, e) => a + e.rates.length, 0)} rates), ${MODULES.length} safety modules, ${Object.keys(publications).length} publications`);
