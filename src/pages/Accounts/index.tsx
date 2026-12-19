import { Select, Table } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../components/Avatar';
import { Chip, ProvisionalChip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import {
  FilterButton,
  FilterField,
  MoreFiltersDrawer,
} from '../../components/MoreFilters';
import PageHeader from '../../components/PageHeader';
import { SearchField } from '../../components/SearchField';
import { useMasters } from '../../context/AuthContext';
import { AccountFilter } from '../../services/accounts';
import { Account } from '../../services/types';
import { fmtDate, fromNow, toTitleCase } from '../../utils/format';
import HomeTabs from '../Home/HomeTabs';
import { useAccountList } from './operations';

/** What's live on the account: the tabs over the list. */
const LIVE_PILLS = [
  { label: 'Any', value: 'ANY' },
  { label: 'Open opportunity', value: 'OPEN' },
  { label: 'Renewal inside 90 days', value: 'RENEWAL' },
  { label: 'Nothing live', value: 'NONE' },
];

/**
 * Accounts (QA 27): filter by what is live on the account and by identity, more filters, sort; columns show the
 * RM · owner with their role, and the ABM. "Open ticket" joins Live work when tickets ship.
 */
export default function AccountsPage() {
  const [filter, setFilter] = useState<AccountFilter>({ sort: 'updated' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { data, loading } = useAccountList(filter, page, pageSize);
  const masters = useMasters();
  const navigate = useNavigate();
  // a new search, filter or sort starts again from the first page
  const set = (patch: Partial<AccountFilter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const more = [filter.industry, filter.state, filter.ownerId].filter(
    (v) => v !== undefined && v !== null && v !== '',
  ).length;
  // choices for More filters: the server lists them across every account in scope, not just this page (owners from
  // the user master); kept while the next page loads
  const [options, setOptions] = useState<{
    industries: string[];
    states: string[];
  }>({ industries: [], states: [] });
  useEffect(() => {
    if (data?.options) setOptions(data.options);
  }, [data]);
  const { industries, states } = options;
  return (
    <>
      <PageHeader
        title="Accounts"
        subtitle="Customer companies, identified by GSTIN and PAN - not by name."
        showScope
      />
      {/* What's live on the account as tabs (the page's one split, so tabs, on the right as on Home). Under them an
          open stack like Opportunities': the search, full width; identity, More filters and sort on the right; then
          the table. More filters opens a drawer on the right. */}
      <HomeTabs
        value={filter.live ?? 'ANY'}
        onChange={(v) =>
          set({ live: v === 'ANY' ? undefined : (v as AccountFilter['live']) })
        }
        tabs={LIVE_PILLS.map((p) => ({ key: p.value, label: p.label }))}
      >
        <section className="flex flex-col gap-3 px-3 py-6">
          <SearchField
            placeholder="Search name, trade name, GSTIN, PAN"
            onSearch={(q) => set({ q: q || undefined })}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
              <Select
                allowClear
                placeholder="Any identity"
                className="w-40"
                value={filter.identity}
                onChange={(identity) => set({ identity })}
                options={[
                  { label: 'Verified', value: 'VERIFIED' },
                  { label: 'Provisional', value: 'PROVISIONAL' },
                ]}
              />
              <Select
                className="w-44"
                value={filter.sort}
                onChange={(sort) => set({ sort })}
                aria-label="Sort"
                options={[
                  { label: 'Recently updated', value: 'updated' },
                  { label: 'Newest first', value: 'created' },
                  { label: 'Name A–Z', value: 'name' },
                ]}
              />
              <FilterButton count={more} onClick={() => setDrawerOpen(true)} />
            </div>
          </div>
          <MoreFiltersDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            count={more}
            onClear={() =>
              set({ industry: undefined, state: undefined, ownerId: undefined })
            }
          >
            <FilterField label="Industry">
              <Select
                allowClear
                showSearch
                placeholder="Any industry"
                className="w-full"
                value={filter.industry}
                onChange={(industry) => set({ industry })}
                options={industries.map((v) => ({ label: v, value: v }))}
              />
            </FilterField>
            <FilterField label="State">
              <Select
                allowClear
                showSearch
                placeholder="Any state"
                className="w-full"
                value={filter.state}
                onChange={(state) => set({ state })}
                options={states.map((v) => ({ label: v, value: v }))}
              />
            </FilterField>
            <FilterField label="Owner">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Any owner"
                className="w-full"
                value={filter.ownerId}
                onChange={(ownerId) => set({ ownerId })}
                options={masters.users
                  .filter((u) => u.active !== false)
                  .map((u) => ({ label: u.name, value: u.id }))}
              />
            </FilterField>
          </MoreFiltersDrawer>
          <Table<Account>
            className="line-table-wrap"
            rowKey="id"
            loading={loading}
            dataSource={data?.items || []}
            pagination={{
              current: page,
              pageSize,
              total: data?.total || 0,
              showSizeChanger: true,
              pageSizeOptions: [25, 50, 100, 200],
              showTotal: (total, [from, to]) =>
                `${from}–${to} of ${total} accounts`,
              onChange: (p, size) => {
                if (size !== pageSize) {
                  setPageSize(size);
                  setPage(1);
                } else setPage(p);
              },
            }}
            onRow={(a) => ({
              onClick: () => navigate(`/accounts/${a.id}`),
              className: 'cursor-pointer',
            })}
            locale={{ emptyText: <EmptyState title="No accounts" /> }}
            columns={[
              {
                title: 'Account',
                render: (_, a) => (
                  <div>
                    <div className="font-medium text-neutral-900">
                      {toTitleCase(a.legalName)}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {a.code}
                      {a.tradeName ? ` · ${a.tradeName}` : ''}
                    </div>
                  </div>
                ),
              },
              {
                title: 'KYC',
                render: (_, a) =>
                  a.isProvisional ? (
                    <ProvisionalChip />
                  ) : (
                    <Chip tone="green">Verified</Chip>
                  ),
              },
              {
                title: 'Live work',
                render: (_, a) => (
                  <div className="flex flex-wrap gap-1">
                    {a.openLines ? <Chip>{`${a.openLines} open`}</Chip> : null}
                    {a.renewalDue ? (
                      <Chip tone="amber">{`Renewal ${fmtDate(a.renewalDue)}`}</Chip>
                    ) : null}
                    {!a.openLines && !a.renewalDue ? (
                      <span className="text-neutral-400">-</span>
                    ) : null}
                  </div>
                ),
              },
              {
                title: 'GSTIN',
                render: (_, a) => (
                  <span className="font-mono text-xs">{a.gstin || '-'}</span>
                ),
              },
              {
                title: 'Location',
                render: (_, a) =>
                  [a.city, a.state].filter(Boolean).join(', ') || '-',
              },
              {
                title: 'RM · owner',
                render: (_, a) => (
                  <div className="flex items-center gap-2">
                    <Avatar name={a.ownerName} size="md" />
                    <div>
                      <div>{a.ownerName}</div>
                      {a.ownerRoleName && (
                        <div className="text-xs text-neutral-500">
                          {a.ownerRoleName}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              },
              { title: 'ABM', render: (_, a) => a.abmName || '-' },
              { title: 'Updated', render: (_, a) => fromNow(a.updatedAt) },
            ]}
          />
        </section>
      </HomeTabs>
    </>
  );
}
