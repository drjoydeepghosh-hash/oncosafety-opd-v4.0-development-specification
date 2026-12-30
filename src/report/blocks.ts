// One document model, four renderers (screen, clipboard HTML, plain text, Word). **bold** is the only inline markup.
export type Block =
  | { t: 'title'; text: string; sub?: string }
  | { t: 'h2'; text: string } | { t: 'h3'; text: string }
  | { t: 'p'; text: string; small?: boolean }
  | { t: 'ul'; items: string[]; small?: boolean }
  | { t: 'table'; head?: string[]; rows: string[][]; widths: number[]; kv?: boolean }
  | { t: 'callout'; tone: 'danger' | 'info' | 'warn'; title?: string; text: string[] }
  | { t: 'lines'; label: string; count: number };
export interface Doc { kind: 'clinician' | 'patient'; heading: string; blocks: Block[] }
export interface Run { text: string; bold: boolean }
export const runs = (s: string): Run[] => s.split(/(\*\*.+?\*\*)/).filter(Boolean).map((x) => (x.startsWith('**') && x.endsWith('**') && x.length > 4 ? { text: x.slice(2, -2), bold: true } : { text: x, bold: false }));
/** User-entered text must not be able to inject markup or line breaks into a report. */
export const clean = (s: string) => s.replace(/\*+/g, '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s: string) => runs(s).map((r) => (r.bold ? `<strong>${esc(r.text)}</strong>` : esc(r.text))).join('');

/** `styled` adds inline styles, needed for pasting into Word, Outlook or an EMR. */
export function toHtml(doc: Doc, styled = false): string {
  const st = (css: string) => (styled ? ` style="${css}"` : '');
  const F = "font-family:Calibri,Arial,sans-serif;", NAVY = 'color:#12355b;';
  const body = doc.blocks.map((b) => {
    switch (b.t) {
      case 'title': return `<h1${st(F + NAVY + 'font-size:18pt;margin:0 0 2pt')}>${inline(b.text)}</h1>${b.sub ? `<p class="sub"${st(F + 'font-size:9pt;color:#555;margin:0 0 8pt')}>${inline(b.sub)}</p>` : ''}`;
      case 'h2': return `<h2${st(F + NAVY + 'font-size:13pt;margin:12pt 0 4pt;border-bottom:1px solid #12355b')}>${inline(b.text)}</h2>`;
      case 'h3': return `<h3${st(F + 'color:#0b6e75;font-size:11pt;margin:8pt 0 3pt')}>${inline(b.text)}</h3>`;
      case 'p': return `<p${b.small ? ' class="small"' : ''}${st(F + `font-size:${b.small ? 8.5 : 10.5}pt;margin:0 0 5pt`)}>${inline(b.text)}</p>`;
      case 'ul': return `<ul${b.small ? ' class="small"' : ''}${st('margin:0 0 6pt;padding-left:18pt')}>${b.items.map((i) => `<li${st(F + `font-size:${b.small ? 8.5 : 10.5}pt;margin:0 0 2pt`)}>${inline(i)}</li>`).join('')}</ul>`;
      case 'table': { const cell = F + 'font-size:9pt;border:1px solid #b8c4d0;padding:3pt 5pt;vertical-align:top;';
        return `<table${b.kv ? ' class="kv"' : ''}${st('border-collapse:collapse;width:100%;margin:0 0 8pt')}>${b.head ? `<thead><tr>${b.head.map((h, i) => `<th scope="col"${styled ? ` style="${cell}background:#12355b;color:#ffffff;text-align:left;width:${b.widths[i]}%"` : ` data-w="${b.widths[i]}"`}>${inline(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${b.rows.map((r) => `<tr>${r.map((c, i) => (b.kv && i % 2 === 0 ? `<th scope="row"${st(cell + 'background:#eef3f7;text-align:left;width:' + b.widths[i] + '%')}>${inline(c)}</th>` : `<td${b.head ? ` data-label="${esc(b.head[i]!.replace(/\*/g, ''))}"` : ''}${st(cell)}>${inline(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table>`; }
      case 'callout': { const c = { danger: ['#fdecea', '#b3261e'], warn: ['#fff6e0', '#a86200'], info: ['#e6f3f4', '#0b6e75'] }[b.tone];
        return `<div class="callout ${b.tone}"${st(`background:${c[0]};border-left:4px solid ${c[1]};padding:6pt 9pt;margin:0 0 8pt;${F}font-size:10.5pt`)}>${b.title ? `<p class="ct"${st('margin:0 0 3pt;font-weight:bold;color:' + c[1])}>${inline(b.title)}</p>` : ''}${b.text.map((x) => `<p${st('margin:0 0 2pt')}>${inline(x)}</p>`).join('')}</div>`; }
      case 'lines': return `<p class="fill"${st(F + 'font-size:10.5pt;margin:0 0 6pt')}><strong>${esc(b.label)}</strong> ${'_'.repeat(b.count)}</p>`;
    }
  }).join('\n');
  return styled ? `<div${st(F)}>${body}</div>` : body;
}
const strip = (s: string) => runs(s).map((r) => r.text).join('');
export function toPlain(doc: Doc): string {
  const out: string[] = [];
  for (const b of doc.blocks) {
    if (b.t === 'title') { out.push(strip(b.text).toUpperCase()); if (b.sub) out.push(strip(b.sub)); out.push(''); }
    else if (b.t === 'h2') out.push('', strip(b.text).toUpperCase(), '-'.repeat(Math.min(60, strip(b.text).length)));
    else if (b.t === 'h3') out.push('', strip(b.text));
    else if (b.t === 'p') out.push(strip(b.text));
    else if (b.t === 'ul') b.items.forEach((i) => out.push('• ' + strip(i)));
    else if (b.t === 'table') { if (b.kv) b.rows.forEach((r) => { for (let i = 0; i < r.length; i += 2) if (r[i]) out.push(`${strip(r[i]!)}: ${strip(r[i + 1]!)}`); }); else { if (b.head) out.push(b.head.map(strip).join(' | ')); b.rows.forEach((r) => out.push(r.map(strip).join(' | '))); } }
    else if (b.t === 'callout') { if (b.title) out.push(strip(b.title).toUpperCase()); b.text.forEach((x) => out.push(strip(x))); }
    else if (b.t === 'lines') out.push(`${b.label} ${'_'.repeat(b.count)}`);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
