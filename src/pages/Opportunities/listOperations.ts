import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth, useMasters } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import lineService from '../../services/lines';
import { LineListItem } from '../../services/types';

/**
 * The status pills (QA 25). The list loads every status for the other filters and the pills split it, so each
 * pill shows its count. Selling: open, before payment · Post-purchase: paid, policy on its way (12–14) ·
 * Issued: policy copy sent (15) · Won: marked Won (today the same lines as Issued) · Parked: Time Pending.
 */
const CLOSED = [
  'LOST',
  'NO_APPETITE',
  'DISQUALIFIED',
  'WITHDRAWN',
  'UNREACHABLE',
  'REVISIT',
];
export const STATUS_PILLS: {
  key: string;
  label: string;
  match: (l: LineListItem) => boolean;
}[] = [
  {
    key: 'selling',
    label: 'Selling',
    match: (l) => l.status === 'OPEN' && l.stage < 12,
  },
  {
    key: 'post',
    label: 'Post-purchase',
    match: (l) => !CLOSED.includes(l.status) && l.stage >= 12 && l.stage < 15,
  },
  { key: 'issued', label: 'Issued', match: (l) => l.stage >= 15 },
  { key: 'won', label: 'Won', match: (l) => l.status === 'WON' },
  { key: 'parked', label: 'Parked', match: (l) => l.status === 'TIME_PENDING' },
  { key: 'closed', label: 'Closed', match: (l) => CLOSED.includes(l.status) },
  { key: 'all', label: 'All', match: () => true },
];

export function useOpportunityList() {
  const { scope } = useAuth();
  const masters = useMasters();
  const [params] = useSearchParams();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<number | undefined>(
    params.get('stage') ? Number(params.get('stage')) : undefined,
  );
  const [pill, setPill] = useState<string>('selling');
  const [productId, setProductId] = useState<number | undefined>(undefined);
  const [sort, setSort] = useState<'latest' | 'oldest'>('latest');

  const api = useApi(
    () =>
      lineService.pipeline({
        scope,
        stage,
        productId,
        q: q || undefined,
        sort,
      }),
    [scope, stage, productId, q, sort],
  );
  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    STATUS_PILLS.forEach((p) => {
      out[p.key] = (api.data || []).filter(p.match).length;
    });
    return out;
  }, [api.data]);
  const rows = useMemo(() => {
    const p = STATUS_PILLS.find((x) => x.key === pill) || STATUS_PILLS[0];
    return (api.data || []).filter(p.match);
  }, [api.data, pill]);

  const stageOptions = useMemo(
    () =>
      masters.stages.map((s) => ({ label: `${s.n} · ${s.name}`, value: s.n })),
    [masters],
  );
  const productOptions = useMemo(
    () => masters.products.map((p) => ({ label: p.name, value: p.id })),
    [masters],
  );
  return {
    ...api,
    scope,
    q,
    setQ,
    stage,
    setStage,
    rows,
    pill,
    setPill,
    pills: STATUS_PILLS.map((p) => ({
      value: p.key,
      label: `${p.label}(${counts[p.key] ?? 0})`,
    })),
    productId,
    setProductId,
    productOptions,
    sort,
    setSort,
    sortOptions: [
      { label: 'Latest first', value: 'latest' },
      { label: 'Oldest first', value: 'oldest' },
    ],
    stageOptions,
  };
}
