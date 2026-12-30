import { useEffect, useMemo, useRef, useState } from 'react';
import { EVIDENCE, PUBLICATIONS, REGIMENS, DIAGNOSES } from '../data';
import { assess, type Assessment } from '../engine/assess';
import { emptyPatient, validate, type PatientInput } from '../engine/patient';
import { NOT_IMPLEMENTED } from '../engine/models';
import { toHtml, type Doc } from '../report/blocks';
import { APP_VERSION, clinicianReport, evidenceDose, evidenceLine, patientReport } from '../report/build';
import { copyDoc, downloadDoc, loadDocx, printDoc } from './export';
import { Form } from './Form';
declare const __SINGLE__: boolean;
interface Result { a: Assessment; clin: Doc; pat: Doc; key: string }

const Pub = ({ id }: { id: string }) => { const x = PUBLICATIONS[id]!; return <span className="pub">{x.authors} {x.title}. <i>{x.journal}</i> {x.year}. <a href={`https://doi.org/${x.doi}`} target="_blank" rel="noreferrer noopener">DOI</a> · PMID {id}</span>; };

function ReportCard({ doc, stale, names, say }: { doc: Doc; stale: boolean; names: [string, string, string]; say: (s: string) => void }) {
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<string | void> | string | void) => { setBusy(true); try { const m = await f(); if (m) say(m); } catch (e) { say(`That did not work: ${(e as Error).message}`); } finally { setBusy(false); } };
  return <article className="card out" id={'r-' + doc.kind} data-testid={'report-' + doc.kind}>
    <header><h2>{doc.heading}</h2><div className="tools">
      <button type="button" className="btn" disabled={stale || busy} onClick={() => run(async () => ((await copyDoc(doc)) === 'rich' ? `${doc.heading} copied.` : `${doc.heading} copied as plain text.`))}>{names[0]}</button>
      <button type="button" className="btn" disabled={stale || busy} onClick={() => run(async () => { await downloadDoc(doc); return 'Word file ready.'; })}>{names[1]}</button>
      <button type="button" className="btn ghost" disabled={stale || busy} onClick={() => run(() => printDoc(doc))}>{names[2]}</button></div></header>
    <div className={`report ${doc.kind}`} dangerouslySetInnerHTML={{ __html: toHtml(doc) }} />
  </article>;
}
function Details({ a }: { a: Assessment }) {
  return <section className="card"><h2>How this was worked out</h2>
    <details><summary>Prediction models</summary>{a.models.map((m) => <div key={m.id} className="mod"><h3>{m.name}</h3><p>{m.status === 'calculated' ? `Score ${m.score} of ${m.maxScore}. ${m.risk}.` : m.reason}{m.status === 'incomplete' ? ` Needed: ${m.missing.join('; ')}.` : ''}</p>{m.items.length > 0 && <ul>{m.items.map((i) => <li key={i.label}>{i.label}: {i.points}{i.detail ? ` (${i.detail})` : ''}</li>)}</ul>}<p className="note"><Pub id={m.refs[0]!} /></p></div>)}
      <h3>Not used in this app</h3><ul>{NOT_IMPLEMENTED.map((n) => <li key={n.name}><b>{n.name}.</b> {n.why}</li>)}</ul></details>
    <details><summary>All published rates for this regimen ({a.evidence.length})</summary>{a.evidence.length ? a.evidence.map((e) => <div key={e.id} className="mod"><p dangerouslySetInnerHTML={{ __html: toHtml({ kind: 'clinician', heading: '', blocks: [{ t: 'p', text: evidenceLine(e) }] }) }} /><ul>{e.rates.map((r, i) => <li key={i}>{r.label}, {r.endpoint}: <b>{r.value}</b>{r.comparator ? ` (${e.comparatorArm || 'comparator'}: ${r.comparator})` : ''}</li>)}</ul><p className="note">{evidenceDose(e)} Reviewed {e.reviewed}. <Pub id={e.pmid} /></p></div>) : <p>None stored for this regimen and diagnosis.</p>}{a.hiddenEvidence > 0 && <p className="note">{a.hiddenEvidence} record(s) for this regimen come from other cancers and are not shown.</p>}</details>
    <details><summary>Safety references</summary><ul>{a.modules.map((m) => <li key={m.id}><b>{m.title}.</b> {m.refs.length ? m.refs.map((r) => <Pub key={r} id={r} />) : 'Recognised prescribing-information warning. No publication is attached; check the current label.'}</li>)}</ul></details>
  </section>;
}
export function App() {
  const [p, setP] = useState<PatientInput>(emptyPatient), [res, setRes] = useState<Result | null>(null), [tab, setTab] = useState<'details' | 'assessment'>('details');
  const [showErr, setShowErr] = useState(false), [notice, setNotice] = useState(''), [toast, setToast] = useState(''), [all, setAll] = useState(false), [ver, setVer] = useState(0), [upd, setUpd] = useState<ServiceWorker | null>(null);
  const about = useRef<HTMLDialogElement>(null), clear = useRef<HTMLDialogElement>(null), right = useRef<HTMLDivElement>(null), left = useRef<HTMLDivElement>(null);
  const issues = useMemo(() => validate(p), [p]), errors = issues.filter((i) => i.level === 'error'), key = useMemo(() => JSON.stringify(p), [p]);
  const stale = !!res && res.key !== key;
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 4000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    if (__SINGLE__ || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./sw.js').then((r) => { if (r.waiting && navigator.serviceWorker.controller) setUpd(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) setUpd(w); }); }); }).catch(() => undefined);
  }, []);
  const generate = () => {
    setShowErr(true);
    if (errors.length) { setTab('details'); setToast(`Fix ${errors.length} item${errors.length > 1 ? 's' : ''} first.`); requestAnimationFrame(() => { const el = document.getElementById(errors[0]!.field); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); }); return; }
    const a = assess(p); setRes({ a, clin: clinicianReport(a), pat: patientReport(a), key }); setTab('assessment'); void loadDocx();
    requestAnimationFrame(() => { right.current?.scrollTo(0, 0); right.current?.focus({ preventScroll: true }); });
  };
  const clearAll = () => { setP(emptyPatient()); setRes(null); setShowErr(false); setNotice(''); setAll(false); setTab('details'); setVer((v) => v + 1); document.getElementById('print-root')!.innerHTML = ''; clear.current?.close(); left.current?.scrollTo(0, 0); setToast('All data cleared.'); };
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' });
  return <div className="app" data-tab={tab}>
    <header className="top"><div className="brand"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M16 2 29 7v9c0 8-6 12-13 15C9 28 3 24 3 16V7z" fill="#fff" /><path d="M13.500 9h5v5h5v5h-5v5h-5v-5h-5v-5h5z" fill="#0b8a90" /></svg><div><h1>OncoSafety OPD</h1><p>Treatment-toxicity decision support</p></div></div>
      <div className="topbtns"><button type="button" onClick={() => about.current?.showModal()}>About</button><button type="button" onClick={() => clear.current?.showModal()}>Clear All Data</button></div></header>
    {upd && <div className="update" role="status">A new version is ready. Updating clears the form. <button type="button" className="btn small" onClick={() => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); upd.postMessage('update'); }}>Update now</button></div>}
    <nav className="tabs" role="tablist" aria-label="Views">{([['details', 'Patient Details'], ['assessment', 'Assessment']] as const).map(([id, l]) => <button key={id} type="button" role="tab" id={'tab-' + id} aria-selected={tab === id} aria-controls={'panel-' + id} onClick={() => setTab(id)}>{l}</button>)}</nav>
    <main>
      <div className="pane left" id="panel-details" ref={left}><Form key={ver} {...{ p, set: setP, issues, showErr, notice, setNotice, searchAll: all, setSearchAll: setAll }} /></div>
      <div className="pane right" id="panel-assessment" ref={right} tabIndex={-1} aria-label="Assessment">
        {!res ? <div className="empty"><h2>No assessment yet</h2><p>Enter the cancer, regimen, age and sex, then choose <b>Generate Assessment</b>. More detail gives a fuller report.</p></div> : <>
          {stale && <div className="stale" role="status"><b>Details have changed.</b> Generate again to update the reports. Export is off until then.</div>}
          <div className="jump"><button type="button" onClick={() => jump('r-clinician')}>Clinician report</button><button type="button" onClick={() => jump('r-patient')}>Patient counselling</button><button type="button" onClick={() => jump('r-how')}>Sources</button></div>
          <div className={stale ? 'dim' : ''}><ReportCard doc={res.clin} stale={stale} say={setToast} names={['Copy Clinician Report', 'Download Clinician Report as Word', 'Print Clinician Report']} />
            <ReportCard doc={res.pat} stale={stale} say={setToast} names={['Copy Patient Counselling', 'Download Patient Counselling as Word', 'Print Patient Counselling']} />
            <div id="r-how"><Details a={res.a} /></div></div></>}
      </div>
    </main>
    <footer className="bar"><p>{showErr && errors.length ? <span className="err">{errors.length} item{errors.length > 1 ? 's' : ''} to fix</span> : 'Decision support only. Check against your protocol.'}</p><button type="button" className="btn primary" onClick={generate}>Generate Assessment</button></footer>
    <div className="toast" role="status" aria-live="polite">{toast && <span>{toast}</span>}</div>
    <dialog ref={clear} aria-labelledby="ch"><h2 id="ch">Clear all data?</h2><p>This empties the form and both reports. It cannot be undone.</p><div className="row end"><button type="button" className="btn ghost" onClick={() => clear.current?.close()}>Cancel</button><button type="button" className="btn dangerb" onClick={clearAll}>Clear everything</button></div></dialog>
    <dialog ref={about} aria-labelledby="ah"><h2 id="ah">About OncoSafety OPD {APP_VERSION}</h2>
      <p>For use by oncology clinicians. It supports a decision; it does not make one. It is not a certified medical device and has not been clinically validated.</p>
      <h3>What it holds</h3><p>{DIAGNOSES.length} diagnoses, {REGIMENS.length} regimens and {EVIDENCE.reduce((n, e) => n + e.rates.length, 0)} published rates from {new Set(EVIDENCE.map((e) => e.pmid)).size} publications. Evidence last reviewed {EVIDENCE[0]!.reviewed}.</p>
      <h3>Doses</h3><p>Regimen doses are reference schedules. Not every dose could be confirmed in a source abstract, so a pharmacist or protocol check is needed before prescribing.</p>
      <h3>Privacy</h3><p>Everything stays in this browser tab’s memory. Nothing is stored or sent. Refreshing or closing the page erases it. Copied text and downloaded Word files are outside the app, so handle them as patient records.</p>
      <h3>Models left out</h3><ul>{NOT_IMPLEMENTED.map((n) => <li key={n.name}><b>{n.name}.</b> {n.why}</li>)}</ul>
      <h3>Install on iPhone or iPad</h3><p>{__SINGLE__ ? 'This is the single-file version. It opens in a browser but cannot be installed. Use the hosted version for Add to Home Screen.' : 'Open this page in Safari, tap Share, then Add to Home Screen. Open it once while online; after that it works offline.'}</p>
      <div className="row end"><button type="button" className="btn" onClick={() => about.current?.close()}>Close</button></div></dialog>
  </div>;
}
