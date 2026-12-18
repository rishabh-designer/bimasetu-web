import clsx from 'clsx';
import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { toOpportunityQueueItem } from '../../lib/detailQueue';
import type { RenewalRow } from '../../services/renewals';
import EmptyState from '../EmptyState';
import { SortHeader } from '../SortHeader';
import {
  AccountCell,
  DueCell,
  PolicyCell,
  PremiumCell,
  RenewalCell,
  ResultCell,
  StageCell,
  StatusCell,
  WaitingCell,
} from './RenewalCells';
import { nextSort, sortRows, type SortKey, type SortState } from './sortRows';

/** Figma 1770:69742: a grey header bar over rounded rows that lift on hover (white, the violet glow).
    The columns keep Figma's proportions (100 / 120 / 200 / 150 / 120 / 150 / 120 / 110) and scroll
    sideways when the page is too narrow for them. Every heading stays on one line: each column's
    minimum fits its heading (Expiring Premium 124px). Pass sortable to sort by Account, Renewal due
    and Stage with SortHeader's buttons; it is off everywhere for now (the earlier table had no sort).

    <RenewalTable rows={rows} showMark sortable /> */
const COLUMNS =
  'grid gap-3 grid-cols-[minmax(76px,100fr)_minmax(112px,120fr)_minmax(150px,200fr)_minmax(140px,150fr)_minmax(96px,120fr)_minmax(150px,150fr)_minmax(76px,120fr)_minmax(124px,110fr)]';
const COLUMNS_WITH_RESULT =
  'grid gap-3 grid-cols-[minmax(76px,100fr)_minmax(112px,120fr)_minmax(150px,200fr)_minmax(140px,150fr)_minmax(96px,120fr)_minmax(150px,150fr)_minmax(76px,120fr)_minmax(124px,110fr)_minmax(84px,100fr)]';

const ROUNDED = { '--r': '12px', '--r-flat': '7px' } as CSSProperties;

export default function RenewalTable({
  rows,
  emptyTitle,
  showMark,
  sortable: canSort = false,
}: {
  rows: RenewalRow[];
  emptyTitle?: string;
  showMark?: boolean;
  /** sort buttons on Account, Renewal due and Stage */
  sortable?: boolean;
}) {
  const openOpportunity = useOpenDetail('opportunities');
  const [sort, setSort] = useState<SortState | null>(null);
  if (!rows.length)
    return <EmptyState title={emptyTitle || 'Nothing here yet'} />;
  const shown = sortRows(rows, sort);
  const columns = showMark ? COLUMNS_WITH_RESULT : COLUMNS;
  const open = (id: number) =>
    openOpportunity(shown.map(toOpportunityQueueItem), id);
  const openOnKey = (e: KeyboardEvent, id: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open(id);
    }
  };
  const sortable = (key: SortKey, label: string) =>
    canSort ? (
      <SortHeader
        label={label}
        dir={sort?.key === key ? sort.dir : null}
        onSort={() => setSort((s) => nextSort(s, key))}
      />
    ) : (
      <span role="columnheader">{label}</span>
    );
  return (
    // the scroll box clips anything outside it, so it reaches 8px past the table on every side (and pulls back
    // by the same margin) to leave room for a lifted row's glow
    <div className="-m-2 overflow-x-auto p-2">
      <div role="table" className="flex min-w-[1000px] flex-col gap-2">
        <div
          role="row"
          style={ROUNDED}
          className={clsx(
            columns,
            'squircle items-center whitespace-nowrap bg-side-bar p-3 text-sm font-semibold leading-[21px] text-side-ink',
          )}
        >
          <span role="columnheader">Status</span>
          <span role="columnheader">Renewal</span>
          {sortable('account', 'Account')}
          <span role="columnheader">Expiring policy</span>
          {sortable('due', 'Renewal due')}
          {sortable('stage', 'Stage')}
          <span role="columnheader">Waiting on</span>
          <span role="columnheader">Expiring Premium</span>
          {showMark && <span role="columnheader">Result</span>}
        </div>
        {shown.map((r) => (
          <div
            key={r.id}
            role="row"
            tabIndex={0}
            onClick={() => open(r.id)}
            onKeyDown={(e) => openOnKey(e, r.id)}
            style={ROUNDED}
            className={clsx(
              columns,
              'squircle cursor-pointer items-center border-hairline border-solid border-transparent p-3 outline-none transition-[background-color,border-color,box-shadow] duration-150 hover:border-neutral-0 hover:bg-neutral-0 hover:shadow-glow focus-visible:border-neutral-0 focus-visible:bg-neutral-0 focus-visible:shadow-glow motion-reduce:transition-none',
              r.state === 'NOT_RENEWED' && 'opacity-60',
            )}
          >
            <Cell>
              <StatusCell r={r} />
            </Cell>
            <Cell>
              <RenewalCell r={r} />
            </Cell>
            <Cell>
              <AccountCell r={r} />
            </Cell>
            <Cell>
              <PolicyCell r={r} />
            </Cell>
            <Cell>
              <DueCell r={r} />
            </Cell>
            <Cell>
              <StageCell r={r} />
            </Cell>
            <Cell>
              <WaitingCell r={r} />
            </Cell>
            <Cell>
              <PremiumCell r={r} />
            </Cell>
            {showMark && (
              <Cell>
                <ResultCell r={r} />
              </Cell>
            )}
          </div>
        ))}
        <div aria-hidden className="h-px bg-side-panel" />
      </div>
    </div>
  );
}

function Cell({ children }: { children: React.ReactNode }) {
  return (
    <div role="cell" className="min-w-0">
      {children}
    </div>
  );
}
