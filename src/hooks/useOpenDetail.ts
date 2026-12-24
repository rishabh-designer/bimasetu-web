import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { QueueNavItem } from '../components/QueueNav';
import {
  DetailKind,
  buildDetailPath,
  rememberDetailQueue,
} from '../lib/detailQueue';

/**
 * useOpenDetail: opens an opportunity, prospect or placement case from a list, and saves the list (in the order shown) so
 * the top bar's QueueNav can step to the previous or next one.
 * Usage:
 *   const openOpportunity = useOpenDetail('opportunities');
 *   <tr onClick={() => openOpportunity(rows.map(toOpportunityQueueItem), row.id)}>
 */
export function useOpenDetail(kind: DetailKind) {
  const navigate = useNavigate();
  return useCallback(
    (list: QueueNavItem[], id: QueueNavItem['id']) => {
      rememberDetailQueue(kind, list);
      navigate(buildDetailPath(kind, id));
    },
    [kind, navigate],
  );
}
