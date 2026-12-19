import { Table } from 'antd';
import StagePill from '../../components/StagePill';
import { useNavigate } from 'react-router-dom';
import { StatusChip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import { HandedOffItem } from '../../services/types';
import { fmtDate, toTitleCase } from '../../utils/format';
import { useHandedOff } from '../AbmHome/operations';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { toOpportunityQueueItem } from '../../lib/detailQueue';

/** The opportunities the ABM team handed off, read live from BimaSetu (stage, status and owner move on there). */
export default function HandedOffPage() {
  const navigate = useNavigate();
  const openOpportunity = useOpenDetail('opportunities');
  const op = useHandedOff();
  return (
    <>
      <PageHeader
        title="Handed Off"
        subtitle="Each opportunity created at hand-off, with its live progress and owner in BimaSetu. Open one for its full trail - read-only until payment, when you become the customer’s ABM."
      />
      {/* no split, so no tabs: the table in an open stack, no card, as on the other list pages */}
      <section className="flex flex-col gap-3 px-3 py-6">
        <Table<HandedOffItem>
          className="line-table-wrap"
          rowKey="id"
          loading={op.loading}
          dataSource={op.data || []}
          pagination={(op.data || []).length > 20 ? { pageSize: 20 } : false}
          locale={{
            emptyText: (
              <EmptyState
                title="Nothing handed off yet"
                body="A prospect at Meeting Completed is handed off from its page."
              />
            ),
          }}
          onRow={(r) => ({
            onClick: () =>
              openOpportunity(
                (op.data || []).map(toOpportunityQueueItem),
                r.id,
              ),
            className: 'cursor-pointer',
          })}
          columns={[
            {
              title: 'Opportunity',
              render: (_, l) => (
                <div>
                  <div className="font-medium">{l.product}</div>
                  <div className="text-xs text-neutral-500">{l.code}</div>
                </div>
              ),
            },
            { title: 'Account', render: (_, l) => toTitleCase(l.accountName) },
            {
              title: 'Stage',
              render: (_, l) => (
                <StagePill stage={l.stage}>{l.stageName}</StagePill>
              ),
            },
            {
              title: 'Progress',
              width: 280,
              render: (_, l) => (
                <div>
                  <div className="flex gap-0.5">
                    {l.progress.track.map((t) => (
                      <span
                        key={t.n}
                        title={`${t.n} · ${t.short}`}
                        className={`h-1.5 flex-1 rounded-full ${t.state === 'DONE' ? 'bg-success-500' : t.state === 'CURRENT' ? 'bg-primary-400' : 'bg-neutral-200'}`}
                      />
                    ))}
                  </div>
                  <div className="mt-1 text-xs text-neutral-500">
                    Step {l.progress.current || l.progress.total} of{' '}
                    {l.progress.total} · waiting on{' '}
                    {l.waitingOn === 'US'
                      ? 'Us'
                      : l.waitingOn === 'CLIENT'
                        ? 'the client'
                        : l.waitingOn === 'INSURER'
                          ? 'the insurer'
                          : 'nobody'}{' '}
                    · {l.daysInStage}d in stage
                  </div>
                  {l.lastStep && (
                    <div
                      className="truncate text-xs text-neutral-600"
                      title={l.lastStep.title}
                    >
                      Latest: {l.lastStep.title} · {fmtDate(l.lastStep.at)}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'Status',
              render: (_, l) => (
                <StatusChip status={l.status} name={l.statusName} />
              ),
            },
            { title: 'Owner', render: (_, l) => l.ownerName },
            {
              title: 'From prospect',
              render: (_, l) =>
                l.prospectId ? (
                  <a
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/prospects/${l.prospectId}`);
                    }}
                  >
                    {l.prospectCode}
                  </a>
                ) : (
                  '-'
                ),
            },
            { title: 'Sourced by', render: (_, l) => l.sourcedBy || '-' },
            {
              title: 'Renewal',
              render: (_, l) => (l.renewalDate ? fmtDate(l.renewalDate) : '-'),
            },
          ]}
        />
      </section>
    </>
  );
}
