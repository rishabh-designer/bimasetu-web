import { Table } from 'antd';
import StagePill from './StagePill';
import type { ColumnsType } from 'antd/es/table';
import { LineListItem } from '../services/types';
import {
  PriorityBadge,
  ProvisionalChip,
  StatusChip,
  WaitingChip,
} from './Chips';
import EmptyState from './EmptyState';
import { fmtDate, toTitleCase } from '../utils/format';
import { useOpenDetail } from '../hooks/useOpenDetail';
import { toOpportunityQueueItem } from '../lib/detailQueue';

type Col =
  | 'priority'
  | 'account'
  | 'product'
  | 'stage'
  | 'status'
  | 'waiting'
  | 'owner'
  | 'days'
  | 'why'
  | 'quiet'
  | 'created';

/** The one table every list of opportunities uses (v75: one opportunity = one product); a row opens it. */
export default function LineTable({
  lines,
  columns = [
    'priority',
    'account',
    'product',
    'stage',
    'status',
    'waiting',
    'owner',
    'days',
  ],
  loading,
  emptyTitle = 'Nothing here',
  emptyBody,
  pageSize = 20,
}: {
  lines: LineListItem[];
  columns?: Col[];
  loading?: boolean;
  emptyTitle?: string;
  emptyBody?: string;
  pageSize?: number;
}) {
  const openOpportunity = useOpenDetail('opportunities');
  const all: Record<Col, ColumnsType<LineListItem>[number]> = {
    priority: {
      title: 'Status',
      key: 'p',
      width: 56,
      render: (_, l) => <PriorityBadge priority={l.webPriority} />,
    },
    account: {
      title: 'Account',
      key: 'account',
      render: (_, l) => (
        <div>
          <div className="font-medium text-neutral-900">{toTitleCase(l.accountName)}</div>
          {l.accountProvisional && (
            <div className="text-xs">
              <ProvisionalChip />
            </div>
          )}
        </div>
      ),
    },
    // v75: an opportunity is one product, identified by its OP code
    product: {
      title: 'Opportunity',
      key: 'product',
      render: (_, l) => (
        <div>
          <div className="font-medium text-neutral-900">{l.product}</div>
          <div className="text-xs text-neutral-500">{l.code}</div>
        </div>
      ),
    },
    stage: {
      title: 'Stage',
      key: 'stage',
      render: (_, l) => (
        // QA 32: stage names only; the numbers skip on shorter routes
        <StagePill stage={l.stage}>{l.stageName}</StagePill>
      ),
    },
    status: {
      title: 'Status',
      key: 'status',
      render: (_, l) => <StatusChip status={l.status} name={l.statusName} />,
    },
    waiting: {
      title: 'Waiting on',
      key: 'waiting',
      render: (_, l) => <WaitingChip waitingOn={l.waitingOn} />,
    },
    owner: { title: 'Owner', dataIndex: 'ownerName', key: 'owner' },
    days: {
      title: 'In stage',
      key: 'days',
      render: (_, l) => `${l.daysInStage} d`,
    },
    created: {
      title: 'Created',
      key: 'created',
      render: (_, l) =>
        l.createdAt ? (
          <>
            {fmtDate(l.createdAt)}
            {l.lastEnquiryAt && l.lastEnquiryAt > l.createdAt && (
              <div style={{ fontSize: 12, color: 'var(--ant-color-primary, #4f2bd9)' }}>
                Repeat enquiry {fmtDate(l.lastEnquiryAt)}
              </div>
            )}
          </>
        ) : (
          '-'
        ),
    },
    quiet: {
      title: 'Quiet',
      key: 'quiet',
      render: (_, l) => `${l.daysQuiet} d`,
    },
    why: {
      title: 'Why it needs you',
      key: 'why',
      render: (_, l) => <span className="text-neutral-600">{l.why}</span>,
    },
  };
  return (
    <Table<LineListItem>
      className="line-table-wrap"
      size="middle"
      rowKey="id"
      loading={loading}
      dataSource={lines}
      columns={columns.map((c) => all[c])}
      pagination={
        lines.length > pageSize ? { pageSize, showSizeChanger: false } : false
      }
      onRow={(l) => ({
        onClick: () => openOpportunity(lines.map(toOpportunityQueueItem), l.id),
        className: 'cursor-pointer',
      })}
      locale={{ emptyText: <EmptyState title={emptyTitle} body={emptyBody} /> }}
    />
  );
}
