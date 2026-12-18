import { Alert, Skeleton } from 'antd';
import VaatunDeskTable from './VaatunDeskTable';
import { useEffect, useState } from 'react';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import lineService from '../../services/lines';
import { PostPaymentDesk, PostPaymentDeskItem } from '../../services/types';
import { fmtDate, inr, toTitleCase } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { toOpportunityQueueItem } from '../../lib/detailQueue';
import HomeTabs from '../Home/HomeTabs';

type Tab = keyof PostPaymentDesk;
type CopyTab = Exclude<Tab, 'VAATUN'>;

/**
 * Post-payment desk (flow chart, routes 1–3): payments through Ops (Non-DUA, and anything switched to Ops) — BK has no
 * policy until the desk approves the copy, which creates it — and HDFC Ergo / Generali paid on the insurer's gateway,
 * which returns no policy copy. To act: upload the copy; To review: Vaatun's AI Entry read it, the desk checks and
 * approves it (the client gets the copy); With the owner: a question to the RM; Policy sent: the last 30 days;
 * Vaatun: copies from the insurer's API to review for Vaatun, and the Draft policies going to Vaatun or stopped.
 */
export default function PostPaymentDeskPage() {
  const [data, setData] = useState<PostPaymentDesk | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tab, setTab] = useState<Tab>('TO_ACT');

  const reload = () =>
    lineService
      .postPaymentDesk()
      .then(setData)
      .catch((e) => setError(e));
  useEffect(() => {
    reload();
  }, []);

  return (
    <>
      <PageHeader
        title="Post-Payment Desk"
        subtitle="Paid through Ops, or on HDFC Ergo / Generali's gateway: policies waiting for their copy"
      />
      {error && <Alert type="error" showIcon message={error.message} className="mb-4" />}
      {!data && !error && <Skeleton active />}
      {data && (
        // where the copy is: the page's one split, so tabs, on the right as on Home; the list under them, unboxed
        <HomeTabs
          value={tab}
          onChange={(k) => setTab(k as Tab)}
          tabs={[
            ...(['TO_ACT', 'TO_REVIEW', 'WITH_OWNER', 'SENT'] as CopyTab[]).map((k) => ({
              key: k,
              label: `${TAB_LABEL[k]}(${data[k].length})`,
            })),
            {
              key: 'VAATUN',
              label: `Vaatun(${data.VAATUN.filter((r) => r.status === 'REVIEW' || r.status === 'NEEDS_ATTENTION').length})`,
            },
          ]}
        >
          <section className="flex flex-col gap-3 px-3 py-6">
            {tab === 'VAATUN' ? (
              <VaatunDeskTable rows={data.VAATUN} onChanged={reload} />
            ) : (
              <DeskTable rows={data[tab]} tab={tab} />
            )}
          </section>
        </HomeTabs>
      )}
    </>
  );
}

const TAB_LABEL: Record<CopyTab, string> = {
  TO_ACT: 'To Act',
  TO_REVIEW: 'To Review',
  WITH_OWNER: 'With the Owner',
  SENT: 'Policy Sent, 30 Days',
};

const AI_CHIP: Record<string, { tone: 'blue' | 'green' | 'red' | 'amber' | undefined; text: string }> = {
  READY: { tone: 'green', text: 'Read · to review' },
  FAILED: { tone: 'amber', text: 'Not read · enter by hand' },
  ERROR: { tone: 'amber', text: 'Not read · enter by hand' },
  NOT_SENT: { tone: 'blue', text: 'To review' },
};

function DeskTable({ rows, tab }: { rows: PostPaymentDeskItem[]; tab: CopyTab }) {
  const openOpportunity = useOpenDetail('opportunities');
  if (!rows.length)
    return (
      <EmptyState
        title={
          tab === 'TO_ACT'
            ? 'No policy copy to upload'
            : tab === 'TO_REVIEW'
              ? 'No policy copy to review'
              : tab === 'WITH_OWNER'
                ? 'No question waiting on an RM'
                : 'No policy copy sent in the last 30 days'
        }
      />
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs font-medium text-neutral-500">
            <th className="px-3 py-2">Opportunity</th>
            <th className="px-3 py-2">Account</th>
            <th className="px-3 py-2">Insurer</th>
            <th className="px-3 py-2">Owner</th>
            <th className="px-3 py-2">Paid</th>
            <th className="px-3 py-2">{tab === 'SENT' ? 'Sent' : 'Waiting since'}</th>
            <th className="px-3 py-2">Copy</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={() => openOpportunity(rows.map(toOpportunityQueueItem), r.id)}
              className="cursor-pointer border-0 border-t border-solid border-neutral-100 hover:bg-neutral-25"
            >
              <td className="px-3 py-2">
                <div className="font-semibold text-primary-400">{r.code}</div>
                <div className="text-xs text-neutral-500">{r.product}</div>
              </td>
              <td className="px-3 py-2">{toTitleCase(r.accountName)}</td>
              <td className="px-3 py-2">{r.insurer}</td>
              <td className="px-3 py-2">{r.ownerName || '-'}</td>
              <td className="px-3 py-2">
                {fmtDate(r.paidAt)}
                {r.paidAmount ? (
                  <div className="text-xs text-neutral-500">{inr(r.paidAmount)}</div>
                ) : null}
              </td>
              <td className="px-3 py-2">{fmtDate(r.waitingSince)}</td>
              <td className="px-3 py-2">
                {r.copy?.status === 'UPLOADED' ? (
                  <span>
                    <Chip tone={(AI_CHIP[r.copy.aiStatus || ''] || { tone: 'blue' }).tone}>
                      {(AI_CHIP[r.copy.aiStatus || ''] || { text: 'AI Entry is reading' }).text}
                    </Chip>
                    {r.copy.policyNumber && (
                      <div className="mt-0.5 text-xs text-neutral-500">Policy {r.copy.policyNumber}</div>
                    )}
                  </span>
                ) : r.query ? (
                  <span title={r.query.question}>
                    <Chip tone="amber">Asked the owner</Chip>
                    <div className="mt-0.5 line-clamp-1 max-w-xs text-xs text-neutral-500">{r.query.question}</div>
                  </span>
                ) : tab === 'SENT' ? (
                  <Chip tone="green">Sent</Chip>
                ) : (
                  <Chip>To upload</Chip>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
