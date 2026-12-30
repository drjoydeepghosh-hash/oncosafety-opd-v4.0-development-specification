import { toHtml, toPlain, type Doc } from '../report/blocks';
export async function copyDoc(doc: Doc): Promise<'rich' | 'plain'> {
  const html = toHtml(doc, true), text = toPlain(doc);
  if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]); return 'rich'; } catch { /* fall through to the older method */ }
  }
  const onCopy = (e: ClipboardEvent) => { e.preventDefault(); e.clipboardData?.setData('text/html', html); e.clipboardData?.setData('text/plain', text); };
  document.addEventListener('copy', onCopy);
  try { if (document.execCommand('copy')) return 'rich'; } finally { document.removeEventListener('copy', onCopy); }
  await navigator.clipboard.writeText(text); return 'plain';
}
/** No patient identifier in file names. */
export const fileName = (doc: Doc, now = new Date()) => `OncoSafety_${doc.kind === 'clinician' ? 'Clinician_Report' : 'Patient_Counselling'}_${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.docx`;
export const loadDocx = () => import('../report/docx');
const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export async function downloadDoc(doc: Doc): Promise<void> {
  const raw = await (await loadDocx()).makeDocx(doc); const name = fileName(doc);
  const file = new File([raw], name, { type: MIME });
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Installed iOS web apps handle blob downloads poorly, so use the share sheet (Save to Files, Word) there.
  if (ios && matchMedia('(display-mode: standalone)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export function printDoc(doc: Doc): void {
  const root = document.getElementById('print-root')!; root.className = `report ${doc.kind}`; root.innerHTML = toHtml(doc);
  const title = document.title; document.title = `OncoSafety ${doc.heading}`;
  const done = () => { root.innerHTML = ''; document.title = title; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print();
}
