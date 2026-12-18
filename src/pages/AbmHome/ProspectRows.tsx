import type { ReactNode } from 'react';
import EmptyState from '../../components/EmptyState';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { toProspectQueueItem } from '../../lib/detailQueue';
import { ProspectListItem } from '../../services/types';
import { toTitleCase } from '../../utils/format';

/** The ABM home's prospect list: company over POC and owner, a detail on the right; a row opens the prospect
    with the rest of the list as its queue.

    <ProspectRows items={h.toBook} empty="Nothing waiting for a booking" sub={(p) => p.stageName} /> */
export interface ProspectRowsProps {
  items: ProspectListItem[];
  /** what the row shows on the right */
  sub: (p: ProspectListItem) => ReactNode;
  /** the empty state's title */
  empty: string;
}

export default function ProspectRows({ items, sub, empty }: ProspectRowsProps) {
  const openProspect = useOpenDetail('prospects');
  if (!items.length) return <EmptyState title={empty} />;
  return (
    <ul className="m-0 list-none p-0">
      {items.map((p) => (
        <li
          key={p.id}
          onClick={() => openProspect(items.map(toProspectQueueItem), p.id)}
          className="flex cursor-pointer items-center justify-between gap-3 border-b border-neutral-100 py-2.5 last:border-none hover:bg-neutral-25"
        >
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-neutral-900">
              {toTitleCase(p.company)}
            </div>
            <div className="text-xs font-medium text-neutral-500">
              {p.poc1.name || 'POC name not given'} · {p.ownerName}
            </div>
          </div>
          <div className="shrink-0 text-right text-xs font-medium text-neutral-600">
            {sub(p)}
          </div>
        </li>
      ))}
    </ul>
  );
}
