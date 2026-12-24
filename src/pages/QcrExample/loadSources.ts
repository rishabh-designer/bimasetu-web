/** Fetches what Setu holds for one product: its quoted opportunities and their report PDFs. */
import linesService from '../../services/lines';
import { LineWorkspace } from '../../services/types';
import { PdfReport, readReport } from './pdfReport';
import { pdfLines } from './pdfText';

export interface SourceReport {
  line: LineWorkspace;
  qcrId: number;
  quoteIds: number[];
  report: PdfReport;
}

export interface Sources {
  /** opportunities with at least one priced quote */
  lines: LineWorkspace[];
  reports: SourceReport[];
  /** the opportunity "Your Details" falls back to when nothing is quoted */
  fallback: LineWorkspace | null;
}

/** Quote Requested (6) through Policy Copy Sent (15): where quotes can exist. */
const QUOTED_STAGES = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
/** Details Captured and RFQ Shared: answered, not yet quoted. */
const DETAIL_STAGES = [3, 4];

/** The newest report of an opportunity whose file can be read; some files are missing or empty. */
async function newestReadable(
  line: LineWorkspace,
): Promise<SourceReport | null> {
  for (const qcr of [...line.qcrs].sort((a, b) => b.id - a.id)) {
    try {
      const report = readReport(
        await pdfLines(await linesService.qcrPdfBytes(line.id, qcr.id)),
      );
      if (report)
        return { line, qcrId: qcr.id, quoteIds: qcr.quoteIds, report };
    } catch {
      // a report that cannot be read only costs its wording; the quotes still show
    }
  }
  return null;
}

async function load(productId: number): Promise<Sources> {
  const byStage = (stages: number[]) =>
    Promise.all(
      stages.map((stage) => linesService.pipeline({ productId, stage })),
    ).then((r) => r.flat());
  const found = await byStage(QUOTED_STAGES);
  // one record the server cannot serve must not take down the whole product
  const all = (
    await Promise.allSettled(found.map((l) => linesService.get(l.id)))
  ).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const lines = all.filter((l) => l.quotes.some((q) => q.premium !== null));

  let fallback: LineWorkspace | null = null;
  if (!lines.length) {
    const early = [...all, ...(await byStage(DETAIL_STAGES))];
    fallback = early[0]
      ? await linesService.get(early[0].id).catch(() => null)
      : null;
  }

  const reports: SourceReport[] = [];
  await Promise.all(
    lines.map(async (line) => {
      const read = await newestReadable(line);
      if (read) reports.push(read);
    }),
  );
  reports.sort(
    (a, b) =>
      b.report.insurers.length - a.report.insurers.length || b.qcrId - a.qcrId,
  );
  return { lines, reports, fallback };
}

const cache = new Map<number, Promise<Sources>>();

export function loadSources(productId: number) {
  let hit = cache.get(productId);
  if (!hit) {
    hit = load(productId);
    cache.set(productId, hit);
    hit.catch(() => cache.delete(productId));
  }
  return hit;
}
