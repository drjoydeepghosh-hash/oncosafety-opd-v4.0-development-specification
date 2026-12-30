import { AlignmentType, BorderStyle, Document, Footer, HeadingLevel, LevelFormat, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun, WidthType } from 'docx';
import { runs, type Block, type Doc } from './blocks';
const NAVY = '12355B', TEAL = '0B6E75', FONT = 'Calibri';
const W = 11906 - 2 * 1021; // A4 width minus 18 mm margins, in twips
const tr = (s: string, size: number, color?: string, bold?: boolean) => runs(s).map((r) => new TextRun({ text: r.text, bold: bold || r.bold, size, color, font: FONT }));
const line = { style: BorderStyle.SINGLE, size: 4, color: 'B8C4D0' };
const borders = { top: line, bottom: line, left: line, right: line };
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

export function makeDocument(doc: Doc): Document {
  const body = doc.kind === 'patient' ? 21 : 19;
  const cell = (s: string, w: number, o: { head?: boolean; key?: boolean; keep?: boolean } = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders, margins: { top: 40, bottom: 40, left: 80, right: 80 },
    shading: o.head ? { type: ShadingType.CLEAR, color: 'auto', fill: NAVY } : o.key ? { type: ShadingType.CLEAR, color: 'auto', fill: 'EEF3F7' } : undefined,
    children: [new Paragraph({ keepNext: o.keep, children: tr(s, 17, o.head ? 'FFFFFF' : undefined, o.head || o.key) })],
  });
  const conv = (b: Block): (Paragraph | Table)[] => {
    switch (b.t) {
      case 'title': return [new Paragraph({ heading: HeadingLevel.TITLE, spacing: { after: 40 }, children: tr(b.text, 36, NAVY, true) }), ...(b.sub ? [new Paragraph({ spacing: { after: 120 }, children: tr(b.sub, 18, '555555') })] : [])];
      case 'h2': return [new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, spacing: { before: doc.kind === 'patient' ? 130 : 180, after: doc.kind === 'patient' ? 50 : 70 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 1 } }, children: tr(b.text, doc.kind === 'patient' ? 26 : 24, NAVY, true) })];
      case 'h3': return [new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 100, after: 50 }, children: tr(b.text, 20, TEAL, true) })];
      case 'p': return [new Paragraph({ spacing: { after: 70 }, children: tr(b.text, b.small ? 16 : body) })];
      case 'ul': return b.items.map((i) => new Paragraph({ numbering: { reference: 'bul', level: 0 }, spacing: { after: doc.kind === 'patient' ? 16 : 30 }, children: tr(i, b.small ? 16 : body) }));
      case 'table': { const ws = b.widths.map((x) => Math.round((x / 100) * W));
        return [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ws, layout: TableLayoutType.FIXED, rows: [
          ...(b.head ? [new TableRow({ tableHeader: true, cantSplit: true, children: b.head.map((h, i) => cell(h, ws[i]!, { head: true, keep: true })) })] : []),
          ...b.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, ws[i]!, { key: b.kv && i % 2 === 0 })) })) ] }), new Paragraph({ spacing: { after: 40, line: 120, lineRule: 'exact' }, children: [] })]; }
      case 'callout': { const c = { danger: ['FDECEA', 'B3261E'], warn: ['FFF6E0', 'A86200'], info: ['E6F3F4', TEAL] }[b.tone] as [string, string];
        const ps = [...(b.title ? [new Paragraph({ keepNext: true, spacing: { after: 40 }, children: tr(b.title, body + 1, c[1], true) })] : []), ...b.text.map((x) => new Paragraph({ spacing: { after: 12 }, children: tr(x, body) }))];
        return [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], layout: TableLayoutType.FIXED, rows: [new TableRow({ cantSplit: true, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, margins: { top: 80, bottom: 60, left: 140, right: 120 }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: c[0] }, borders: { top: none, bottom: none, right: none, left: { style: BorderStyle.SINGLE, size: 24, color: c[1] } }, children: ps })] })] }), new Paragraph({ spacing: { after: 40, line: 120, lineRule: 'exact' }, children: [] })]; }
      case 'lines': return [new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: b.label + ' ', bold: true, size: body, font: FONT }), new TextRun({ text: '_'.repeat(b.count), size: body, font: FONT })] })];
    }
  };
  return new Document({
    creator: 'OncoSafety OPD', title: doc.heading, description: 'Decision support only',
    styles: { default: { document: { run: { font: FONT, size: body } } } },
    numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 340, hanging: 227 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: doc.kind === 'patient' ? 794 : 1021, bottom: doc.kind === 'patient' ? 850 : 964, left: 1021, right: 1021, header: 450, footer: 450 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ font: FONT, size: 15, color: '666666', children: [doc.heading, '  ·  Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES] })] })] }) },
      children: doc.blocks.flatMap(conv),
    }],
  });
}
export const makeDocx = (doc: Doc): Promise<Blob> => Packer.toBlob(makeDocument(doc));
export const makeDocxBuffer = (doc: Doc) => Packer.toBuffer(makeDocument(doc));
