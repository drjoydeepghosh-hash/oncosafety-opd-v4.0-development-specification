import { useMemo, type ReactNode } from 'react';
import { DIAGNOSES, DRUGS, DX, MODULES, REG, REGIMENS, regimensFor, settingsFor, SETTING_LABEL, type SettingId } from '../data';
import { STAGING } from '../data/staging';
import { CHARLSON, charlson, LABS, round, type LabId } from '../engine/calc';
import { FLAGS } from '../engine/flags';
import { carg, cargBc } from '../engine/models';
import { derive, type CustomDrug, type Issue, type PatientInput, type YNU as Y } from '../engine/patient';
import { Check, Combo, Seg, Select, Text, YNU, type Opt } from './fields';

const DX_OPTS: Opt[] = DIAGNOSES.map((d) => ({ id: d.id, label: d.name, group: d.group, search: [...d.aliases, ...d.v32].join(' ') }));
const DRUG_OPTS: Opt[] = [...Object.values(DRUGS).map((d) => ({ id: d.id, label: d.name, sub: d.cls, search: d.cls })).sort((a, b) => a.label.localeCompare(b.label)), { id: 'other', label: 'Drug not listed', sub: 'Type the name and choose its class' }];
const TYPES = [['cytotoxic', 'Cytotoxic chemotherapy'], ['targeted', 'Targeted (small molecule)'], ['antibody', 'Monoclonal antibody'], ['adc', 'Antibody–drug conjugate'], ['ici', 'Checkpoint inhibitor'], ['bispecific', 'Bispecific antibody'], ['cellular', 'Cellular therapy'], ['endocrine', 'Endocrine'], ['imid', 'Immunomodulatory drug'], ['proteasome', 'Proteasome inhibitor'], ['supportive', 'Supportive drug or steroid'], ['other', 'Other']].map(([id, label]) => ({ id: id!, label: label! }));
const list = (a: string[]) => a.map((x) => ({ id: x, label: x }));
const S = ({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) => <section className="card"><h2>{title}</h2>{note && <p className="note">{note}</p>}{children}</section>;
const compSummary = (id: string) => REG[id]!.components.map((c) => DRUGS[c.drug]!.name).join(' + ');
export const regimenDoseText = (id: string) => { const r = REG[id]!; return r.components.map((c) => `${DRUGS[c.drug]!.name} ${c.dose}${c.schedule ? ', ' + c.schedule : ''}`); };

export function Form({ p, set, issues, showErr, notice, setNotice, searchAll, setSearchAll }: { p: PatientInput; set: (f: (p: PatientInput) => PatientInput) => void; issues: Issue[]; showErr: boolean; notice: string; setNotice: (s: string) => void; searchAll: boolean; setSearchAll: (b: boolean) => void }) {
  const d = useMemo(() => derive(p), [p]);
  const u = (x: Partial<PatientInput>) => set((o) => ({ ...o, ...x }));
  // Required-field messages wait for Generate; wrong values are flagged at once.
  const err = (f: string) => issues.find((i) => i.field === f && i.level === 'error' && (showErr || !/^(Enter|Select|Add|Choose)/.test(i.msg)))?.msg;
  const warn = (f: string) => issues.filter((i) => i.field === f && i.level === 'warn').map((i) => i.msg).join(' ');
  const dx = DX[p.dx], sys = dx ? STAGING[dx.staging]! : undefined;
  const settings = settingsFor(dx);
  const curated = useMemo(() => (p.dx ? regimensFor(p.dx, p.setting) : []), [p.dx, p.setting]);
  const anyForDx = useMemo(() => (p.dx ? regimensFor(p.dx, '').length : 0), [p.dx]);
  const regOpts: Opt[] = useMemo(() => {
    const src = searchAll ? REGIMENS : curated.slice();
    if (!searchAll && p.regimen && p.regimen !== 'custom' && REG[p.regimen] && !src.some((r) => r.id === p.regimen)) src.unshift(REG[p.regimen]!);
    const grp = (r: (typeof REGIMENS)[number]) => { if (searchAll) return r.indications.some((i) => i.dx === p.dx) ? 'Listed for this diagnosis' : 'Listed for other diagnoses'; const s = r.indications.find((i) => i.dx === p.dx && (!p.setting || i.setting === p.setting)); return s ? settingsFor(dx).find((x) => x.id === s.setting)?.label ?? SETTING_LABEL[s.setting as SettingId] : 'Current selection'; };
    const order = searchAll ? ['Listed for this diagnosis', 'Listed for other diagnoses'] : ['Current selection', ...settings.map((s) => s.label)];
    return [...src.map((r) => ({ id: r.id, label: r.name, group: grp(r), sub: compSummary(r.id), search: r.aliases.join(' ') + ' ' + compSummary(r.id) })).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group)), { id: 'custom', label: 'Custom regimen', group: 'Not listed', sub: 'Choose drugs, doses and schedule yourself', search: 'other own build' }];
  }, [curated, searchAll, p.dx, p.setting, p.regimen]);

  const setDx = (id: string) => set((o) => {
    const n = DX[id], old = DX[o.dx]; const msgs: string[] = []; const x: PatientInput = { ...o, dx: id };
    if (n?.staging !== old?.staging) { if (o.t || o.n || o.m || o.stage) msgs.push('stage'); Object.assign(x, { t: '', n: '', m: '', stage: '' }); }
    if (o.setting && !settingsFor(n).some((s) => s.id === o.setting)) { x.setting = ''; msgs.push('setting'); }
    if (o.regimen && o.regimen !== 'custom' && !REG[o.regimen]?.indications.some((i) => i.dx === id)) { x.regimen = ''; msgs.push('regimen'); }
    setNotice(msgs.length ? `Diagnosis changed. ${msgs.join(', ').replace(/^./, (c) => c.toUpperCase())} cleared because ${msgs.length > 1 ? 'they do' : 'it does'} not fit the new diagnosis.` : '');
    return x;
  });
  const setSetting = (s: string) => { u({ setting: s }); };
  const setReg = (id: string) => { setNotice(''); set((o) => ({ ...o, regimen: id, cisMg: '', custom: id === 'custom' && !o.custom.drugs.length ? { ...o.custom, drugs: [{ drug: '', name: '', cls: '', dose: '', schedule: '' }] } : o.custom })); };
  const customise = () => set((o) => { const r = REG[o.regimen]!; return { ...o, regimen: 'custom', custom: { name: `${r.name} (modified)`, basedOn: r.id, cycle: r.cycle, radiation: r.radiation, drugs: r.components.map((c) => ({ drug: c.drug, name: '', cls: '', dose: c.dose, schedule: c.schedule })) } }; });
  const cd = (i: number, x: Partial<CustomDrug>) => set((o) => ({ ...o, custom: { ...o.custom, drugs: o.custom.drugs.map((c, j) => (j === i ? { ...c, ...x } : c)) } }));
  const lab = (id: LabId, x: { v?: string; u?: string }) => set((o) => ({ ...o, labs: { ...o.labs, [id]: { v: o.labs[id]?.v ?? '', u: o.labs[id]?.u ?? LABS.find((l) => l.id === id)!.unit, ...x } } }));
  const cond = (id: string, on: boolean) => set((o) => { const c = { ...o.charlson, [id]: on }; if (on) CHARLSON.find((x) => x.id === id)?.excludes?.forEach((e) => { c[e] = false; }); return { ...o, charlson: c }; });
  const riskKeys = useMemo(() => new Set(d.modules.flatMap((m) => MODULES[m]?.risks.map((r) => r[0]) ?? [])), [d.modules.join()]);
  const flags = FLAGS.filter((f) => f.always || p.flags[f.id] || riskKeys.has(f.id === 'angina' ? 'cad' : f.id));
  const cg = carg(p, d), bc = cargBc(p, d), cis = d.drugs.some((x) => x.id === 'cisplatin');
  const needHbv = [...d.types].some((t) => !['endocrine', 'supportive'].includes(t));
  const cisC = d.components.find((c) => c.drug === 'cisplatin'), perM2 = cisC && /^Day 1$/i.test(cisC.schedule) ? cisC.dose.match(/^(\d+) mg\/m²/)?.[1] : undefined;
  const cisEst = perM2 && d.bsa ? Math.round(Number(perM2) * d.bsa) : null;
  const labRow = (id: LabId) => { const l = LABS.find((x) => x.id === id)!, e = p.labs[id], us = Object.keys(l.units), er = err('lab-' + id);
    return <div className={`field lab${er ? ' bad' : ''}`} key={id}><label htmlFor={'lab-' + id}>{l.name}</label><div className="with-unit"><input id={'lab-' + id} type="text" inputMode="decimal" autoComplete="off" value={e?.v ?? ''} aria-invalid={!!er} onChange={(x) => lab(id, { v: x.target.value })} />{us.length > 1 ? <select aria-label={`${l.name} unit`} value={e?.u || l.unit} onChange={(x) => lab(id, { u: x.target.value })}>{us.map((k) => <option key={k}>{k}</option>)}</select> : <span className="unit">{l.unit}</span>}</div>{er && <p className="err">{er}</p>}</div>; };

  return <form className="form" onSubmit={(e) => e.preventDefault()} autoComplete="off" noValidate>
    <S title="Cancer and stage">
      <div className="grid">
        <Combo id="dx" label="Cancer diagnosis" value={p.dx} on={setDx} opts={DX_OPTS} ph="Search or choose a cancer" error={err('dx')} empty="No match. Choose “Other malignancy (specify)” to type a diagnosis." />
        {p.dx === 'other' && <Text id="customDx" wide label="Diagnosis (type)" value={p.customDx} on={(v) => u({ customDx: v })} error={err('customDx')} />}
        <Text label="Histology / subtype" value={p.histology} on={(v) => u({ histology: v })} />
        <Text label="Biomarkers" value={p.biomarkers} on={(v) => u({ biomarkers: v })} />
        <Select id="setting" label="Treatment setting" value={p.setting} on={setSetting} opts={settings} blank="Any setting" hint={warn('setting') && <span className="warnt">{warn('setting')}</span>} />
        <Text label="Treatment line" value={p.line} on={(v) => u({ line: v })} />
      </div>
      {sys && <div className="stage" data-testid="staging"><h3>{sys.label}</h3><p className="note">{sys.edition}. {sys.note}</p><div className="grid three">
        {sys.T && <><Select id="t" label="T" value={p.t} on={(v) => u({ t: v })} opts={list(sys.T)} /><Select id="n" label="N" value={p.n} on={(v) => u({ n: v })} opts={list(sys.N!)} /><Select id="m" label="M" value={p.m} on={(v) => u({ m: v })} opts={list(sys.M!)} /></>}
        {d.autoStage ? <div className="field wide"><span className="lbl">Stage group (calculated)</span><output data-testid="auto-stage" className="auto">Stage {d.autoStage}</output></div>
          : <Select id="stage" wide label={`${sys.stageLabel}${sys.group ? ' (choose if T, N, M are incomplete)' : ''}`} value={p.stage} on={(v) => u({ stage: v })} opts={list(sys.stages)} />}
        <Text wide label="Stage details (optional)" value={p.stageDetail} on={(v) => u({ stageDetail: v })} />
      </div></div>}
    </S>

    <S title="Regimen">
      {notice && <p className="notice" role="status">{notice}</p>}
      {!p.dx ? <p className="note">Choose a cancer first to see its regimens, or turn on “Search all regimens”.</p> : !anyForDx && !searchAll ? <p className="notice" data-testid="no-regimen">No curated regimen is stored for this diagnosis. Use a custom regimen, or search all regimens.</p> : !curated.length && !searchAll ? <p className="notice" data-testid="no-regimen">No curated regimen is stored for this diagnosis in this setting. Clear the setting, search all regimens, or use a custom regimen.</p> : null}
      <div className="grid"><Combo id="regimen" label="Regimen" value={p.regimen} on={setReg} opts={regOpts} ph="Search regimen or drug" error={err('regimen')} empty="No match. Turn on “Search all regimens” or use a custom regimen." hint={warn('regimen') && <span className="warnt">{warn('regimen')}</span>} /></div>
      <div className="row"><Check label="Search all regimens" checked={searchAll} on={setSearchAll} />{p.regimen !== 'custom' && <button type="button" className="link" onClick={() => setReg('custom')}>Build custom regimen</button>}</div>
      {d.regimen && <div className="regcard" data-testid="regimen-card">{d.regimen.components.length > 0 && <ul>{regimenDoseText(d.regimen.id).map((t) => <li key={t}>{t}</li>)}</ul>}<p className="note">Cycle: {d.regimen.cycle}.{d.regimen.note ? ' ' + d.regimen.note : ''} {d.regimen.specialist ? 'Specialist or centre-specific protocol. ' : ''}Reference schedule: confirm against your protocol.</p>{d.regimen.components.length > 0 && <button type="button" className="link" onClick={customise}>Change drugs, doses or schedule</button>}</div>}
      {p.regimen === 'custom' && <div className="custom" data-testid="custom"><div className="grid"><Text label="Regimen name" value={p.custom.name} on={(v) => u({ custom: { ...p.custom, name: v } })} /><Text label="Cycle length" ph="21 days" value={p.custom.cycle} on={(v) => u({ custom: { ...p.custom, cycle: v } })} /></div>
        {p.custom.drugs.map((c, i) => <div className="drug" key={i}><div className="grid"><Combo id={`cd-${i}`} label={`Drug ${i + 1}`} value={c.drug || (c.name || c.cls ? 'other' : '')} on={(v) => cd(i, v === 'other' ? { drug: '', name: c.name || ' ', cls: c.cls } : { drug: v, name: '', cls: '' })} opts={DRUG_OPTS} ph="Search drug" empty="No match. Choose “Drug not listed”." />
          {!c.drug && (c.name || c.cls) ? <><Text label="Drug name" value={c.name.trimStart()} on={(v) => cd(i, { name: v || ' ' })} /><Select label="Drug class" value={c.cls} on={(v) => cd(i, { cls: v as CustomDrug['cls'] })} opts={TYPES} /></> : null}
          <Text label="Dose" ph="75 mg/m² IV" value={c.dose} on={(v) => cd(i, { dose: v })} /><Text label="Days / schedule" ph="Day 1" value={c.schedule} on={(v) => cd(i, { schedule: v })} /></div>
          <button type="button" className="link danger" onClick={() => u({ custom: { ...p.custom, drugs: p.custom.drugs.filter((_, j) => j !== i) } })}>Remove drug {i + 1}</button></div>)}
        <div className="row"><button type="button" className="btn small" onClick={() => u({ custom: { ...p.custom, drugs: [...p.custom.drugs, { drug: '', name: '', cls: '', dose: '', schedule: '' }] } })}>Add drug</button><Check label="With radiotherapy" checked={p.custom.radiation} on={(v) => u({ custom: { ...p.custom, radiation: v } })} /></div>
        <p className="note">Published trial rates are not carried over to a custom regimen.</p></div>}
      <div className="grid"><Text label="Planned cycles" value={p.cycles} on={(v) => u({ cycles: v })} /><Select id="intensity" label="Starting dose" value={p.intensity} on={(v) => u({ intensity: v as PatientInput['intensity'] })} opts={[{ id: 'standard', label: 'Standard dose' }, { id: 'reduced', label: 'Reduced from the start' }]} />
        <Text label="Dose changes (optional)" value={p.doseNote} on={(v) => u({ doseNote: v })} /><Text label="Previous treatment" value={p.priorTx} on={(v) => u({ priorTx: v })} />
        <Select id="fnRisk" label="Protocol febrile neutropenia risk" value={p.fnRisk} on={(v) => u({ fnRisk: v })} blank="Not entered" opts={[{ id: 'high', label: 'High (≥20%)' }, { id: 'mid', label: 'Intermediate (10–20%)' }, { id: 'low', label: 'Low (<10%)' }, { id: 'na', label: 'Not applicable' }]} />
        <Select id="emetic" label="Emetic risk" value={p.emetic} on={(v) => u({ emetic: v })} blank="Not entered" opts={list(['high', 'moderate', 'low', 'minimal'])} /></div>
    </S>

    <S title="Patient" note="Name is optional. Nothing is saved or sent.">
      <div className="grid"><Text label="Name or ID (optional)" value={p.label} on={(v) => u({ label: v })} /><Text id="age" num label="Age" unit="years" value={p.age} on={(v) => u({ age: v })} error={err('age')} />
        <Select id="sex" label="Sex" value={p.sex} on={(v) => u({ sex: v as PatientInput['sex'] })} opts={[{ id: 'female', label: 'Female' }, { id: 'male', label: 'Male' }]} error={err('sex')} hint={warn('sex') && <span className="warnt">{warn('sex')}</span>} />
        <Select id="ecog" label="ECOG" value={p.ecog} on={(v) => u({ ecog: v })} opts={['0 – Fully active', '1 – Restricted in strenuous activity', '2 – Up and about >50% of the day', '3 – In bed or chair >50% of the day', '4 – Completely disabled'].map((label, i) => ({ id: String(i), label }))} />
        <Text id="height" num label="Height" unit="cm" value={p.height} on={(v) => u({ height: v })} error={err('height')} /><Text id="weight" num label="Weight" unit="kg" value={p.weight} on={(v) => u({ weight: v })} error={err('weight')} /></div>
      {d.bmi !== null && <p className="calc" data-testid="bmi">BMI <b>{round(d.bmi)}</b> kg/m² · BSA <b>{round(d.bsa!, 2)}</b> m² (Mosteller)</p>}
    </S>

    <S title="Five quick questions" note="A rapid screen. The answers are flags, not a score.">
      {([['fall', 'Fall in the previous 6 months?'], ['adl', 'Needs assistance with daily activities?'], ['weight', 'Significant recent unintentional weight loss?'], ['mobility', 'Reduced mobility or difficulty walking?'], ['tox', 'Significant toxicity during previous anticancer treatment?']] as const).map(([k, l]) => <Seg key={k} label={l} value={p.q[k]} on={(v) => u({ q: { ...p.q, [k]: v as Y } })} opts={YNU} />)}
    </S>

    {cg.status !== 'not_applicable' && <S title="CARG questions" note="This patient fits the CARG chemotherapy toxicity tool. Dose, falls, haemoglobin and creatinine are taken from the other sections."><div className="grid">
      <Select id="carg-hearing" label="Hearing (with aid if used)" value={p.carg.hearing} on={(v) => u({ carg: { ...p.carg, hearing: v } })} opts={[['excellent', 'Excellent'], ['good', 'Good'], ['fair', 'Fair'], ['poor', 'Poor'], ['deaf', 'Totally deaf']].map(([id, label]) => ({ id: id!, label: label! }))} />
      <Select id="carg-meds" label="Taking own medicines" value={p.carg.meds} on={(v) => u({ carg: { ...p.carg, meds: v } })} opts={[{ id: 'none', label: 'Without help' }, { id: 'some', label: 'With some help' }, { id: 'unable', label: 'Completely unable' }]} />
      <Select id="carg-walk" label="Walking one block" value={p.carg.walk} on={(v) => u({ carg: { ...p.carg, walk: v } })} opts={[{ id: 'not', label: 'Not limited' }, { id: 'little', label: 'Limited a little' }, { id: 'lot', label: 'Limited a lot' }]} />
      <Select id="carg-social" label="Health limits social activity" value={p.carg.social} on={(v) => u({ carg: { ...p.carg, social: v } })} opts={[['none', 'None of the time'], ['little', 'A little of the time'], ['some', 'Some of the time'], ['most', 'Most of the time'], ['all', 'All of the time']].map(([id, label]) => ({ id: id!, label: label! }))} /></div></S>}
    {bc.status !== 'not_applicable' && <S title="CARG-BC questions" note="This patient fits the CARG breast cancer score. Falls and haemoglobin are taken from the other sections."><div className="grid">
      <Select id="bc-stage" label="Breast cancer stage" value={p.cargbc.stage} on={(v) => u({ cargbc: { ...p.cargbc, stage: v } })} opts={[{ id: '1', label: 'Stage I' }, { id: '23', label: 'Stage II or III' }]} /></div>
      {([['duration', 'Planned treatment longer than 3 months?'], ['lft', 'Any liver function test outside the normal range?'], ['mile', 'Limited in walking more than a mile?'], ['crisis', 'In a crisis, only some, little or no one to give good advice?']] as const).map(([k, l]) => <Seg key={k} label={l} value={p.cargbc[k]} on={(v) => u({ cargbc: { ...p.cargbc, [k]: v } })} opts={YNU} />)}</S>}

    <S title="Laboratory results" note="Leave blank if not available. Missing values are never assumed normal.">
      <div className="grid">{(['hb', 'tlc', 'anc', 'plt', 'creat', 'egfr', 'bili', 'alb', 'ast', 'alt'] as const).map(labRow)}<Text id="astUln" num label="AST upper limit (your lab)" unit="U/L" value={p.astUln} on={(v) => u({ astUln: v })} error={err('astUln')} /><Text id="altUln" num label="ALT upper limit (your lab)" unit="U/L" value={p.altUln} on={(v) => u({ altUln: v })} error={err('altUln')} /></div>
      {(d.cg !== null || d.ckdepi !== null) && <p className="calc" data-testid="renal">{d.cg !== null ? <>CrCl <b>{Math.round(d.cg)}</b> mL/min (Cockcroft–Gault, for drug dosing)</> : 'CrCl needs weight'} · {d.ckdepi !== null && <>eGFR <b>{Math.round(d.ckdepi)}</b> mL/min/1.73 m² (CKD-EPI 2021)</>}</p>}
      <details><summary>More tests: sodium, potassium, magnesium, calcium, ALP, CRP</summary><div className="grid">{(['na', 'k', 'mg', 'ca', 'alp', 'crp'] as const).map(labRow)}</div></details>
    </S>

    <S title="Comorbidities" note="Charlson index, original weights. Do not count the cancer being treated.">
      <div className="checks">{CHARLSON.map((c) => <Check key={c.id} label={c.label} hint={c.hint} checked={!!p.charlson[c.id]} on={(v) => cond(c.id, v)} />)}</div>
      <div className="row"><Check label="Comorbidities reviewed: nothing else to add" checked={!!p.flags.reviewed} on={(v) => u({ flags: { ...p.flags, reviewed: v } })} /><p className="calc" data-testid="charlson">Charlson index <b>{charlson(p.charlson)}</b></p></div>
    </S>

    <S title="Additional risk factors" note={d.drugs.length ? 'Shown for this regimen. These are not part of the Charlson index.' : 'More items appear once a regimen is chosen.'}>
      <div className="grid">
        {needHbv && <Select id="hbv" label="Hepatitis B (HBsAg / anti-HBc)" value={p.hbv} on={(v) => u({ hbv: v })} blank="Not recorded" opts={[{ id: 'neg', label: 'Both negative' }, { id: 'pos', label: 'Either positive' }]} />}
        {d.modules.includes('fluoropyrimidine') && <Select id="dpyd" label="DPYD / DPD status" value={p.dpyd} on={(v) => u({ dpyd: v })} blank="Not recorded" opts={[{ id: 'normal', label: 'Normal' }, { id: 'def', label: 'Variant / deficient' }]} />}
        {(riskKeys.has('ugtPoor') || riskKeys.has('ugtUnknown')) && <Select id="ugt" label="UGT1A1 status" value={p.ugt} on={(v) => u({ ugt: v })} blank="Not recorded" opts={[{ id: 'normal', label: 'Normal or intermediate' }, { id: 'pm', label: 'Poor metaboliser (*28/*28, *6/*6 or *6/*28)' }]} />}
        {riskKeys.has('lvefLow') && <Text id="lvef" num label="LVEF" unit="%" value={p.lvef} on={(v) => u({ lvef: v })} error={err('lvef')} />}
        {cis && <Text id="cisMg" num label="Total cisplatin, first course" unit="mg" value={p.cisMg} on={(v) => u({ cisMg: v })} error={err('cisMg')} hint={cisEst ? <button type="button" className="link" onClick={() => u({ cisMg: String(cisEst) })}>Use {cisEst} mg (from BSA)</button> : 'Used for the kidney injury score'} />}
        {d.cytotoxics.length > 0 && <Select id="esa" label="ESA (erythropoietin) use" value={p.esa} on={(v) => u({ esa: v as Y })} blank="Not recorded" opts={[{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }]} />}
      </div>
      <div className="checks">{flags.map((f) => <Check key={f.id} label={f.label} checked={!!p.flags[f.id]} on={(v) => u({ flags: { ...p.flags, [f.id]: v } })} />)}</div>
      <div className="grid"><Text wide label="Hospital emergency number for the patient sheet" value={p.contact} on={(v) => u({ contact: v })} /></div>
    </S>
  </form>;
}
