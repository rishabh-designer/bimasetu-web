import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

export const fmtDate = (d?: string | null) =>
  d ? dayjs(d).format('D MMM YYYY') : '-';
export const fmtDateTime = (d?: string | null) =>
  d ? dayjs(d).format('D MMM YYYY, HH:mm') : '-';
export const fromNow = (d?: string | null) => (d ? dayjs(d).fromNow() : '-');

export const inr = (n?: number | null) =>
  n === null || n === undefined ? '-' : `₹${Number(n).toLocaleString('en-IN')}`;

export const plural = (n: number, w: string) =>
  `${n} ${w}${n === 1 ? '' : 's'}`;

/** Working minutes → "3 working h" / "1.5 working d" (9-hour day). */
export const workingDuration = (mins?: number | null) => {
  if (!mins) return '';
  const h = Math.round(mins / 60);
  if (h < 1) return `${mins} working min`;
  if (h < 9) return `${h} working h`;
  return `${Math.round((h / 9) * 10) / 10} working d`;
};

export const errorMessage = (e: any) => e?.message || 'Something went wrong';

/** Short forms that stay in capitals when a name is title-cased. */
const KEEP_CAPS = new Set([
  'LLP',
  'LLC',
  'HUF',
  'OPC',
  'PLC',
  'NBFC',
  'HDFC',
  'ICICI',
  'IDBI',
  'IDFC',
  'SBI',
  'LIC',
  'AIG',
  'ERGO',
  'IT',
  'IIT',
  'BPO',
  'KPO',
  'MSME',
  'GST',
  'USA',
  'UK',
  'UAE',
  'EV',
  'AI',
  'II',
  'III',
  'IV',
]);
/** Joining words that stay lower case unless they open the name. */
const KEEP_LOWER = new Set([
  'and',
  'of',
  'the',
  'for',
  'in',
  'on',
  'at',
  'to',
  'by',
]);

/**
 * Shows an ALL-CAPS name in Title Case: "BUYO INDIA PRIVATE LIMITED" → "Buyo India Private Limited".
 * A name that already mixes cases is left as it was sent; known short forms (LLP, HDFC…) stay capitals.
 */
export const toTitleCase = (name?: string | null) => {
  if (!name || name !== name.toUpperCase() || name === name.toLowerCase())
    return name ?? '';
  return name
    .split(/(\s+)/)
    .map((word, i) => {
      const bare = word.replace(/[^A-Za-z]/g, '');
      // codes such as a PAN typed in as the name ("AAKCB4869R") stay as sent
      if (KEEP_CAPS.has(bare) || /\d/.test(word)) return word;
      const lower = word.toLowerCase();
      if (i > 0 && KEEP_LOWER.has(lower)) return lower;
      // capitals after (, - or / too: "(INDIA)" → "(India)", "M/S" → "M/S"
      return lower.replace(
        /(^|[(\-/&.])([a-z])/g,
        (_, lead, ch) => lead + ch.toUpperCase(),
      );
    })
    .join('');
};
