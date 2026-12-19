import { Select, Table } from 'antd';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import { SearchField } from '../../components/SearchField';
import { useAuth, useMasters } from '../../context/AuthContext';
import { ProspectListItem } from '../../services/types';
import { fmtDate, fmtDateTime, fromNow, toTitleCase } from '../../utils/format';
import HomeTabs from '../Home/HomeTabs';
import { useProspectMeta } from '../ProspectDetail/operations';
import AddProspectModal from './components/AddProspectModal';
import BulkUploadModal from './components/BulkUploadModal';
import { useProspectList } from './operations';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { toProspectQueueItem } from '../../lib/detailQueue';

const TABS: {
  key: string;
  label: string;
  match: (p: ProspectListItem) => boolean;
}[] = [
  {
    key: 'active',
    label: 'All Active',
    match: (p) => p.place !== 'NI' && p.place !== 'HANDED_OFF',
  },
  {
    key: 'PROSPECT',
    label: 'Prospect',
    match: (p) => p.place === 'PROSPECT' && !p.reprospect,
  },
  { key: 'MQL', label: 'MQL', match: (p) => p.place === 'MQL' },
  {
    key: 'MEETING_SETUP',
    label: 'Meeting Set-Up',
    match: (p) => p.place === 'MEETING_SETUP',
  },
  {
    key: 'MEETING_DONE',
    label: 'Meeting Completed',
    match: (p) => p.place === 'MEETING_DONE',
  },
  { key: 'NC', label: 'Not Connected', match: (p) => p.place === 'NC' },
  { key: 'TP', label: 'Time Pending', match: (p) => p.place === 'TP' },
  { key: 'RP', label: 'To Re-Prospect', match: (p) => !!p.reprospect },
  { key: 'NI', label: 'Not Interested', match: (p) => p.place === 'NI' },
  {
    key: 'HANDED_OFF',
    label: 'Handed Off',
    match: (p) => p.place === 'HANDED_OFF',
  },
];

export const DnpDots = ({ n, of = 4 }: { n: number; of?: number }) => (
  <span
    className="ml-1 inline-flex gap-0.5 align-middle"
    title={`DNP ${n} of ${of}`}
  >
    {Array.from({ length: of }).map((_, i) => (
      <i
        key={i}
        className={`inline-block h-1.5 w-1.5 rounded-full ${i < n ? 'bg-error-500' : 'bg-neutral-200'}`}
      />
    ))}
  </span>
);

/** What is next on a prospect, as a date: the meeting, the follow-up, or when it entered where it is. */
export const whenText = (p: ProspectListItem) =>
  p.place === 'MEETING_SETUP' && p.meetingAt
    ? `Meeting ${fmtDateTime(p.meetingAt)}`
    : p.place === 'TP'
      ? `Follow up ${fmtDate(p.tpAt)}`
      : p.place === 'NI'
        ? `Closed ${fmtDate(p.closedAt)}`
        : `Here since ${fromNow(p.enteredAt)}`;

export function ProspectTable({
  items,
  loading,
  showOwner,
}: {
  items: ProspectListItem[];
  loading?: boolean;
  showOwner?: boolean;
}) {
  const openProspect = useOpenDetail('prospects');
  return (
    <Table<ProspectListItem>
      className="line-table-wrap"
      rowKey="id"
      size="middle"
      loading={loading}
      dataSource={items}
      pagination={items.length > 20 ? { pageSize: 20 } : false}
      locale={{ emptyText: <EmptyState title="No prospects here" /> }}
      onRow={(r) => ({
        onClick: () => openProspect(items.map(toProspectQueueItem), r.id),
        className: 'cursor-pointer',
      })}
      columns={[
        {
          title: 'Company',
          render: (_, p) => (
            <div>
              <div className="font-medium text-neutral-900">
                {toTitleCase(p.company)}
              </div>
              <div className="text-xs text-neutral-500">
                {p.code}
                {p.industry ? ` · ${p.industry}` : ''}
              </div>
            </div>
          ),
        },
        {
          title: 'Point of contact',
          render: (_, p) => (
            <div className="text-sm">
              {p.poc1.name || 'POC name not given'}
              <div className="text-xs text-neutral-500">{p.poc1.mobile}</div>
            </div>
          ),
        },
        {
          title: 'Where',
          render: (_, p) => (
            <div className="flex flex-wrap items-center gap-1">
              <Chip tone={p.tone} dot>
                {p.placeName}
              </Chip>
              {p.bucket === 'NC' && <DnpDots n={p.dnp} />}
              {p.reprospect && <Chip tone="amber">To re-prospect</Chip>}
            </div>
          ),
        },
        {
          title: 'When',
          render: (_, p) => (
            <span className="text-sm text-neutral-700">{whenText(p)}</span>
          ),
        },
        {
          title: 'Product',
          render: (_, p) =>
            p.productName || <span className="text-neutral-400">-</span>,
        },
        ...(showOwner
          ? [
              {
                title: 'Owner',
                render: (_: unknown, p: ProspectListItem) => p.ownerName,
              },
            ]
          : []),
      ]}
    />
  );
}

/** Prospects (ABM pre-sales, v75). The ABM executive sees their own; the ABM manager sees the team's. */
export default function ProspectsPage() {
  const { user } = useAuth();
  const masters = useMasters();
  const meta = useProspectMeta();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'active';
  const [q, setQ] = useState('');
  const [ownerId, setOwnerId] = useState<number | undefined>();
  const [modal, setModal] = useState<'add' | 'bulk' | null>(null);
  const list = useProspectList(q, ownerId);
  const manager = user?.role === 'ABM_MGR' || user?.role === 'ADMIN';
  const items = list.data?.items || [];
  const shown = items.filter(
    (TABS.find((t) => t.key === tab) || TABS[0]).match,
  );

  return (
    <>
      <PageHeader
        title="Prospects"
        subtitle="Prospect → MQL → Meeting Set-up → Meeting Completed → handed off to Sales or an RM. One company, one ABM."
        actions={
          <>
            <Button
              variant="secondary-neutral"
              size="sm"
              onClick={() => setModal('bulk')}
            >
              Bulk upload
            </Button>
            <Button size="sm" onClick={() => setModal('add')}>
              Add prospect
            </Button>
          </>
        }
      />
      {/* Where the prospect is: the page's one split, so tabs, on the right as on Home (kept in the URL). Under them
          an open stack like Opportunities': the search, full width; the ABM filter on the right; then the table. */}
      <HomeTabs
        value={tab}
        onChange={(k) => setParams({ tab: k })}
        tabs={TABS.map((t) => ({
          key: t.key,
          label: `${t.label} (${items.filter(t.match).length})`,
        }))}
      >
        <section className="flex flex-col gap-3 px-3 py-6">
          <SearchField
            placeholder="Company, code, contact or number"
            onSearch={setQ}
          />
          {manager && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
                <Select
                  allowClear
                  placeholder="Every ABM user"
                  className="min-w-[200px]"
                  value={ownerId}
                  onChange={setOwnerId}
                  options={masters.users
                    .filter((u) => u.role === 'ABM')
                    .map((u) => ({ value: u.id, label: u.name }))}
                />
              </div>
            </div>
          )}
          <ProspectTable
            items={shown}
            loading={list.loading}
            showOwner={manager}
          />
        </section>
      </HomeTabs>
      {meta.data && (
        <AddProspectModal
          open={modal === 'add'}
          meta={meta.data}
          onClose={() => setModal(null)}
        />
      )}
      <BulkUploadModal
        open={modal === 'bulk'}
        onClose={() => setModal(null)}
        onDone={list.reload}
      />
    </>
  );
}
