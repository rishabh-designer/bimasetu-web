/**
 * Field formats shared by every form, matching the API's checks (bimasetu-api js/utils/Formats.js).
 */

/** Indian mobile: exactly ten digits, starting 6–9. */
export const MOBILE = /^[6-9]\d{9}$/;

export const mobileRule = {
  pattern: MOBILE,
  message: 'Enter a 10-digit mobile number starting 6–9',
};

export const emailRule = {
  type: 'email' as const,
  message: 'Check the email address',
};

/**
 * What the mobile field keeps while typing or pasting: digits only, at most ten. A pasted
 * "+91 98200 44112" or "098200 44112" keeps the ten-digit number.
 */
export function normalizeMobile(v: unknown): string {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

/** Props for a mobile <Input>: numeric keypad, ten characters at most. */
export const mobileInputProps = {
  inputMode: 'numeric' as const,
  maxLength: 10,
  placeholder: '10-digit mobile',
};

/** A number field keeps digits and one decimal point; commas, letters and symbols never get in. */
export function normalizeNumber(v: unknown): string {
  const s = String(v ?? '').replace(/[^\d.]/g, '');
  const i = s.indexOf('.');
  return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
}

export const numberRule = {
  pattern: /^\d+(\.\d+)?$/,
  message: 'Enter a number (digits only)',
};

/** "1200000" → "12,00,000" for showing a number back in Indian grouping. */
export function indianNumber(v: unknown): string {
  const s = String(v ?? '');
  if (!/^\d+(\.\d+)?$/.test(s)) return '';
  const [int, dec] = s.split('.');
  return Number(int).toLocaleString('en-IN') + (dec ? `.${dec}` : '');
}
