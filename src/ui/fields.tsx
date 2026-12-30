import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
export interface Opt { id: string; label: string; group?: string; sub?: string; search?: string }
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim();
export function Field({ label, id, error, hint, children, wide }: { label: string; id: string; error?: string; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <div className={`field${wide ? ' wide' : ''}${error ? ' bad' : ''}`}><label htmlFor={id}>{label}</label>{children}{hint && <p className="hint">{hint}</p>}{error && <p className="err" id={id + '-err'}>{error}</p>}</div>;
}
export function Text({ label, value, on, error, hint, unit, wide, num, ph, id: idp }: { label: string; value: string; on: (v: string) => void; error?: string; hint?: ReactNode; unit?: string; wide?: boolean; num?: boolean; ph?: string; id?: string }) {
  const g = useId(), id = idp ?? g;
  return <Field {...{ label, id, error, hint, wide }}><div className="with-unit"><input id={id} type="text" inputMode={num ? 'decimal' : 'text'} value={value} placeholder={ph} autoComplete="off" autoCorrect="off" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? id + '-err' : undefined} onChange={(e) => on(e.target.value)} />{unit && <span className="unit">{unit}</span>}</div></Field>;
}
export function Select({ label, value, on, opts, blank = 'Select…', error, hint, wide, id: idp, disabled }: { label: string; value: string; on: (v: string) => void; opts: { id: string; label: string }[]; blank?: string | null; error?: string; hint?: ReactNode; wide?: boolean; id?: string; disabled?: boolean }) {
  const g = useId(), id = idp ?? g;
  return <Field {...{ label, id, error, hint, wide }}><select id={id} value={value} disabled={disabled} aria-invalid={!!error} aria-describedby={error ? id + '-err' : undefined} onChange={(e) => on(e.target.value)}>{blank !== null && <option value="">{blank}</option>}{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>;
}
export function Check({ label, on, checked, hint }: { label: string; checked: boolean; on: (v: boolean) => void; hint?: string }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => on(e.target.checked)} /><span>{label}{hint && <small>{hint}</small>}</span></label>;
}
export function Seg({ label, value, on, opts }: { label: string; value: string; on: (v: string) => void; opts: { id: string; label: string }[] }) {
  const n = useId();
  return <fieldset className="seg"><legend>{label}</legend><div>{opts.map((o) => <label key={o.id} className={value === o.id ? 'on' : ''}><input type="radio" name={n} value={o.id} checked={value === o.id} onChange={() => on(o.id)} />{o.label}</label>)}</div></fieldset>;
}
export const YNU = [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }, { id: 'unknown', label: 'Unknown' }];

/** Searchable list following the ARIA combobox pattern. The typed text filters; only a listed option can be chosen. */
export function Combo({ label, value, on, opts, ph, error, hint, id, empty }: { label: string; value: string; on: (v: string) => void; opts: Opt[]; ph: string; error?: string; hint?: ReactNode; id: string; empty: string }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [act, setAct] = useState(0);
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), input = useRef<HTMLInputElement>(null);
  const cur = opts.find((o) => o.id === value);
  const shown = useMemo(() => { const w = norm(q).split(' ').filter(Boolean); if (!w.length) return opts;
    const score = (o: Opt) => { const l = norm(o.label); return l === w.join(' ') ? 0 : l.startsWith(w.join(' ')) ? 1 : w.every((x) => l.includes(x)) ? 2 : 3; };
    return opts.filter((o) => { const h = norm(`${o.label} ${o.group ?? ''} ${o.search ?? ''}`); return w.every((x) => h.includes(x)); }).map((o, i) => [o, score(o), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]); }, [q, opts]);
  const groups = !q;
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (!box.current?.contains(e.target as Node)) close(); }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f); }, [open]);
  useEffect(() => { if (open) list.current?.querySelector('.act')?.scrollIntoView({ block: 'nearest' }); }, [act, open]);
  const close = () => { setOpen(false); setQ(''); };
  const show = () => { if (!open) { setOpen(true); setQ(''); setAct(Math.max(0, opts.findIndex((o) => o.id === value))); } };
  const choose = (o?: Opt) => { if (o) on(o.id); close(); };
  return <Field label={label} id={id} error={error} hint={hint} wide><div className="combo" ref={box}>
    <input ref={input} id={id} role="combobox" type="text" aria-expanded={open} aria-controls={id + '-list'} aria-autocomplete="list" aria-activedescendant={open && shown[act] ? `${id}-o-${shown[act]!.id}` : undefined} aria-invalid={!!error}
      autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={open && cur ? cur.label : ph} value={open ? q : cur?.label ?? ''} onClick={show} onChange={(e) => { setOpen(true); setQ(e.target.value); setAct(0); }}
      onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); if (open) setAct((a) => Math.min(shown.length - 1, a + 1)); else show(); } else if (e.key === 'ArrowUp') { e.preventDefault(); if (open) setAct((a) => Math.max(0, a - 1)); else show(); } else if (e.key === 'Enter' && open) { e.preventDefault(); if (shown[act]) choose(shown[act]); } else if (e.key === 'Escape') close(); else if (e.key === 'Tab') close(); }} />
    {value && !open ? <button type="button" className="x" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => { on(''); input.current?.focus(); }}>×</button> : <span className="chev" aria-hidden="true">▾</span>}
    {open && <ul id={id + '-list'} role="listbox" aria-label={label} ref={list}>{shown.length ? shown.map((o, i) => <li key={o.id} role="presentation">{groups && o.group && o.group !== shown[i - 1]?.group && <div className="grp" aria-hidden="true">{o.group}</div>}
      <div id={`${id}-o-${o.id}`} role="option" aria-selected={o.id === value} className={`opt${i === act ? ' act' : ''}`} onPointerMove={() => setAct(i)} onClick={() => choose(o)}>{o.label}{o.sub && <small>{o.sub}</small>}</div></li>) : <li className="none">{empty}</li>}</ul>}
  </div></Field>;
}
