/**
 * The digital RFQ's form rules — the same rules as bimasetu-api js/utils/RfqForm.js (the server runs them again on
 * save and approve). Keep the two in step.
 */
import { Answers, RfqQuestion } from '../services/rfq';

export const MAXN = 999999999999;
export const CHOICE_TYPES = ['radio', 'dropdown', 'checks'];
export const PARENT_TYPES = ['yesno', 'radio', 'dropdown', 'checks'];

const RE = {
  mobile: /^[6-9][0-9]{9}$/,
  pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
  gst: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  pin: /^[1-9][0-9]{5}$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  year: /^\d{4}$/,
  percent: /^\d+(\.\d{1,2})?$/,
};

const GST_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The check character (the 15th) a GSTIN's first 14 characters call for: GSTN's mod-36 checksum (as Identity.js). */
export function gstinCheckChar(gstin: string) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = GST_CHARS.indexOf(gstin[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return GST_CHARS[(36 - (sum % 36)) % 36];
}

export const MSG = {
  required: 'This answer is required.',
  choose: 'Choose an option.',
  text: 'Keep this under 2,000 characters.',
  mobile: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.',
  pan: 'Enter a 10-character PAN, e.g. ABCDE1234F.',
  gst: 'Enter a 15-character GST number, e.g. 29ABCDE1234F1ZW.',
  gstCheck: "This GST number's last character doesn't match the rest. Check it for a mistyped character.",
  gstPan: "The PAN inside this GST number doesn't match the PAN given.",
  email: 'Enter a valid email address.',
  number: 'Enter a whole number from 1 to 9,99,99,99,99,999.',
  percent: 'Enter a percentage from 0 to 100, up to 2 decimals.',
  date: 'Enter a valid date.',
  year: 'Enter a 4-digit year, not in the future.',
  option: 'Choose one of the listed options.',
  address: 'Enter the address, city, state and pincode.',
  pin: "Pincode must be 6 digits and can't start with 0.",
  addRow: 'Add at least one row.',
  fillRow: 'Fill at least one row.',
};

export const isChoice = (q: RfqQuestion) => CHOICE_TYPES.includes(q.answerType);
export const optionsMissing = (q: RfqQuestion) =>
  isChoice(q) && !(q.options && q.options.length);

export function isBlank(v: any): boolean {
  if (v === null || v === undefined || v === '') return true;
  if (Array.isArray(v))
    return (
      v.length === 0 ||
      v.every((r) => (r && typeof r === 'object' && r.id ? false : isBlank(r)))
    );
  if (typeof v === 'object') return Object.keys(v).every((k) => isBlank(v[k]));
  return false;
}

const rowBlank = (row: any, columns: RfqQuestion['tableColumns']) =>
  columns.every((_, i) => isBlank(row && row['c' + i]));

function toNumber(v: any) {
  if (typeof v === 'number') return v;
  const s = String(v).replace(/,/g, '').trim();
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
const checkWhole = (v: any) => {
  const n = toNumber(v);
  return !Number.isInteger(n) || n < 1 || n > MAXN ? MSG.number : null;
};
const checkYear = (v: any) => {
  const s = String(v);
  return !RE.year.test(s) ||
    Number(s) < 1900 ||
    Number(s) > new Date().getFullYear()
    ? MSG.year
    : null;
};
const checkDate = (v: any) => {
  const s = String(v);
  if (!RE.date.test(s)) return MSG.date;
  const d = new Date(s + 'T00:00:00Z');
  return isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s
    ? MSG.date
    : null;
};

function panOnForm(answers: Answers, questions: RfqQuestion[]) {
  const pan = questions.find(
    (x) =>
      x.answerType === 'text' &&
      x.format === 'pan' &&
      !isBlank(answers[x.questionId]),
  );
  return pan ? String(answers[pan.questionId]).toUpperCase() : null;
}

/** The error for one answer, or null. */
export function validateAnswer(
  q: RfqQuestion,
  value: any,
  answers: Answers,
  questions: RfqQuestion[],
  opts: { skipRequired?: boolean } = {},
): string | null {
  if (optionsMissing(q)) return null;
  const blank =
    q.answerType === 'table'
      ? isBlank(value) ||
        !Array.isArray(value) ||
        value.every((r) => rowBlank(r, q.tableColumns || []))
      : isBlank(value);
  if (blank) {
    if (opts.skipRequired || !q.required) return null;
    if (q.answerType === 'table')
      return q.tableRows && q.tableRows.length ? MSG.fillRow : MSG.addRow;
    if (q.answerType === 'address') return MSG.address;
    return isChoice(q) || q.answerType === 'yesno' ? MSG.choose : MSG.required;
  }
  switch (q.answerType) {
    case 'text': {
      if (typeof value === 'object') return MSG.required;
      const s = String(value);
      if (s.length > 2000) return MSG.text;
      if (q.format === 'mobile' && !RE.mobile.test(s)) return MSG.mobile;
      if (q.format === 'pan' && !RE.pan.test(s.toUpperCase())) return MSG.pan;
      if (q.format === 'gst') {
        const g = s.toUpperCase();
        if (!RE.gst.test(g)) return MSG.gst;
        if (gstinCheckChar(g) !== g[14]) return MSG.gstCheck;
        const pan = panOnForm(answers, questions);
        if (pan && RE.pan.test(pan) && g.slice(2, 12) !== pan)
          return MSG.gstPan;
      }
      if (q.format === 'email' && !RE.email.test(s)) return MSG.email;
      return null;
    }
    case 'number':
    case 'currency':
      return checkWhole(value);
    case 'percent': {
      const s = String(value);
      const n = Number(s);
      return !RE.percent.test(s) || isNaN(n) || n < 0 || n > 100
        ? MSG.percent
        : null;
    }
    case 'date':
      return checkDate(value);
    case 'year':
      return checkYear(value);
    case 'yesno':
      return value === 'Yes' || value === 'No' ? null : MSG.option;
    case 'radio':
    case 'dropdown':
      return q.options.includes(value) ? null : MSG.option;
    case 'checks':
      return Array.isArray(value) &&
        value.every((v: string) => q.options.includes(v))
        ? null
        : MSG.option;
    case 'file':
      return Array.isArray(value) && value.every((f: any) => f && f.id)
        ? null
        : MSG.required;
    case 'address': {
      if (typeof value !== 'object' || Array.isArray(value)) return MSG.address;
      // a required address needs every part; a prefilled one (skipRequired) may be partial
      if (
        q.required &&
        !opts.skipRequired &&
        ['line', 'city', 'state', 'pin'].some((k) => isBlank(value[k]))
      )
        return MSG.address;
      if (!isBlank(value.pin) && !RE.pin.test(String(value.pin)))
        return MSG.pin;
      return null;
    }
    case 'table':
      return validateTable(q, value);
  }
  return null;
}

function validateTable(q: RfqQuestion, rows: any[]): string | null {
  const columns = q.tableColumns || [];
  const fixed = q.tableRows && q.tableRows.length;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || {};
    if (rowBlank(row, columns)) continue;
    for (let i = 0; i < columns.length; i++) {
      const c = columns[i];
      const x = row['c' + i];
      if (isBlank(x)) {
        if (!fixed) return `Row ${r + 1}: fill every column or remove the row.`;
        continue;
      }
      let e: string | null = null;
      if (c.type === 'number' || c.type === 'currency') e = checkWhole(x);
      else if (c.type === 'year') e = checkYear(x);
      else if (c.type === 'date') e = checkDate(x);
      else if (String(x).length > 2000) e = MSG.text;
      if (e)
        return `Row ${r + 1}, ${c.name}: ${e.charAt(0).toLowerCase()}${e.slice(1)}`;
    }
  }
  return null;
}

/** PRD "Show a question only if its show-when rule passes"; rules can chain. */
export function isVisible(
  q: RfqQuestion,
  productId: number,
  byId: Record<string, RfqQuestion>,
  answers: Answers,
  seen: Record<string, boolean> = {},
): boolean {
  const rule = q.showWhen;
  if (!rule || (!rule.parents?.length && !rule.always_for?.length)) return true;
  if (rule.always_for?.map(Number).includes(Number(productId))) return true;
  if (!rule.parents?.length) return false;
  if (seen[q.questionId]) return false;
  const next = { ...seen, [q.questionId]: true };
  return rule.parents.some((pid) => {
    const p = byId[pid];
    if (!p || !isVisible(p, productId, byId, answers, next)) return false;
    const v = answers[pid];
    if (rule.equals === 'any')
      return Array.isArray(v) ? v.length > 0 : !isBlank(v);
    return Array.isArray(v) ? v.includes(rule.equals) : v === rule.equals;
  });
}

export function visibleQuestions(
  questions: RfqQuestion[],
  productId: number,
  answers: Answers,
) {
  const byId: Record<string, RfqQuestion> = {};
  questions.forEach((q) => (byId[q.questionId] = q));
  return questions.filter((q) => isVisible(q, productId, byId, answers));
}

export function validateForm(
  questions: RfqQuestion[],
  productId: number,
  answers: Answers,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const visible = visibleQuestions(questions, productId, answers);
  visible.forEach((q) => {
    const m = validateAnswer(q, answers[q.questionId], answers, visible);
    if (m) errors[q.questionId] = m;
  });
  return errors;
}

/**
 * After an answer changes: re-check only the errors already showing. One whose field is now valid, or now hidden,
 * clears at once; the rest keep (or update) their message. New errors are never added here — they appear when a
 * field is left or on Approve — so nothing turns red while someone is still typing.
 */
export function recheckErrors(
  errors: Record<string, string>,
  questions: RfqQuestion[],
  productId: number,
  answers: Answers,
): Record<string, string> {
  const ids = Object.keys(errors);
  if (!ids.length) return errors;
  const visible = visibleQuestions(questions, productId, answers);
  const shown = new Map(visible.map((q) => [q.questionId, q]));
  const next: Record<string, string> = {};
  let changed = false;
  ids.forEach((id) => {
    const q = shown.get(id);
    const m = q ? validateAnswer(q, answers[id], answers, visible) : null;
    if (m) next[id] = m;
    if (m !== errors[id]) changed = true;
  });
  return changed ? next : errors;
}

export const sameValue = (a: any, b: any) =>
  JSON.stringify(a === undefined ? null : a) ===
  JSON.stringify(b === undefined ? null : b);

/** Indian digit grouping for currency (e.g. 4,80,00,000). */
export const fmtINR = (n: any) =>
  n === null || n === undefined || n === '' || isNaN(Number(n))
    ? ''
    : Number(n).toLocaleString('en-IN');
export const parseDigits = (s: string) => {
  const d = String(s).replace(/[^0-9]/g, '');
  return d === '' ? null : Number(d);
};
