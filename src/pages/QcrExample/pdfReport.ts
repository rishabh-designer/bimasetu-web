import { PdfLine } from './pdfText';

export interface ReportRow {
  section: string;
  label: string;
  values: string[];
}

export interface PdfReport {
  /** one per column, left to right */
  insurers: string[];
  premiums: (number | null)[];
  rows: ReportRow[];
}

const FIRST_HEADING = 'Coverages/Extensions';
/** the gap between two lines of one cell is ~16 units, between two rows 30 or more */
const ROW_GAP = 22;

/** The nearest of the column positions. */
const nearest = (columns: number[], x: number) =>
  columns.reduce(
    (best, c, i) => (Math.abs(c - x) < Math.abs(columns[best] - x) ? i : best),
    0,
  );

/** Lines the source wrote one under another: bullets, numbered lists, 'Side A: ... Side B: ...'. */
function breaks(text: string) {
  const out = text.replace(
    /\s+(?=(•|Side [A-C]\b|Entity [A-Za-z ]+[-:]|Others:|EPLI:))/g,
    '\n',
  );
  return /(^|\s)1\. .*\s2\. /.test(out)
    ? out.replace(/\s+(?=\d{1,2}\. [A-Z])/g, '\n')
    : out;
}

/** The comparison table of a Setu QCR: insurer headers, then rows under their section headings. */
export function readReport(lines: PdfLine[]): PdfReport | null {
  const start = lines.findIndex((l) =>
    l.c.some(([, t]) => t.trim() === FIRST_HEADING),
  );
  if (start < 2) return null;
  const stop = lines.findIndex(
    (l, i) => i > start && l.c.some(([, t]) => t.includes('Trusted by')),
  );
  const table = lines.slice(start, stop === -1 ? undefined : stop);
  const prices = lines[start - 1].c.filter(([, t]) => t.includes('₹'));
  if (!prices.length) return null;

  // value columns: the x positions most cells start at
  const hits = new Map<number, number>();
  for (const line of table)
    for (const [x] of line.c)
      if (x > 100) {
        const key = [...hits.keys()].find((k) => Math.abs(k - x) < 25) ?? x;
        hits.set(key, (hits.get(key) ?? 0) + 1);
      }
  const columns = [...hits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, prices.length)
    .map(([x]) => x)
    .sort((a, b) => a - b);
  if (columns.length < prices.length) return null;

  const names = columns.map(() => '');
  for (const [x, t] of lines[start - 2].c) {
    const i = nearest(columns, x);
    names[i] = `${names[i]} ${t}`.trim();
  }

  const rows: ReportRow[] = [];
  let section = FIRST_HEADING;
  let row: ReportRow | null = null;
  let lastY = 0;
  for (const line of table) {
    const [x, text] = line.c[0];
    // headings start a little right of the row labels
    if (line.c.length === 1 && x >= 39 && x <= 52) {
      section = text.trim();
      row = null;
      continue;
    }
    if (!row || lastY - line.y > ROW_GAP)
      rows.push((row = { section, label: '', values: columns.map(() => '') }));
    lastY = line.y;
    for (const [cx, t] of line.c) {
      if (cx < columns[0] - 20) row.label = `${row.label} ${t}`.trim();
      else {
        const i = nearest(columns, cx);
        row.values[i] = `${row.values[i]} ${t}`.trim();
      }
    }
  }
  return {
    insurers: names,
    premiums: prices.map(
      ([, t]) => Number(/₹([\d,]+)/.exec(t)?.[1].replace(/,/g, '')) || null,
    ),
    rows: rows
      .filter((r) => r.label)
      .map((r) => ({
        ...r,
        label: breaks(r.label),
        values: r.values.map(breaks),
      })),
  };
}
