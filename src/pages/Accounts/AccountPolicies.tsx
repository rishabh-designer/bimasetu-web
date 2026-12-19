import {Button, Table} from 'antd';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import accountService from '../../services/accounts';
import { VaatunPolicy } from '../../services/types';
import { fmtDate, inr } from '../../utils/format';
import { toast } from '../../components/Toast';

type Tone = 'green' | 'amber' | 'red' | 'neutral' | 'blue';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Active', tone: 'green' },
  COPY_AWAITED: { label: 'Copy awaited', tone: 'amber' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};

/** Vaatun's own status names, coloured by what they say. */
function vaatunTone(status: string | null): Tone {
  const s = (status || '').toLowerCase();
  if (s.includes('cancel') || s.includes('reject')) return 'red';
  if (s.includes('expir') || s.includes('lapse') || s.includes('archiv')) return 'neutral';
  if (s.includes('active') || s.includes('issued') || s.includes('booked')) return 'green';
  return 'blue';
}

/** One row of the table, from BK or from Vaatun. */
interface Row {
  key: string;
  source: 'BK' | 'VAATUN';
  id: number;
  number: string;
  subNumber: string | null;
  product: string;
  insurer: string;
  premium: number | null;
  startDate: string | null;
  endDate: string | null;
  status: { label: string; tone: Tone } | null;
  lineId: number | null;
  lineCode: string | null;
  hasCopy: boolean;
  hasRhl: boolean;
}

function fromBk(p: any): Row {
  return {
    key: `bk-${p.id}`,
    source: 'BK',
    id: p.id,
    number: p.policyNumber || p.internalNumber || `BK policy ${p.id}`,
    subNumber: p.policyNumber && p.internalNumber ? p.internalNumber : null,
    product: p.productName || `BK product ${p.productId || '-'}`,
    insurer: p.insurerName || '-',
    premium: p.premium || null,
    startDate: p.startDate || null,
    endDate: p.endDate || null,
    status: STATUS[p.status] || (p.status ? { label: p.status, tone: 'neutral' } : null),
    lineId: p.lineId || null,
    lineCode: p.lineCode || null,
    hasCopy: !!p.hasCopy,
    hasRhl: !!p.hasRhl,
  };
}

function fromVaatun(p: VaatunPolicy): Row {
  return {
    key: `vaatun-${p.id}`,
    source: 'VAATUN',
    id: p.id,
    number: p.policyNumber || p.reference,
    subNumber: [p.reference, p.insuredEntity].filter(Boolean).join(' · ') || null,
    product: p.productName || '-',
    insurer: p.insurerName || '-',
    premium: p.premium,
    startDate: p.startDate,
    endDate: p.endDate,
    status: p.status ? { label: p.status, tone: vaatunTone(p.status) } : null,
    lineId: null,
    lineCode: null,
    hasCopy: true, // Vaatun says whether there is a document only when it is opened
    hasRhl: false,
  };
}

/**
 * The account's policies, newest first: as BK has them (QA: after payment), and for an account brought over from
 * Vaatun also as Vaatun has them, read live. Number, product, insurer, premium, period, status, where each comes
 * from and the opportunity it belongs to; the copy (and BK's RHL) opens from where the policy lives. BimaSetu keeps
 * none of it.
 */
export default function AccountPolicies({
  accountId,
  fromVaatun: withVaatun,
  onCount,
}: {
  accountId: number;
  /** the account was brought over from Vaatun: its Vaatun policies are listed too */
  fromVaatun?: boolean;
  onCount?: (n: number) => void;
}) {
  const [bk, setBk] = useState<{ rows: Row[]; linked: boolean } | null>(null);
  const [vaatun, setVaatun] = useState<Row[] | null>(withVaatun ? null : []);
  const [bkFailed, setBkFailed] = useState(false);
  const [vaatunFailed, setVaatunFailed] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    accountService
      .policies(accountId)
      .then((r) => live && setBk({ rows: (r.policies || []).map(fromBk), linked: r.linked }))
      .catch(() => {
        if (!live) return;
        setBkFailed(true);
        setBk({ rows: [], linked: true });
      });
    if (withVaatun) {
      accountService
        .vaatun(accountId)
        .then((r) => live && setVaatun(r.found ? (r.policies || []).map(fromVaatun) : []))
        .catch((e: any) => {
          if (!live) return;
          setVaatunFailed(e?.message || 'The policies could not be read from Vaatun just now.');
          setVaatun([]);
        });
    }
    return () => {
      live = false;
    };
  }, [accountId, withVaatun]);

  const loading = !bk || !vaatun;
  const rows = loading
    ? []
    : [...bk.rows, ...vaatun].sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));

  useEffect(() => {
    if (!loading) onCount?.(rows.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, rows.length]);

  const open = async (key: string, fetchLink: () => Promise<string | null>, missing: string, where: string) => {
    setOpening(key);
    try {
      const url = await fetchLink();
      if (url) window.open(url, '_blank', 'noopener');
      else toast.warning(missing);
    } catch (e: any) {
      toast.error(e?.message || `Could not open it from ${where}`);
    } finally {
      setOpening(null);
    }
  };

  const openCopy = (r: Row) =>
    r.source === 'VAATUN'
      ? open(
          `${r.key}-copy`,
          async () => (await accountService.vaatunPolicyDocument(accountId, r.id)).url,
          'Vaatun has no policy document for this policy',
          'Vaatun',
        )
      : open(
          `${r.key}-copy`,
          async () => (await accountService.policyLinks(accountId, r.id)).copyLink,
          'BK has no policy copy yet',
          'BK',
        );
  const openRhl = (r: Row) =>
    open(
      `${r.key}-rhl`,
      async () => (await accountService.policyLinks(accountId, r.id)).rhlLink,
      'BK has no RHL for this policy',
      'BK',
    );

  const notes = [
    bkFailed ? 'The policies could not be read from BK just now.' : null,
    vaatunFailed,
  ].filter(Boolean) as string[];

  if (!loading && !rows.length && !notes.length)
    return (
      <EmptyState
        title="No policies yet"
        body={
          withVaatun
            ? 'Neither BK nor Vaatun has a policy for this customer.'
            : bk?.linked
              ? 'BK has no policy for this customer yet.'
              : 'The account is not linked to a BK customer yet.'
        }
      />
    );
  return (
    <>
      {notes.map((n) => (
        <div key={n} className="mb-2 text-sm text-neutral-500">
          {n}
        </div>
      ))}
      <Table<Row>
        className="line-table-wrap"
        size="small"
        rowKey="key"
        loading={loading}
        pagination={false}
        dataSource={rows}
        locale={{ emptyText: 'No policies' }}
        columns={[
          {
            title: 'Policy',
            render: (_, p) => (
              <div>
                <div className="whitespace-nowrap font-medium">{p.number}</div>
                {p.subNumber && <div className="text-xs text-neutral-500">{p.subNumber}</div>}
              </div>
            ),
          },
          ...(withVaatun
            ? [
                {
                  title: 'From',
                  render: (_: any, p: Row) =>
                    p.source === 'VAATUN' ? <Chip tone="violet">Vaatun</Chip> : <Chip tone="primary">BK</Chip>,
                },
              ]
            : []),
          { title: 'Product', render: (_, p) => p.product },
          { title: 'Insurer', render: (_, p) => p.insurer },
          { title: 'Premium', render: (_, p) => (p.premium ? inr(p.premium) : '-') },
          {
            title: 'Period',
            render: (_, p) =>
              p.startDate || p.endDate ? `${fmtDate(p.startDate)} – ${p.endDate ? fmtDate(p.endDate) : '-'}` : '-',
          },
          {
            title: 'Status',
            render: (_, p) => (p.status ? <Chip tone={p.status.tone}>{p.status.label}</Chip> : '-'),
          },
          {
            title: 'Opportunity',
            render: (_, p) => (p.lineId ? <Link to={`/opportunities/${p.lineId}`}>{p.lineCode}</Link> : '-'),
          },
          {
            title: '',
            render: (_, p) => (
              <span className="flex gap-1">
                {p.hasRhl && (
                  <Button size="small" loading={opening === `${p.key}-rhl`} onClick={() => openRhl(p)}>
                    RHL
                  </Button>
                )}
                <Button
                  size="small"
                  type="primary"
                  disabled={!p.hasCopy}
                  loading={opening === `${p.key}-copy`}
                  onClick={() => openCopy(p)}
                >
                  Policy copy
                </Button>
              </span>
            ),
          },
        ]}
      />
    </>
  );
}
