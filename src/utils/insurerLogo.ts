/** Insurer wordmarks (src/assets/insurers, from BimaEndorse's Insurance.Comp set). Each is a 72px-tall WebP,
    3x the 16-24px they're shown at, with the logo already balanced on its canvas: show them at one fixed
    height and they read the same size. Only the logos a screen asks for are downloaded.

    const logo = findInsurerLogo('HDFC ERGO General Insurance Company Limited');
    {logo && <img src={logo} alt="" className="h-5 w-auto" />} */

const LOGO_FILES = import.meta.glob<string>('../assets/insurers/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

const logoUrl = (slug: string) => LOGO_FILES[`../assets/insurers/${slug}.webp`];

/** Words that pick out each insurer in a name as the API sends it (full legal names, old and new brands).
    Checked in order; the first match wins. */
const INSURER_KEYS: { slug: string; words: string[] }[] = [
  { slug: 'new-india', words: ['new india'] },
  { slug: 'united-india', words: ['united india'] },
  { slug: 'national', words: ['national insurance'] },
  { slug: 'oriental', words: ['oriental'] },
  { slug: 'icici-lombard', words: ['icici'] },
  { slug: 'hdfc-ergo', words: ['hdfc'] },
  { slug: 'bajaj', words: ['bajaj'] },
  { slug: 'tata-aig', words: ['tata aig', 'tata-aig'] },
  { slug: 'chola-ms', words: ['chola'] },
  { slug: 'iffco-tokio', words: ['iffco'] },
  { slug: 'generali-central', words: ['generali'] },
  { slug: 'go-digit', words: ['digit'] },
  { slug: 'reliance', words: ['reliance'] },
  { slug: 'royal-sundaram', words: ['royal sundaram'] },
  { slug: 'sbi-general', words: ['sbi'] },
  { slug: 'shriram', words: ['shriram'] },
  { slug: 'magma', words: ['magma'] },
  { slug: 'raheja-qbe', words: ['raheja', 'qbe'] },
  { slug: 'zuno', words: ['zuno', 'liberty general'] }, // Liberty General became Zuno
  { slug: 'navi', words: ['navi general'] },
  { slug: 'acko', words: ['acko'] },
  { slug: 'aditya-birla', words: ['aditya birla'] },
];

/** The logo for an insurer's name, or null when there's none on file (show the name instead). */
export function findInsurerLogo(
  name: string | null | undefined,
): string | null {
  if (!name) return null;
  const text = name.toLowerCase().replace(/\s+/g, ' ');
  const hit = INSURER_KEYS.find(({ words }) =>
    words.some((w) => text.includes(w)),
  );
  return hit ? (logoUrl(hit.slug) ?? null) : null;
}

/** BimaEndorse's stand-in for a public-sector insurer with no logo of its own */
export const PSU_PLACEHOLDER_LOGO = logoUrl('psu-placeholder');
