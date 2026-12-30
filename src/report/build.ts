import { PUBLICATIONS, TOXICITIES, SETTING_LABEL, settingsFor, DRUGS, type Evidence, type SettingId } from '../data';
import { STAGING } from '../data/staging';
import { NO_MODEL, toxName, type Assessment } from '../engine/assess';
import type { ModelResult } from '../engine/models';
import { CHARLSON, LABS, round } from '../engine/calc';
import { clean, type Block, type Doc } from './blocks';
export const APP_VERSION = '4.0.0';
const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const cut = (s: string, n: number) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…');
export function citation(pmid: string) { const p = PUBLICATIONS[pmid]!; return `${p.authors ? p.authors + ' ' : ''}${p.title}. ${p.journal} ${p.year}${p.cite ? ';' + p.cite : ''}. PMID ${pmid}. doi:${p.doi}`; }
const shortCite = (pmid: string) => { const p = PUBLICATIONS[pmid]!; return `${p.authors ? p.authors + ' ' : ''}${cut(p.title, 95)}. ${p.journal} ${p.year}. PMID ${pmid}`; };
export const drugLine = (c: { drug: string; dose: string; schedule: string }, i: number, a: Assessment) => `${a.d.drugs[i]?.name ?? DRUGS[c.drug]?.name}${c.dose ? ' ' + clean(c.dose) : ''}${c.schedule ? ', ' + clean(c.schedule).replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase()) : ''}`;
export const MAX_EVIDENCE = 3;
export const evidenceLine = (e: Evidence) => `**${e.population}** (${e.match === 'exact' ? 'same regimen' : 'related data'}). ${e.note}`.trim();
/** Verbatim excerpt from the abstract, positioned so that the first stated dose is visible. */
export function doseExcerpt(raw: string, n = 230) {
  const s = raw.replace(/^(METHODS|PATIENTS AND METHODS|MATERIALS AND METHODS|FINDINGS|RESULTS):\s*/, '').replace(/\(2\)/g, '²').replace(/\s\S*$/, (t) => (/[.)\]]$/.test(t) ? t : '…')); if (s.length <= n) return s;
  const i = s.search(/\d[\d.,]*\s?(mg|g|µg|μg|IU|Gy)\b|AUC|area under the/); if (i < 160) return cut(s, n);
  const from = s.indexOf(' ', Math.max(0, i - 70)) + 1; return '…' + cut(s.slice(from), n);
}
export const evidenceDose = (e: Evidence) => `Trial dosing: ${e.doseText ? `“${doseExcerpt(e.doseText)}”` : 'not stated in the abstract; see the full paper.'} Follow-up: ${e.followUp ? e.followUp.replace(/^(at a |at )/i, '').replace(/^M/, 'm') : 'not stated in the abstract'}.`;

function modelLines(m: ModelResult): string[] {
  return [`**${m.name}: ${m.score} of ${m.maxScore}${m.category ? ` – ${m.category} risk` : ''}**`, `**Endpoint:** ${m.endpoint}.`, `**Published risk for this score:** ${m.risk}.`, `**Applies to:** ${m.population}.`, `**Limits:** ${m.limitations.join(' ')}`];
}
export function clinicianReport(a: Assessment, now = new Date()): Doc {
  const { p, d } = a; const B: Block[] = []; const refs: string[] = []; const ref = (pmid: string) => { let i = refs.indexOf(pmid); if (i < 0) i = refs.push(pmid) - 1; return `[${i + 1}]`; };
  B.push({ t: 'title', text: 'Treatment toxicity assessment', sub: `Clinician report · ${day(now)} · OncoSafety OPD ${APP_VERSION} · Decision support only` });
  // 1
  B.push({ t: 'h2', text: '1. Patient summary' });
  const sys = d.dx ? STAGING[d.dx.staging] : undefined, setting = p.setting ? settingsFor(d.dx).find((s) => s.id === p.setting)?.label ?? SETTING_LABEL[p.setting as SettingId] : 'not entered';
  const tnm = [p.t, p.n, p.m].filter(Boolean).join(' ');
  const stage = [tnm, d.stage ? (/^(0|I|V)+[ABC]?\d?$/.test(d.stage) ? 'stage ' + d.stage : d.stage) : ''].filter(Boolean).join(', ');
  const renal = [d.lab.creat !== undefined ? `creatinine ${round(d.lab.creat, 2)} mg/dL` : '', d.cg !== null ? `CrCl ${Math.round(d.cg)} mL/min (Cockcroft–Gault)` : '', d.ckdepi !== null ? `eGFR ${Math.round(d.ckdepi)} mL/min/1.73 m² (CKD-EPI 2021)` : '', d.lab.egfr !== undefined ? `lab eGFR ${d.lab.egfr}` : ''].filter(Boolean).join('; ');
  const labs = LABS.filter((l) => !['creat', 'egfr'].includes(l.id) && d.lab[l.id] !== undefined).map((l) => `${l.short} ${round(d.lab[l.id]!, l.dp)}${['hb', 'alb', 'bili', 'mg', 'ca'].includes(l.id) ? ' ' + l.unit : ''}${l.id === 'ast' && d.astX ? ` (${round(d.astX)}× ULN)` : ''}${l.id === 'alt' && d.altX ? ` (${round(d.altX)}× ULN)` : ''}`).join('; ');
  const com = CHARLSON.filter((c) => p.charlson[c.id]).map((c) => c.label);
  const rows: string[][] = [
    ['Patient', [clean(p.label), d.age !== null ? `${d.age} years` : '', p.sex, d.ecog !== null ? `ECOG ${d.ecog}` : 'ECOG not entered'].filter(Boolean).join(', '), 'Build', d.bmi !== null ? `${d.h} cm, ${d.w} kg; BMI ${round(d.bmi)}; BSA ${round(d.bsa!, 2)} m² (Mosteller)` : 'height / weight not entered'],
    ['Diagnosis', [clean(d.dxName), clean(p.histology), clean(p.biomarkers)].filter(Boolean).join('; '), 'Stage', stage ? `${stage}${p.stageDetail ? '; ' + clean(p.stageDetail) : ''}. ${sys?.label}, ${sys?.edition}${d.autoStage ? '' : ' (clinician-selected)'}` : `${p.stageDetail ? clean(p.stageDetail) : 'not entered'}`],
    ['Setting', [setting, clean(p.line) ? `line ${clean(p.line)}` : '', p.priorTx ? 'previous: ' + clean(p.priorTx) : ''].filter(Boolean).join('; '), 'Charlson index', a.charlson === null ? 'comorbidities not reviewed' : `${a.charlson}${com.length ? ` (${com.join('; ')})` : ' (none recorded)'}. Excludes current cancer`],
    ['Kidney function', renal || 'not entered', 'Other labs', labs || 'not entered'],
  ];
  B.push({ t: 'table', kv: true, widths: [13, 37, 13, 37], rows });
  B.push({ t: 'p', text: `**Regimen: ${clean(d.regimenName)}**${d.isCustom ? ' (custom)' : ''}. ${d.components.length ? d.components.map((c, i) => drugLine(c, i, a)).join('; ') + '.' : 'No drug list.'}${(d.regimen?.cycle ?? clean(p.custom.cycle)) ? ` Cycle: ${d.regimen?.cycle ?? clean(p.custom.cycle)}.` : ''}${p.cycles ? ` Planned cycles: ${clean(p.cycles)}.` : ''}${d.radiation ? ' With radiotherapy.' : ''}${p.intensity ? ` Start dose: ${p.intensity}.` : ''}${p.doseNote ? ` ${clean(p.doseNote)}.` : ''} Confirm doses against your protocol.` });
  if (a.missing.length) B.push({ t: 'p', small: true, text: `**Not entered:** ${a.missing.join(', ')}. Nothing has been assumed to be normal.` });
  const warns = a.issues.filter((i) => i.level === 'warn');
  if (warns.length) B.push({ t: 'callout', tone: 'warn', title: 'Check these entries', text: warns.map((w) => w.msg) });
  // 2
  B.push({ t: 'h2', text: '2. Toxicity risk assessment' });
  if (a.urgent.length) B.push({ t: 'callout', tone: 'danger', title: 'Resolve before treatment', text: a.urgent });
  if (a.overall) { B.push({ t: 'callout', tone: 'info', text: modelLines(a.overall).map((l, i) => (i === 2 ? l + ' ' + a.overall!.refs.map(ref).join(' ') : l)) });
    B.push({ t: 'p', small: true, text: `**Items scored:** ${a.overall.items.filter((i) => i.points).map((i) => `${i.label} +${i.points}`).join('; ') || 'none'}.` }); }
  else { B.push({ t: 'p', text: `**${NO_MODEL}**` });
    if (a.overallIncomplete) B.push({ t: 'p', text: `${a.overallIncomplete.reason} Still needed: ${a.overallIncomplete.missing.join('; ')}.` }); }
  const sp = a.specific.filter((m) => m.status === 'calculated');
  if (sp.length) B.push({ t: 'table', head: ['Single-complication score', 'Result', 'Published risk and endpoint'], widths: [30, 18, 52], rows: sp.map((m) => [m.name, `${m.score}${m.category ? ` (${m.category.toLowerCase()})` : ''}`, `${m.risk}. ${m.endpoint}. ${m.refs.map(ref).join(' ')}`]) });
  const spInc = a.specific.filter((m) => m.status === 'incomplete');
  if (spInc.length) B.push({ t: 'p', small: true, text: spInc.map((m) => `${m.name} not calculated: needs ${m.missing.map((x) => x.charAt(0).toLowerCase() + x.slice(1)).join(', ')}.`).join(' ') });
  // 3
  B.push({ t: 'h2', text: '3. Regimen toxicity profile' });
  if (a.tox.common.length || a.tox.serious.length) {
    B.push({ t: 'ul', items: [`**Common:** ${a.tox.common.slice(0, 11).map(toxName).join('; ')}.`, `**Less common but serious:** ${a.tox.serious.slice(0, 9).map(toxName).join('; ') || 'see drug table'}.`] });
  } else B.push({ t: 'p', text: 'No curated toxicity profile is available for the drugs entered. Use the prescribing information.' });
  if (a.evidence.length) {
    B.push({ t: 'h3', text: 'Published rates for this regimen (group data, not this patient’s risk)' });
    if (a.intensityNote) B.push({ t: 'p', small: true, text: a.intensityNote });
    a.evidence.slice(0, MAX_EVIDENCE).forEach((e) => {
      B.push({ t: 'p', text: `${evidenceLine(e)} ${ref(e.pmid)}` });
      B.push({ t: 'table', head: ['Endpoint', 'Grade / attribution', 'Rate', e.comparatorArm ? `Comparator: ${e.comparatorArm}` : 'Comparator'], widths: [32, 34, 12, 22], rows: e.rates.map((r) => [r.label, r.endpoint, `**${r.value}**`, r.comparator || '–']) });
      B.push({ t: 'p', small: true, text: evidenceDose(e) });
    });
    if (a.evidence.length > MAX_EVIDENCE) B.push({ t: 'p', small: true, text: `${a.evidence.length - MAX_EVIDENCE} more published source(s) are listed in the app.` });
  } else B.push({ t: 'p', text: d.isCustom ? 'No published rates are shown for custom regimens, because drugs, doses or schedule may differ from any trial.' : 'No verified published rate is stored for this regimen in this diagnosis. This does not mean the risk is low.' });
  // 4
  B.push({ t: 'h2', text: '4. Patient-specific risk modifiers' });
  const mods = a.modifiers.filter((m) => !['hbvUnknown', 'dpydUnknown', 'ugtUnknown', 'weightUnder77'].includes(m.finding.key));
  if (mods.length) { B.push({ t: 'p', small: true, text: 'Qualitative flags. They are not added to any score or published rate.' });
    B.push({ t: 'ul', items: mods.map((m) => `**${m.finding.label}${m.finding.value ? ` (${m.finding.value})` : ''}.** ${[m.general, ...m.notes.slice(0, 3).map((n) => `${n.drug}: ${n.text}`)].filter(Boolean).join(' ')}`) }); }
  else if (!a.otherRecorded.length) B.push({ t: 'p', text: 'No risk modifier was identified from the data entered.' });
  if (a.otherRecorded.length) B.push({ t: 'p', text: `**Also recorded, with no regimen-specific note stored:** ${a.otherRecorded.join('; ')}.` });
  const unk = a.modifiers.filter((m) => ['dpydUnknown', 'ugtUnknown'].includes(m.finding.key));
  if (unk.length) B.push({ t: 'p', text: `**Not recorded:** ${unk.map((u) => u.finding.label.replace(' status not recorded', ' status')).join('; ')}. Relevant to this regimen; consider testing where available.` });
  // 5
  B.push({ t: 'h2', text: '5. Clinical considerations' });
  if (a.support.length) B.push({ t: 'ul', items: a.support });
  if (a.modules.length) B.push({ t: 'table', head: ['Drug or class', 'Before treatment', 'During treatment'], widths: [22, 39, 39], rows: a.modules.map((m) => [`**${m.title}**${m.refs[0] ? ' ' + ref(m.refs[0]) : ''}`, m.baseline.join('; '), m.monitoring.join('; ')]) });
  // 6
  B.push({ t: 'h2', text: '6. Evidence and limitations' });
  if (refs.length) B.push({ t: 'ul', small: true, items: refs.map((r, i) => `[${i + 1}] ${shortCite(r)}`) });
  B.push({ t: 'ul', small: true, items: [
    'Published rates come from trial populations and may not apply to this patient. Different doses and schedules are not equivalent.',
    'Rates were checked against PubMed abstracts (some against full text) on 30 December 2026. Drug toxicity lists are qualitative and should be read with current prescribing information.',
    'This tool does not replace clinical judgement, local protocols or pharmacist verification. It has not been clinically validated.',
  ] });
  return { kind: 'clinician', heading: 'Clinician report', blocks: B };
}

// ---------------- Patient counselling ----------------
// Order in which serious effects are listed for patients: time-critical and life-threatening first.
const PRIORITY = ['febrile_neutropenia', 'crs', 'icans', 'differentiation', 'vte', 'coronary', 'cardiac', 'ild', 'colitis', 'imm_hepatitis', 'endocrine', 'perforation', 'pulmonary', 'infusion', 'bleeding', 'arrhythmia', 'tls', 'imm_other', 'vod', 'neurotoxicity', 'infection', 'opportunistic', 'hepatotoxicity', 'hbv', 'nephrotoxicity', 'cystitis', 'hyperglycaemia'];
const COUNTS = ['neutropenia', 'anaemia', 'thrombocytopenia'];
export function patientReport(a: Assessment, now = new Date()): Doc {
  const { p, d } = a; const B: Block[] = [];
  const ici = d.types.has('ici'), rank = (s: string) => { const i = PRIORITY.indexOf(s); return i < 0 ? PRIORITY.length : i; };
  const common = a.tox.common.filter((c) => !(c === 'rash' && a.tox.common.includes('imm_skin'))), serious = a.tox.serious.slice().sort((x, y) => rank(x) - rank(y));
  const nCounts = common.filter((c) => COUNTS.includes(c)).length;
  const items: string[] = []; let countsDone = false;
  for (const c of common) {
    if (COUNTS.includes(c)) { if (countsDone) continue; countsDone = true; if (nCounts > 1) { items.push('Low blood counts, which can cause infection, tiredness, bruising or bleeding'); continue; } }
    if (c === 'infection' && countsDone) continue;
    if (c === 'neuropathy' && common.includes('cold_neuropathy')) { items.push('Numbness or tingling in hands and feet that can build up over time'); continue; }
    items.push(TOXICITIES[c]!.patient);
  }
  const ser = serious.filter((s) => !(s === 'infection' && serious.includes('febrile_neutropenia')) && !['adrenal'].includes(s)).slice(0, ici ? 7 : 6).map((s) => TOXICITIES[s]!.patient);
  B.push({ t: 'title', text: 'About your cancer treatment', sub: [clean(p.label) ? `Prepared for ${clean(p.label)}` : '', day(now)].filter(Boolean).join(' · ') });
  B.push({ t: 'h2', text: 'Your planned treatment' });
  const names = d.drugs.map((x) => x.name.replace(/ \(.*\)$/, ''));
  B.push({ t: 'p', text: `**${clean(d.regimenName)}**${names.length > 1 || (names[0] && names[0] !== d.regimenName) && !names.every((n) => d.regimenName.toLowerCase().includes(n.toLowerCase())) ? `: ${names.join(', ')}` : ''}${d.radiation ? ', with radiotherapy' : ''}.` });
  const cyc = d.regimen?.cycle ?? clean(p.custom.cycle), dm = cyc.match(/^(\d+)(?:[–-]\d+)? days/);
  if (dm || p.cycles) B.push({ t: 'p', text: [dm ? (Number(dm[1]) % 7 === 0 ? `The treatment is usually repeated every ${Number(dm[1]) / 7} week${dm[1] === '7' ? '' : 's'}.` : `The treatment is usually repeated every ${dm[1]} days.`) : /^Continuous/.test(cyc) ? '' : '', p.cycles ? `Planned number of cycles: ${clean(p.cycles)}.` : ''].filter(Boolean).join(' ') });
  if (/^Continuous/.test(cyc)) B.push({ t: 'p', text: 'This treatment is usually taken without a planned break. Take it exactly as your team tells you.' });
  B.push({ t: 'h2', text: 'Common side effects' });
  B.push(items.length ? { t: 'ul', items: items.slice(0, 8) } : { t: 'p', text: 'Your team will explain the side effects of this treatment.' });
  if (ser.length) { B.push({ t: 'h2', text: 'Less common but serious side effects' }); B.push({ t: 'ul', items: ser }); }
  const adv: string[] = []; const push = (s?: string) => { if (s && !adv.includes(s)) adv.push(s); };
  [...common.slice(0, 7), ...serious.slice(0, 3)].forEach((c) => push(TOXICITIES[c]!.advice));
  push('Tell your team about all medicines, herbal products and supplements you take.');
  const fetal = [...d.types].some((t) => ['cytotoxic', 'adc', 'imid', 'targeted', 'ici', 'antibody', 'endocrine', 'bispecific'].includes(t)) && (d.types.has('imid') || (d.age ?? 0) < (p.sex === 'male' ? 65 : 56));
  if (d.types.has('imid')) adv.unshift('This medicine can seriously harm an unborn baby. Follow the pregnancy-prevention advice your team gives you, whether you are a man or a woman.', TOXICITIES.vte!.advice);
  else if (fetal) adv.splice(3, 0, 'Avoid pregnancy, or getting a partner pregnant, during treatment. Ask how long to use contraception afterwards.');
  B.push({ t: 'h2', text: 'What you can do' }); B.push({ t: 'ul', items: [...[...new Set(adv)].slice(0, 7).filter((x) => !x.startsWith('Tell your team about all medicines')), 'Tell your team about all medicines, herbal products and supplements you take.'] });
  const urg: string[] = []; const seen = (s: string) => urg.some((u) => u.toLowerCase().includes(s));
  const cand = [...(common.some((c) => COUNTS.includes(c)) || serious.includes('febrile_neutropenia') ? ['neutropenia'] : []), ...(ici || d.modules.includes('tdxd') ? ['ild', 'colitis'] : []), ...[...new Set([...serious, ...common])].sort((x, y) => rank(x) - rank(y))];
  for (const c of cand) { const u = TOXICITIES[c]!.urgent; if (!u || urg.includes(u)) continue;
    if (c === 'pyrexia' || c === 'febrile_neutropenia' || c === 'infection') { if (seen('38°c')) continue; } if ((c === 'diarrhoea') && seen('diarrhoea')) continue; if (c === 'ild' && seen('breathlessness,')) continue; if (/chest pain/i.test(u) && seen('chest pain')) continue; if (/yellow eyes/i.test(u) && seen('yellow eyes')) continue; if (/confusion/i.test(u) && seen('confusion')) continue; if (/widespread rash/i.test(u) && seen('widespread rash')) continue; if (/breathless/i.test(u) && seen('breathless')) continue; if (/bleeding/i.test(u) && seen('bleeding')) continue; if (/little urine/i.test(u) && seen('little urine')) continue;
    urg.push(u); if (urg.length >= 8) break; }
  if (!urg.length) urg.push(TOXICITIES.neutropenia!.urgent, 'Difficulty breathing or chest pain', 'Any symptom that worries you');
  if (!seen('chest pain') && urg.length < 8) urg.push('Chest pain, or difficulty breathing');
  B.push({ t: 'callout', tone: 'danger', title: 'Contact the hospital straight away if you have', text: urg.map((u) => '• ' + u) });
  B.push({ t: 'h2', text: 'Blood tests and follow-up' });
  B.push({ t: 'ul', items: [d.types.has('cytotoxic') || d.types.has('adc') ? 'You will need blood tests before each treatment. Treatment may be delayed if your counts are low.' : 'You will need regular blood tests. Keep every appointment.', ...(d.types.has('ici') ? ['Thyroid, liver, kidney and sugar tests are checked regularly. Side effects can start months after treatment.'] : []), ...(d.modules.some((m) => ['anthracycline', 'her2', 'tdxd'].includes(m)) ? ['You will need a heart scan before treatment, and it may be repeated.'] : [])] });
  B.push({ t: 'h2', text: 'Emergency contact' });
  B.push(p.contact.trim() ? { t: 'p', text: `**${clean(p.contact)}**` } : { t: 'lines', label: 'Hospital phone:', count: 34 });
  B.push({ t: 'lines', label: 'Next appointment:', count: 34 });
  return { kind: 'patient', heading: 'Patient counselling', blocks: B };
}
export { cap };
