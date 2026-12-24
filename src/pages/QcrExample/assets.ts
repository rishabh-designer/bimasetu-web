/**
 * The report's images. Product icons are a fixed map by product ID: 16 products have their own, the
 * rest take one of 28 placeholders (see QCR-HANDOFF.md). The `private` folder (team photos, client
 * logos) is git-ignored, so everything read from it may be missing.
 */
type Glob = Record<string, string>;

const byName = (files: Glob): Glob =>
  Object.fromEntries(
    Object.entries(files).map(([path, url]) => [
      path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, ''),
      url,
    ]),
  );

// Vite reads these options at build time, so each call spells them out.
const icons = byName(
  import.meta.glob<string>('../../assets/qcr/icons/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
const placeholders = byName(
  import.meta.glob<string>('../../assets/qcr/placeholders/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
export const brand = byName(
  import.meta.glob<string>('../../assets/qcr/brand/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
export const privateImages = byName(
  import.meta.glob<string>('../../assets/qcr/private/*.png', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);

const PLACEHOLDER: Record<number, string> = {
  12: 'primary-1',
  17: 'secondary-1',
  20: 'info-1',
  21: 'success-1',
  22: 'error-1',
  23: 'caution-1',
  24: 'special-1',
  25: 'primary-2',
  27: 'secondary-2',
  29: 'info-2',
  33: 'success-2',
  35: 'error-2',
  36: 'caution-2',
  37: 'special-2',
  38: 'primary-3',
  39: 'secondary-3',
  40: 'info-3',
  41: 'success-3',
  42: 'error-3',
  43: 'caution-3',
  44: 'special-3',
  45: 'primary-4',
  48: 'secondary-4',
  49: 'info-4',
  50: 'success-4',
  52: 'error-4',
  53: 'caution-4',
  57: 'special-4',
  58: 'primary-1',
  60: 'secondary-1',
  61: 'info-1',
  62: 'success-1',
  64: 'error-1',
  65: 'caution-1',
  66: 'special-1',
  73: 'primary-2',
};

export const productIcon = (productId: number): string | undefined =>
  icons[`product-${productId}`] ?? placeholders[PLACEHOLDER[productId]];
