/** Turns a product's sources into the N-quote report. Nothing is made up: gaps stay '-'. */
import { LineWorkspace, Quote } from '../../services/types';
import { amount, ddmmyyyy, insurerKey, rupees } from './format';
import { Sources } from './loadSources';
import { Detail, QuoteColumn, Report, Section } from './types';

interface Candidate extends QuoteColumn {
  key: string;
  line: LineWorkspace;
  /** 'section|label' -> wording */
  wording: Map<string, { section: string; label: string; value: string }>;
}

const SECTION_ORDER = [
  'Coverages/Extensions',
  'Deductibles',
  'Territory & Jurisdiction',
  'Exclusions',
];

const rowKey = (section: string, label: string) =>
  `${section}|${label.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

const column = (quote: Quote) => ({
  insurer: quote.insurerName,
  premium: quote.premium,
  cover: quote.sumInsured,
  validUntil: quote.validUntil,
});

/** Placement's "Label: value" terms, filed under the report's sections. */
function fromTerms(terms: string | null | undefined): Candidate['wording'] {
  const wording: Candidate['wording'] = new Map();
  for (const line of (terms ?? '').split('\n')) {
    const match = /^\s*([^:]{3,80}):\s*(.+)$/.exec(line);
    if (!match) continue;
    const [, label, value] = match;
    const section = /deductible|excess/i.test(label)
      ? 'Deductibles'
      : /territory|jurisdiction/i.test(label)
        ? 'Territory & Jurisdiction'
        : /exclusion/i.test(label)
          ? 'Exclusions'
          : 'Coverages/Extensions';
    wording.set(rowKey(section, label), {
      section,
      label: label.trim(),
      value: value.trim(),
    });
  }
  return wording;
}

function candidates({ reports, lines }: Sources): Candidate[] {
  const out: Candidate[] = [];
  for (const { line, quoteIds, report } of reports) {
    const shared = line.quotes.filter((q) => quoteIds.includes(q.id));
    report.insurers.forEach((name, i) => {
      const quote = shared.find(
        (q) => insurerKey(q.insurerName) === insurerKey(name),
      );
      const base = quote
        ? column(quote)
        : {
            insurer: name,
            premium: report.premiums[i],
            cover: null,
            validUntil: null,
          };
      out.push({
        ...base,
        key: insurerKey(base.insurer ?? name),
        line,
        wording: new Map(
          report.rows.map((r) => [
            rowKey(r.section, r.label),
            { section: r.section, label: r.label, value: r.values[i] },
          ]),
        ),
      });
    });
  }
  const priced = [...lines].sort((a, b) => b.quotes.length - a.quotes.length);
  for (const line of priced)
    for (const quote of [...line.quotes].sort((a, b) => b.round - a.round))
      if (quote.premium !== null && quote.status !== 'DECLINED')
        out.push({
          ...column(quote),
          key: insurerKey(quote.insurerName),
          line,
          wording: fromTerms(quote.terms),
        });
  return out;
}

const LABELS: [RegExp, string][] = [
  [
    /type of business|industry|business (activity|description)/i,
    'Business Description',
  ],
  [
    /coverage do you need|sum insured|limit of (indemnity|liability)/i,
    'Requested limit (LOI)',
  ],
  [/turnover/i, 'Annual Turnover'],
  [/nature of your company/i, 'Type of Company'],
];

/** The answers the customer gave, most telling first. */
function answers(line: LineWorkspace): Detail[] {
  const { questions, answers: given } = line.requirement;
  return [...questions]
    .sort((a, b) => a.position - b.position)
    .flatMap((q) => {
      const raw = given[q.key];
      if (!raw) return [];
      const value =
        raw === 'Y'
          ? 'Yes'
          : raw === 'N'
            ? 'No'
            : String(raw).replace(/\s*\n\s*/g, ', ');
      const label = LABELS.find(([re]) => re.test(q.label))?.[1] ?? q.label;
      return [{ label, value }];
    });
}

function details(line: LineWorkspace | null, columns: QuoteColumn[]): Detail[] {
  if (!line) return [];
  const given = answers(line);
  const take = (label: string) =>
    given.filter((d) => d.label === label).slice(0, 1);
  const head = ['Business Description', 'Requested limit (LOI)'];
  if (columns.length === 1) {
    const [only] = columns;
    return [
      { label: 'Insured', value: line.accountName },
      ...take(head[0]),
      {
        label: 'Limit of Indemnity (LOI)',
        value: only.cover ?? take(head[1])[0]?.value ?? '-',
      },
      {
        label: 'Premium',
        value:
          only.premium === null ? '-' : `${rupees(only.premium)} + 18% GST`,
      },
    ];
  }
  // long free text does not fit a field of the card, so only short answers are listed
  const rest = given.filter(
    (d) => !head.includes(d.label) && d.value.length <= 60,
  );
  return [
    ...take(head[0]),
    ...take(head[1]),
    { label: 'Reference ID', value: line.code },
    ...rest,
  ].slice(0, 6);
}

export function buildReport(
  productId: number,
  productName: string,
  quotes: number,
  sources: Sources,
): Report {
  const seen = new Set<string>();
  const picked = candidates(sources)
    .filter((c) => !seen.has(c.key) && seen.add(c.key))
    .slice(0, quotes);
  const columns: QuoteColumn[] = Array.from({ length: quotes }, (_, i) => {
    const c = picked[i];
    return c
      ? {
          insurer: c.insurer,
          premium: c.premium,
          cover: c.cover,
          validUntil: c.validUntil,
        }
      : { insurer: null, premium: null, cover: null, validUntil: null };
  });

  const rows = new Map<string, { section: string; label: string }>();
  for (const c of picked)
    for (const [key, { section, label }] of c.wording)
      if (!rows.has(key)) rows.set(key, { section, label });
  const titles = [
    ...new Set([...SECTION_ORDER, ...[...rows.values()].map((r) => r.section)]),
  ];
  const sections: Section[] = titles.flatMap((title) => {
    const inSection = [...rows].filter(([, r]) => r.section === title);
    if (!inSection.length) return [];
    return [
      {
        title,
        rows: inSection.map(([key, r]) => ({
          label: r.label,
          values: columns.map(
            (_, i) => picked[i]?.wording.get(key)?.value || '-',
          ),
        })),
      },
    ];
  });

  const line = picked[0]?.line ?? sources.fallback;
  const codes = [...new Set(picked.map((c) => c.line.code))];
  const notes: string[] = [];
  if (!picked.length)
    notes.push(
      'Setu has no quote for this product yet. Every slot shows "Awaiting quote".',
    );
  else if (picked.length < quotes)
    notes.push(
      `Setu holds quotes from ${picked.length} ${picked.length === 1 ? 'insurer' : 'insurers'} for this product. The other ${quotes - picked.length} ${quotes - picked.length === 1 ? 'slot shows' : 'slots show'} "Awaiting quote".`,
    );
  // with nothing quoted there is nothing to say about wording
  if (picked.length && !sections.length)
    notes.push('Setu has no coverage wording for these quotes yet.');
  else if (picked.some((c) => !c.wording.size))
    notes.push(
      'Some insurers have no coverage wording on Setu; their cells show "-".',
    );
  if (codes.length > 1)
    notes.push(
      `This example mixes ${codes.length} opportunities (${codes.join(', ')}). It is not a client report.`,
    );
  else if (line) notes.push(`Built from opportunity ${line.code}.`);

  return {
    productId,
    productName,
    company: line?.accountName ?? 'Company Name',
    date: ddmmyyyy(new Date()),
    columns,
    details: details(line, columns),
    sections,
    notes,
  };
}

/** The lowest validity date among the quotes, and the biggest cover: for the expiry pill and "(lower)". */
export function highlights(columns: QuoteColumn[]) {
  const dates = columns
    .flatMap((c) => (c.validUntil ? [c.validUntil] : []))
    .sort();
  const covers = columns.flatMap((c) => amount(c.cover) ?? []);
  return {
    firstExpiry: dates[0] ?? null,
    topCover: covers.length ? Math.max(...covers) : null,
  };
}
