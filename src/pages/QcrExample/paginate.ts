/**
 * The page-break rules: a row is never cut in two, a section bar never sits alone at the foot of a
 * page, and a very tall row is split into continuation rows first so that it can fit.
 */
import { Row, Section } from './types';

export type Block =
  /** keep: the section's rows are not split over two pages */
  | { kind: 'section'; title: string; keep?: boolean }
  | { kind: 'row'; row: Row }
  | { kind: 'empty' };

/** A row taller than this many lines is continued in the next row, so it always fits a page. */
const MAX_LINES = 14;

/** Cuts text into pieces of at most MAX_LINES lines, for a cell holding `perLine` characters. */
function chunks(text: string, perLine: number) {
  const lines = text.split('\n').flatMap((paragraph) => {
    const out: string[] = [];
    let line = '';
    // a word longer than the cell wraps on its own, so it counts as that many lines
    const words = paragraph
      .split(/\s+/)
      .flatMap((w) => w.match(new RegExp(`.{1,${perLine}}`, 'g')) ?? []);
    for (const word of words) {
      if (line && line.length + word.length + 1 > perLine) {
        out.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
    return out.map((t, i) => ({ t, end: i === out.length - 1 ? '\n' : ' ' }));
  });
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += MAX_LINES)
    out.push(
      lines
        .slice(i, i + MAX_LINES)
        .map((l) => l.t + l.end)
        .join('')
        .trim(),
    );
  return out;
}

/** How many characters fit on a line of a cell (24px text, 24px padding on each side). */
export function charsPerLine(pageWidth: number, quotes: number) {
  const cell = (pageWidth - 96) / (quotes === 1 ? 3 : quotes + 1);
  return Math.floor((cell - 48) / 13);
}

function split(row: Row, perLine: number): Row[] {
  const label = chunks(row.label, perLine);
  const values = row.values.map((v) => chunks(v, perLine));
  const count = Math.max(label.length, ...values.map((v) => v.length));
  return Array.from({ length: count }, (_, i) => ({
    label: label[i] ?? '(contd.)',
    values: values.map((v) => v[i] ?? ''),
    continued: i > 0,
    continues: i < count - 1,
    compact: row.compact,
  }));
}

export function toBlocks(
  premium: Row[],
  sections: Section[],
  single: boolean,
  perLine: number,
): Block[] {
  const rows = (list: Row[]) =>
    list
      .flatMap((row) => split(row, perLine))
      .map((row) => ({ kind: 'row' as const, row }));
  const wording: Block[] = sections.length
    ? sections.flatMap((s) => [
        {
          kind: 'section' as const,
          title:
            single && s.title === 'Coverages/Extensions'
              ? 'What Is Covered/Extensions'
              : s.title,
        },
        ...rows(s.rows),
      ])
    : [{ kind: 'section', title: 'Coverages/Extensions' }, { kind: 'empty' }];
  return [
    { kind: 'section', title: 'Premium', keep: true },
    ...rows(premium),
    ...wording,
  ];
}

/**
 * Which blocks go on which page, by their measured heights. `first` is the room left on the cover,
 * `next` on each later page; the result's first entry is the cover's share (may be empty).
 */
export function paginate(
  blocks: Block[],
  heights: number[],
  first: number,
  next: number,
) {
  const pages: number[][] = [[]];
  let room = first;
  blocks.forEach((block, i) => {
    // a section bar brings its first row with it, or all of them when they are kept together
    let need = heights[i];
    if (block.kind === 'section') {
      for (let j = i + 1; j < blocks.length; j++) {
        if (blocks[j].kind === 'section') break;
        need += heights[j];
        if (!block.keep) break;
      }
    }
    // the cover may stay empty; a later page always takes at least one block
    if (need > room && (pages.length === 1 || pages[pages.length - 1].length)) {
      pages.push([]);
      room = next;
    }
    pages[pages.length - 1].push(i);
    room -= heights[i];
  });
  return pages;
}
