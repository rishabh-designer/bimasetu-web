import { findInsurerLogo } from '../../utils/insurerLogo';

export const rupees = (n: number | null) =>
  n === null ? '-' : `₹${n.toLocaleString('en-IN')}`;

/** "₹5,000 (+18% GST)" in an insurer's wording -> "₹5,000 (₹5,900 incl. GST)". */
export const spellGst = (text: string) =>
  text.replace(
    /(?:(?:₹|Rs\.?|INR)\s*)?(\d[\d,]*(?:\.\d+)?)(?:\s*\/-)?\s*(?:\(\s*(?:\+|plus)\s*18\s*%\s*GST\s*\)|(?:\+|plus)\s*18\s*%\s*GST)/gi,
    (_, figure: string) => {
      const net = Number(figure.replace(/,/g, ''));
      return `${rupees(net)} (${rupees(Math.round(net * 118) / 100)} incl. GST)`;
    },
  );

export function ddmmyyyy(value: string | Date | null) {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-GB');
}

/** '₹25 Lacs', '₹1 Cr', '₹2 L per person', '₹2,56,000' -> rupees, or null. */
export function amount(text: string | null) {
  const match = /([\d,.]+)\s*(cr|crore|lacs?|lakhs?|l\b)?/i.exec(text ?? '');
  if (!match) return null;
  const n = Number(match[1].replace(/,/g, ''));
  const unit = (match[2] ?? '').toLowerCase();
  if (!Number.isFinite(n)) return null;
  return unit.startsWith('c') ? n * 1e7 : unit.startsWith('l') ? n * 1e5 : n;
}

/** The same insurer under two spellings ('HDFC Ergo', 'HDFC ERGO General Insurance') gets one key. */
export const insurerKey = (name: string) =>
  findInsurerLogo(name) ??
  name
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');
