import type { QueueNavItem } from '../components/QueueNav';
import { toTitleCase } from '../utils/format';

/**
 * detailQueue: the list an opportunity, prospect or placement case page was opened from, so the top bar's QueueNav can
 * step through it. A list saves its rows, in the order shown, when one is opened (hooks/useOpenDetail);
 * the layout reads them back. Kept per browser tab (sessionStorage), so two tabs can walk different lists.
 */

/** The detail pages that have a queue, by the path before their id, and what one item is called. */
export const DETAIL_QUEUES = {
  opportunities: { noun: 'opportunity' },
  prospects: { noun: 'prospect' },
  'placement/cases': { noun: 'ticket' },
} as const;

export type DetailKind = keyof typeof DETAIL_QUEUES;

const getStorageKey = (kind: DetailKind) => `detail-queue:${kind}`;

/** The path of one detail page: buildDetailPath('prospects', 35) is "/prospects/35". */
export const buildDetailPath = (kind: DetailKind, id: QueueNavItem['id']) =>
  `/${kind}/${id}`;

/** Which detail page a path is: "/prospects/35" gives { kind: 'prospects', id: 35 }; any other page, null. */
export function matchDetailPath(
  pathname: string,
): { kind: DetailKind; id: number } | null {
  const [, segment, id] =
    pathname.match(/^\/([a-z-]+(?:\/[a-z-]+)?)\/(\d+)/) || [];
  return segment && Object.prototype.hasOwnProperty.call(DETAIL_QUEUES, segment)
    ? { kind: segment as DetailKind, id: Number(id) }
    : null;
}

export function rememberDetailQueue(kind: DetailKind, items: QueueNavItem[]) {
  try {
    sessionStorage.setItem(
      getStorageKey(kind),
      JSON.stringify(items.map(({ id, label, note }) => ({ id, label, note }))),
    );
  } catch {
    // storage full or blocked: the navigator keeps the last list it saved, if any
  }
}

const isQueueItem = (value: unknown): value is QueueNavItem => {
  const item = value as Partial<QueueNavItem> | null;
  return (
    typeof item === 'object' &&
    item !== null &&
    (typeof item.id === 'number' || typeof item.id === 'string') &&
    typeof item.label === 'string'
  );
};

export function readDetailQueue(kind: DetailKind): QueueNavItem[] {
  try {
    const raw = sessionStorage.getItem(getStorageKey(kind));
    const saved: unknown = raw ? JSON.parse(raw) : [];
    // a list saved in an older shape (before items had a label) is dropped rather than shown blank
    return Array.isArray(saved) ? saved.filter(isQueueItem) : [];
  } catch {
    return [];
  }
}

/** An opportunity row as a queue item: its account goes beside the code. */
export const toOpportunityQueueItem = (row: {
  id: number;
  code: string;
  accountName?: string | null;
}): QueueNavItem => ({
  id: row.id,
  label: row.code,
  note: row.accountName ?? undefined,
});

/** A prospect row as a queue item: its company goes beside the code. */
export const toProspectQueueItem = (row: {
  id: number;
  code: string;
  company?: string | null;
}): QueueNavItem => ({
  id: row.id,
  label: row.code,
  note: row.company ?? undefined,
});

/** A placement case as a queue item: its client goes beside the code. */
export const toCaseQueueItem = (row: {
  id: number;
  code: string;
  accountName: string;
}): QueueNavItem => ({
  id: row.id,
  label: row.code,
  note: toTitleCase(row.accountName),
});
