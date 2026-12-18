import { Alert, Skeleton } from 'antd';
import VaatunDeskTable from './VaatunDeskTable';
import React, { useEffect, useState } from 'react';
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
  const COLS = 'grid-cols-[minmax(140px,2fr)_minmax(120px,1.5fr)_minmax(100px,1.5fr)_minmax(100px,1fr)_minmax(90px,1fr)_minmax(90px,1fr)_minmax(120px,1.5fr)]';
  return (
    <div className="-m-2 overflow-x-auto p-2">
      <div role="table" className="flex min-w-[800px] flex-col gap-2">
        <div role="row" style={{'--r':'12px','--r-flat':'7px'} as React.CSSProperties} className={`squircle grid gap-3 ${COLS} items-center whitespace-nowrap bg-side-bar p-3 text-sm font-semibold leading-[21px] text-side-ink`}>
          <span role="columnheader">Opportunity</span>
          <span role="columnheader">Account</span>
          <span role="columnheader">Insurer</span>
          <span role="columnheader">Owner</span>
          <span role="columnheader">Paid</span>
          <span role="columnheader">{tab === 'SENT' ? 'Sent' : 'Waiting since'}</span>
          <span role="columnheader">Copy</span>
        </div>
        {rows.map((r) => (
          <div
            role="row"
            key={r.id}
            tabIndex={0}
            onClick={() => openOpportunity(rows.map(toOpportunityQueueItem), r.id)}
            onKeyDown={(e) => e.key === 'Enter' && openOpportunity(rows.map(toOpportunityQueueItem), r.id)}
            style={{'--r':'12px','--r-flat':'7px'} as React.CSSProperties}
            className={`squircle grid gap-3 ${COLS} cursor-pointer items-center border-hairline border-solid border-transparent p-3 outline-none transition-[background-color,border-color,box-shadow] duration-150 hover:border-neutral-0 hover:bg-neutral-0 hover:shadow-glow focus-visible:border-neutral-0 focus-visible:bg-neutral-0 focus-visible:shadow-glow`}
          >
            <div role="cell" className="min-w-0">
              <div className="text-sm font-semibold leading-snug text-side-cta">{r.code}</div>
              <div className="text-xs font-medium text-side-muted">{r.product}</div>
            </div>
            <div role="cell" className="min-w-0 text-sm">{toTitleCase(r.accountName)}</div>
            <div role="cell" className="min-w-0 text-sm">{r.insurer}</div>
            <div role="cell" className="min-w-0 text-sm">{r.ownerName || '-'}</div>
            <div role="cell" className="min-w-0 text-sm">
              {fmtDate(r.paidAt)}
              {r.paidAmount && <div className="text-xs text-side-muted">{inr(r.paidAmount)}</div>}
            </div>
            <div role="cell" className="min-w-0 text-sm">{fmtDate(r.waitingSince)}</div>
            <div role="cell" className="min-w-0">
              {r.copy?.status === 'UPLOADED' ? (
                <span>
                  <Chip tone={(AI_CHIP[r.copy.aiStatus || ''] || { tone: 'blue' }).tone}>
                    {(AI_CHIP[r.copy.aiStatus || ''] || { text: 'AI Entry is reading' }).text}
                  </Chip>
                  {r.copy.policyNumber && (
                    <div className="mt-0.5 text-xs text-side-muted">Policy {r.copy.policyNumber}</div>
                  )}
                </span>
              ) : r.query ? (
                <span title={r.query.question}>
                  <Chip tone="amber">Asked the owner</Chip>
                  <div className="mt-0.5 line-clamp-1 max-w-xs text-xs text-side-muted">{r.query.question}</div>
                </span>
              ) : tab === 'SENT' ? (
                <Chip tone="green">Sent</Chip>
              ) : (
                <Chip>To upload</Chip>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
