import { CloseOutlined, DownOutlined, StarFilled, StarOutlined } from '@ant-design/icons';
import { Avatar, Menu, Select, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import { SearchField } from '../../components/SearchField';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { rememberDetailQueue, toCaseQueueItem } from '../../lib/detailQueue';
import { PlacementCase, PlacementClock, PlacementStage } from '../../services/placement';
import { fmtDate, fmtDateTime, toTitleCase } from '../../utils/format';
import HomeTabs from '../Home/HomeTabs';

export type QueueTab = 'mine' | 'action' | 'risk' | 'unassigned' | 'escalated' | 'all' | 'closed';
export type QueueSort = 'oldest' | 'newest' | 'sla';
export type QueueFilterKey = 'stage' | 'type' | 'client' | 'product';
export type QueueFilters = Record<QueueFilterKey, string | null>;
/** A desk card's pick: the cases behind one of the desk counts. */
export type QueueDesk = { label: string; ids: Set<number> };

const ALL = '__all';

/** SLA Risk: an internal clock with less than this many working minutes left, or already over. */
const SLA_RISK_MINS = 60;

const TAB_LABEL: Record<QueueTab, string> = {
  mine: 'My Tickets',
  action: 'Action Required',
  risk: 'SLA Risk',
  unassigned: 'Unassigned',
  escalated: 'Escalated',
  all: 'All Tickets',
  closed: 'Closed',
};

const internal = (c: PlacementCase) => c.clock?.ownerType === 'INTERNAL' && c.clock.remainingMins !== null;

/** The tab pools, computed over every open case the reader may see so the counts and the rows agree. */
export function poolFor(tab: QueueTab, open: PlacementCase[], me: number | undefined): PlacementCase[] {
  switch (tab) {
    case 'mine':
      return open.filter((c) => c.assigneeId === me);
    case 'action':
      return open.filter(internal);
    case 'risk':
      return open.filter((c) => internal(c) && (c.clock!.remainingMins as number) < SLA_RISK_MINS);
    case 'unassigned':
      return open.filter((c) => !c.assigneeId);
    case 'escalated':
      return open.filter((c) => !!c.escalatedAt);
    default:
      return open;
  }
}

export const STAGE_TONE: Record<PlacementStage, React.ComponentProps<typeof Chip>['tone']> = {
  RFQ_REVIEW: 'amber',
  AWAITING_RM: 'blue',
  INSURER_SELECTION: 'violet',
  MARKET: 'blue',
  QUOTE_REVIEW: 'amber',
  QCR_DRAFT: 'violet',
  QCR_RELEASED: 'green',
  REVISION_REQUESTED: 'red',
  CLOSED: 'neutral',
};

export const TYPE_LABEL: Record<PlacementCase['businessType'], string> = { NEW: 'New', RENEWAL: 'Renewal', ROLLOVER: 'Rollover' };

const VALUE: Record<QueueFilterKey, (c: PlacementCase) => string> = {
  stage: (c) => c.stage,
  type: (c) => c.businessType,
  client: (c) => toTitleCase(c.accountName),
  product: (c) => c.productName,
};

/** "Today" / "1 Day" / "N Days" since the case opened (the RFQ reached placement). */
function ticketAge(at: string) {
  const days = dayjs().startOf('day').diff(dayjs(at).startOf('day'), 'day');
  return days <= 0 ? 'Today' : `${days} Day${days === 1 ? '' : 's'}`;
}

/** Working minutes as the queue says them: "1 Hr. 32 Mins.", "55 Mins.", "2 Days 3 Hrs." (a 9-hour working day). */
export function slaSpan(mins: number) {
  const m = Math.max(0, Math.round(mins));
  const d = Math.floor(m / 540);
  const h = Math.floor((m % 540) / 60);
  const r = m % 60;
  const parts = [
    d ? `${d} Day${d === 1 ? '' : 's'}` : '',
    h ? `${h} Hr${h === 1 ? '' : 's'}.` : '',
    !d && r ? `${r} Min${r === 1 ? '' : 's'}.` : '',
  ].filter(Boolean);
  return parts.join(' ') || 'Under a min.';
}

/** The live clock: time left or over on an internal clock; "On hold" while the case waits on the RM or insurers. */
function CurrentSla({ c }: { c: PlacementCase }) {
  const clock: PlacementClock | null = c.clock;
  const tip = clock ? `${clock.slaId}${clock.touchpoint ? ` · ${clock.touchpoint}` : ''}${clock.dueAt ? ` · due ${fmtDateTime(clock.dueAt)}` : ''}` : undefined;
  let body: React.ReactNode;
  if (!clock) body = <span className="text-neutral-400">-</span>;
  else if (!internal(c)) body = <span className="text-neutral-500">On hold</span>;
  else {
    const left = clock.remainingMins as number;
    body =
      left < 0 ? (
        <span className="text-error-600">{slaSpan(-left)} over</span>
      ) : (
        <span className={left < SLA_RISK_MINS ? 'text-warning-700' : 'text-neutral-900'}>{slaSpan(left)} left</span>
      );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Tooltip title={tip}>
        <span className="whitespace-nowrap font-medium">{body}</span>
      </Tooltip>
      {!c.escalatedAt && c.p1Reminders > 0 ? (
        <span className="text-xs text-error-600">
          {c.p1Reminders} reminder{c.p1Reminders === 1 ? '' : 's'}
        </span>
      ) : null}
    </div>
  );
}

function Owner({ name }: { name: string | null }) {
  if (!name) return <span className="font-medium text-warning-700">Unassigned</span>;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap" title={name}>
      <Avatar size={22} className="shrink-0 bg-primary-100 text-[10px] font-semibold text-primary-600">
        {initials}
      </Avatar>
      <span className="text-[12px] font-semibold text-neutral-600">{name.split(/\s+/)[0]}</span>
    </span>
  );
}

/**
 * The Placement Queue (prototype: My Tickets): tabs with counts, sort by ticket age, single-pick header filters
 * (stage / type / client / product), mandate star, ticket age, the live SLA and the owner. A row opens the case.
 */
export default function QueueTable({
  open,
  closed,
  me,
  head,
  tab,
  onTab,
  sort,
  onSort,
  filters,
  onFilters,
  onSearch,
  stageLabels,
  desk,
  onClearDesk,
  loading,
}: {
  open: PlacementCase[];
  closed: PlacementCase[] | null;
  me: number | undefined;
  head: boolean;
  tab: QueueTab;
  onTab: (t: QueueTab) => void;
  sort: QueueSort;
  onSort: (s: QueueSort) => void;
  filters: QueueFilters;
  onFilters: (f: QueueFilters) => void;
  onSearch: (q: string) => void;
  stageLabels: Record<string, string>;
  desk: QueueDesk | null;
  onClearDesk: () => void;
  loading?: boolean;
}) {
  const openCase = useOpenDetail('placement/cases');
  const isClosed = tab === 'closed';

  const tabs: QueueTab[] = useMemo(() => {
    const t: QueueTab[] = ['mine', 'action', 'risk'];
    if (tab === 'unassigned' || open.some((c) => !c.assigneeId)) t.push('unassigned');
    if (tab === 'escalated' || open.some((c) => c.escalatedAt)) t.push('escalated');
    t.push('all', 'closed');
    return t;
  }, [open, tab]);

  const pool = useMemo(() => {
    const list = isClosed ? closed || [] : poolFor(tab, open, me);
    return desk && !isClosed ? list.filter((c) => desk.ids.has(c.id)) : list;
  }, [isClosed, closed, tab, open, me, desk]);

  const rows = useMemo(() => {
    const list = pool.filter((c) => (Object.keys(filters) as QueueFilterKey[]).every((k) => !filters[k] || VALUE[k](c) === filters[k]));
    const at = (c: PlacementCase) => Date.parse(c.openedAt) || 0;
    if (isClosed) return [...list].sort((a, b) => (Date.parse(b.closedAt || '') || 0) - (Date.parse(a.closedAt || '') || 0));
    if (sort === 'sla') {
      const due = (c: PlacementCase) => (c.clock?.dueAt ? Date.parse(c.clock.dueAt) : Infinity);
      return [...list].sort((a, b) => Number(!!b.escalatedAt) - Number(!!a.escalatedAt) || due(a) - due(b) || a.id - b.id);
    }
    return [...list].sort((a, b) => (sort === 'oldest' ? at(a) - at(b) : at(b) - at(a)) || a.id - b.id);
  }, [pool, filters, sort, isClosed]);

  /**
   * A header filter: "All" and the values in the current tab (the picked one always stays), one click picks and closes.
   * Stages keep the pipeline's order, the rest go A to Z.
   */
  const filterProps = (k: QueueFilterKey, label: (v: string) => string): ColumnsType<PlacementCase>[number] => {
    const values = [...new Set(pool.map(VALUE[k]))];
    if (filters[k] && !values.includes(filters[k]!)) values.push(filters[k]!);
    const order = Object.keys(stageLabels);
    values.sort((a, b) => (k === 'stage' ? order.indexOf(a) - order.indexOf(b) : label(a).localeCompare(label(b))));
    return {
      filtered: !!filters[k],
      filterIcon: (on: boolean) => <DownOutlined className={clsx('text-[10px]', on ? 'text-primary-400' : 'text-neutral-500')} />,
      filterDropdown: ({ close }) => (
        <Menu
          selectable
          className="max-h-80 min-w-44 overflow-y-auto"
          selectedKeys={[filters[k] ?? ALL]}
          items={[{ key: ALL, label: 'All' }, ...values.map((v) => ({ key: v, label: label(v) }))]}
          onClick={({ key }) => {
            onFilters({ ...filters, [k]: key === ALL ? null : key });
            close();
          }}
        />
      ),
    };
  };

  const columns: ColumnsType<PlacementCase> = [
    {
      title: 'Ticket ID',
      key: 'code',
      width: 118,
      render: (_, c) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Link
            to={`/placement/cases/${c.id}`}
            onClick={(e) => {
              e.stopPropagation();
              rememberDetailQueue('placement/cases', rows.map(toCaseQueueItem));
            }}
            className={clsx('font-medium', isClosed ? 'text-neutral-600' : 'text-primary-400')}
          >
            {c.code}
          </Link>
          {c.mandateState === 'SIGNED' && (
            <Tooltip title="Exclusive mandate">
              <StarFilled aria-label="Exclusive mandate" className="text-xs text-warning-500" />
            </Tooltip>
          )}
          {c.mandateState === 'REQUESTED' && (
            <Tooltip title="Mandate requested">
              <StarOutlined aria-label="Mandate requested" className="text-xs text-neutral-400" />
            </Tooltip>
          )}
        </span>
      ),
    },
    {
      title: 'Stage',
      key: 'stage',
      width: 165,
      ...filterProps('stage', (v) => stageLabels[v] || v),
      render: (_, c) =>
        c.stage === 'CLOSED' ? (
          <Chip>{c.outcomeLabel ? `Closed · ${c.outcomeLabel}` : 'Closed'}</Chip>
        ) : (
          <Chip tone={STAGE_TONE[c.stage]} dot>
            {c.stageLabel}
          </Chip>
        ),
    },
    {
      title: 'Type',
      key: 'type',
      width: 108,
      ...filterProps('type', (v) => TYPE_LABEL[v as PlacementCase['businessType']] || v),
      render: (_, c) => (
        <Chip dot className="bg-neutral-0">
          {TYPE_LABEL[c.businessType] || c.businessType}
        </Chip>
      ),
    },
    {
      title: 'Ticket Age',
      key: 'age',
      width: 96,
      render: (_, c) => (
        <Tooltip title={`Opened ${fmtDateTime(c.openedAt)}`}>
          <span className="whitespace-nowrap font-medium text-neutral-900">{ticketAge(c.openedAt)}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Client',
      key: 'client',
      ellipsis: { showTitle: true },
      ...filterProps('client', (v) => v),
      render: (_, c) => <span className="font-medium text-neutral-900">{toTitleCase(c.accountName)}</span>,
    },
    {
      title: 'Product',
      key: 'product',
      ellipsis: { showTitle: true },
      ...filterProps('product', (v) => v),
      render: (_, c) => <span className="font-medium text-neutral-900">{c.productName}</span>,
    },
    isClosed
      ? {
          title: 'Closed On',
          key: 'closedAt',
          width: 150,
          render: (_, c) => <span className="text-neutral-600">{fmtDate(c.closedAt)}</span>,
        }
      : { title: 'Current SLA', key: 'sla', width: 150, render: (_, c) => <CurrentSla c={c} /> },
    { title: 'Owner', key: 'owner', width: 112, render: (_, c) => <Owner name={c.assigneeName} /> },
  ];

  const count = (t: QueueTab) => (t === 'closed' ? closed?.length : poolFor(t, open, me).length);
  const filtered = !!desk || (Object.keys(filters) as QueueFilterKey[]).some((k) => filters[k]);

  return (
    <>
      <h2 className="m-0 text-xl font-bold text-primary-400">Placement Queue</h2>
      {/* The queue's one split as tabs, on the right as on Home (a red dot where a case is at risk or escalated).
          Under them an open stack like Opportunities': the search, full width; the desk filter on the left and the
          sort on the right; then the table. */}
      <HomeTabs
        value={tab}
        onChange={(k) => onTab(k as QueueTab)}
        tabs={tabs.map((t) => {
          const n = count(t);
          return {
            key: t,
            label: `${TAB_LABEL[t]}${n !== undefined ? `(${n})` : ''}`,
            alert: (t === 'escalated' || t === 'risk') && !!n,
          };
        })}
      >
        <section className="flex flex-col gap-3 px-3 py-6">
          <div className="flex flex-wrap items-center gap-3">
            <SearchField placeholder="Case, client or opportunity" onSearch={onSearch} className="flex-1" />
            {desk && !isClosed && (
              <Chip tone="violet">
                Desk: {desk.label}
                <button
                  type="button"
                  aria-label="Clear the desk filter"
                  onClick={onClearDesk}
                  className="ml-0.5 cursor-pointer border-0 bg-transparent p-0 text-primary-600 hover:text-primary-400"
                >
                  <CloseOutlined className="text-[10px]" />
                </button>
              </Chip>
            )}
            {isClosed ? (
              <span className="text-sm font-medium text-neutral-500">Newest closed first</span>
            ) : (
              <Select<QueueSort>
                value={sort}
                onChange={onSort}
                popupMatchSelectWidth={false}
                className="w-56"
                aria-label="Sort tickets"
                options={[
                  { value: 'oldest', label: 'Sort by: Oldest first' },
                  { value: 'newest', label: 'Sort by: Newest first' },
                  { value: 'sla', label: 'Sort by: SLA due soonest' },
                ]}
              />
            )}
          </div>
          <Table<PlacementCase>
            className="line-table-wrap"
            size="middle"
            rowKey="id"
            loading={loading}
            dataSource={rows}
            columns={columns}
            tableLayout="fixed"
            pagination={rows.length > 50 ? { pageSize: 50, showSizeChanger: false } : false}
            onRow={(c) => ({
              onClick: () => openCase(rows.map(toCaseQueueItem), c.id),
              className: clsx('cursor-pointer', isClosed && 'opacity-80'),
            })}
            locale={{
              emptyText: (
                <EmptyState
                  title={
                    filtered
                      ? 'No tickets match these filters.'
                      : isClosed
                        ? 'No closed tickets yet.'
                        : tab === 'mine'
                          ? 'No tickets assigned to you.'
                          : 'No tickets here.'
                  }
                  body={
                    filtered
                      ? 'Clear the desk or a header filter to see more.'
                      : isClosed
                        ? undefined
                        : head
                          ? 'A ticket opens when an RM sends an approved RFQ to placement, or when the desk creates one.'
                          : 'Pick one up from Unassigned, or wait for the Placement Head to assign you one.'
                  }
                />
              ),
            }}
          />
          {!loading && (
            <div className="text-xs text-neutral-500">
              {rows.length} of {open.length + (closed?.length || 0)} tickets
            </div>
          )}
        </section>
      </HomeTabs>
    </>
  );
}
