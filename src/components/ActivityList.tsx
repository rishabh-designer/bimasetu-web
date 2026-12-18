import { Activity } from '../services/types';
import { fmtDateTime } from '../utils/format';
import EmptyState from './EmptyState';

const KIND_LABEL: Record<string, string> = {
  call: 'Call',
  stage: 'Stage',
  status: 'Status',
  ownership: 'Ownership',
  qcr: 'Quotes',
  kyc: 'KYC',
  contact: 'Contact',
  note: 'Note',
  sys: 'System',
  email: 'Email',
  web: 'Website',
  rfq: 'RFQ',
  followup: 'Follow-up',
};

/** The append-only trail. Each entry: what happened, who, when — and the line it belongs to on Account 360. */
export default function ActivityList({
  items,
  showLine,
}: {
  items: Activity[];
  showLine?: boolean;
}) {
  if (!items.length) return <EmptyState title="No activity yet" />;
  return (
    <ol className="m-0 list-none p-0">
      {items.map((a) => (
        <li
          key={a.id}
          className="flex gap-3 border-b border-neutral-100 py-3 last:border-none"
        >
          <span className="mt-0.5 w-20 shrink-0 text-xs font-medium uppercase tracking-wide text-neutral-400">
            {KIND_LABEL[a.kind] || a.kind}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-neutral-900">
              {a.title}
            </div>
            {a.detail && (
              <div className="mt-0.5 text-xs text-neutral-600">{a.detail}</div>
            )}
            <div className="mt-1 text-xs text-neutral-400">
              {a.isSystem ? 'System' : a.actorName} · {fmtDateTime(a.at)}
              {showLine &&
                a.lineCode &&
                ` · ${a.lineCode} ${a.productName || ''}`}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
