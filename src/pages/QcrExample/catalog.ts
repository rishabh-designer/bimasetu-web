/**
 * The link code of each product, keyed by product ID (never by list position, so links stay put when
 * products are added or renamed). Test products (68-71) have none.
 */
export const PRODUCT_CODES: Record<number, string> = {
  1: 'DNO',
  2: 'PI',
  3: 'CGL',
  4: 'PL',
  5: 'CYBER',
  6: 'CRIME',
  7: 'WC',
  8: 'FIRE',
  9: 'CAR',
  10: 'EAR',
  11: 'CPM',
  12: 'STP',
  13: 'FLOP',
  14: 'MLOP',
  15: 'MB',
  17: 'MOPEN',
  20: 'GPA',
  21: 'GHI',
  22: 'EO',
  23: 'TECH',
  24: 'MISC',
  25: 'MOTOR',
  27: 'PUBLIC',
  28: 'OFFICE',
  29: 'BURG',
  33: 'FIDELITY',
  34: 'MARINE',
  35: 'FINTECH',
  36: 'MEDIA',
  37: 'CFIRE',
  38: 'BOILER',
  39: 'EEI',
  40: 'MONEY',
  41: 'SHOP',
  42: 'SPECIAL',
  43: 'IAR',
  44: 'EXCESS',
  45: 'GRATUITY',
  48: 'EVENT',
  49: 'CV',
  50: 'CARRIER',
  52: 'BURGR',
  53: 'HEALTH',
  57: 'PET',
  58: 'TRAVEL',
  60: 'DNOST',
  61: 'PICA',
  62: 'PILAW',
  64: 'PIENG',
  65: 'GLSB',
  66: 'GLHC',
  73: 'POSI',
};

export const MAX_QUOTES = 5;

export const examplePath = (productId: number, quotes: number) =>
  `/placement/qcr-example-${PRODUCT_CODES[productId]}-${quotes}`;

/** 'qcr-example-DNO-3' -> { productId: 1, quotes: 3 }; null for anything else. */
export function parseExample(slug: string) {
  const match = /^qcr-example-([A-Z]+)-([1-5])$/i.exec(slug);
  if (!match) return null;
  const code = match[1].toUpperCase();
  const hit = Object.entries(PRODUCT_CODES).find(([, c]) => c === code);
  return hit ? { productId: Number(hit[0]), quotes: Number(match[2]) } : null;
}
