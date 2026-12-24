/**
 * Lays a report out on pages: draws every block off screen to measure it, then puts whole blocks on
 * fixed-size pages and scales the pages to the width available.
 */
import clsx from 'clsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { highlights } from './buildReport';
import { Block, charsPerLine, paginate, toBlocks } from './paginate';
import { TeamAndLocations, Trusted, hasTrusted } from './parts/Closing';
import CoverPage from './parts/CoverPage';
import { PageFoot, PageHead, SectionBar } from './parts/Frame';
import { InsurerStrip } from './parts/Insurers';
import TableRow from './parts/TableRow';
import styles from './report.module.css';
import { Report } from './types';

const PORTRAIT = { width: 1440, height: 2038 };
const LANDSCAPE = { width: 2038, height: 1440 };
const HEAD = 88;
const FOOT = 117;
/** breathing room between the last row and the footer */
const GAP = 40;

const BlockView = ({ block }: { block: Block }) => {
  if (block.kind === 'row') return <TableRow row={block.row} />;
  if (block.kind === 'empty')
    return (
      <div className={styles.empty}>Coverage wording is not on Setu yet.</div>
    );
  return (
    <div className={styles.sectionWrap}>
      <SectionBar>{block.title}</SectionBar>
    </div>
  );
};

/** A block that carries on from the page before. */
const isCarried = (block: Block) => block.kind === 'row' && block.row.continued;

const fontsReady = () =>
  Promise.all(
    [
      '500 24px "Anek Latin"',
      '600 40px "Anek Latin"',
      'italic 400 56px "Instrument Serif"',
    ].map((font) => document.fonts.load(font)),
  ).then(() => document.fonts.ready);

export default function ReportView({ report }: { report: Report }) {
  const count = report.columns.length;
  const single = count === 1;
  const landscape = count >= 4;
  const size = landscape ? LANDSCAPE : PORTRAIT;
  const { topCover } = highlights(report.columns);
  const blocks = toBlocks(
    report.premium,
    report.sections,
    single,
    charsPerLine(size.width, count),
  );
  const note = `Quote Generated for ${report.company} on ${report.date}`;
  const title = single ? 'Single Quote Report' : 'Quote Comparison Report';

  const holder = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [pages, setPages] = useState<number[][] | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fontsReady().finally(() => setReady(true));
  }, []);

  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return undefined;
    const fit = () => setScale(Math.min(1, el.clientWidth / size.width));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [size.width]);

  useLayoutEffect(() => {
    const el = measure.current;
    if (!el || !ready) return;
    const of = (name: string) =>
      el.querySelector<HTMLElement>(`[data-m="${name}"]`)?.offsetHeight ?? 0;
    const heights = blocks.map((_, i) => of(String(i)));
    const room = size.height - FOOT - GAP;
    // landscape: the cards fill page 1, so the table starts on page 2
    const first = landscape ? 0 : room - HEAD - of('cover');
    const next = room - HEAD - (single ? 0 : of('strip'));
    setPages(paginate(blocks, heights, first, next));
    // the report is the only input: blocks are derived from it
  }, [report, ready]);

  const [onCover, ...later] = pages ?? [[]];
  const closing = hasTrusted
    ? [<Trusted key="t" />, <TeamAndLocations key="l" />]
    : [<TeamAndLocations key="l" />];
  const sheet = clsx(styles.page, landscape && styles.landscape);
  const style = { width: size.width, height: size.height, zoom: scale };

  return (
    <div ref={holder} className="relative w-full">
      {/* the measuring copy takes no room in the page */}
      <div className="h-0 overflow-hidden" aria-hidden>
        <div
          ref={measure}
          className={clsx(sheet, styles.measure)}
          style={{ width: size.width }}
        >
          <div data-m="cover" className="flow-root">
            <CoverPage report={report} />
            {!single && !landscape && (
              <div className={styles.coverStrip}>
                <div className={styles.stripWrap}>
                  <InsurerStrip columns={report.columns} top={topCover} />
                </div>
              </div>
            )}
          </div>
          {!single && (
            <div data-m="strip" className={clsx(styles.stripWrap, 'flow-root')}>
              <InsurerStrip columns={report.columns} top={topCover} />
            </div>
          )}
          {blocks.map((block, i) => (
            <div key={i} data-m={i} className="flow-root">
              <BlockView block={block} />
            </div>
          ))}
        </div>
      </div>

      {pages && (
        <div
          className="flex flex-col items-center gap-4"
          data-qcr-pages={`${report.productId}-${count}`}
        >
          <section className={clsx(sheet, 'shadow-md')} style={style}>
            <PageHead note={note} />
            <div className="flow-root">
              <CoverPage report={report} />
              {!single && !landscape && (
                <div className={styles.coverStrip}>
                  <div className={styles.stripWrap}>
                    <InsurerStrip columns={report.columns} top={topCover} />
                  </div>
                </div>
              )}
            </div>
            {onCover.map((i) => (
              <div key={i} data-block className="flow-root">
                <BlockView block={blocks[i]} />
              </div>
            ))}
            <PageFoot title={title} page={1} />
          </section>
          {later.map((list, p) => (
            <section key={p} className={clsx(sheet, 'shadow-md')} style={style}>
              <PageHead note={note} />
              {!single && (
                <div className={clsx(styles.stripWrap, 'flow-root')}>
                  <InsurerStrip columns={report.columns} top={topCover} />
                </div>
              )}
              {list.map((i, at) => (
                <div
                  key={i}
                  data-block
                  className={clsx(
                    'flow-root',
                    !at && isCarried(blocks[i]) && styles.carried,
                  )}
                >
                  <BlockView block={blocks[i]} />
                </div>
              ))}
              <PageFoot title={title} page={p + 2} />
            </section>
          ))}
          {closing.map((body, p) => {
            const last = p === closing.length - 1;
            return (
              <section
                key={body.key}
                className={clsx(sheet, 'shadow-md')}
                style={style}
              >
                <PageHead note={note} />
                {body}
                {/* the team page ends with the legal text in the footer's place */}
                {!last && (
                  <PageFoot title={title} page={later.length + p + 2} />
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
