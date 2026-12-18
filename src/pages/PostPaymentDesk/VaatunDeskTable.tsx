import { App } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import lineService from '../../services/lines';
import { CommandResult, VaatunDeskItem } from '../../services/types';
import { errorMessage, fmtDateTime, toTitleCase } from '../../utils/format';
import VaatunReviewModal, { ReviewMode } from '../LineWorkspace/components/VaatunReviewModal';
import { toast } from '../../components/Toast';

const ROUTE: Record<VaatunDeskItem['route'], string> = {
  DESK: 'Uploaded here',
  PORTAL: 'Record payment',
  INSURER_API: "Insurer's API",
};

const STATUS: Record<string, { tone: 'neutral' | 'green' | 'amber' | 'red' | 'blue'; text: string }> = {
  REVIEW: { tone: 'blue', text: 'To review' },
  QUEUED: { tone: 'neutral', text: 'Going to Vaatun' },
  RUNNING: { tone: 'neutral', text: 'Going to Vaatun' },
  DONE: { tone: 'green', text: 'Draft in Vaatun' },
  NEEDS_ATTENTION: { tone: 'red', text: 'Stopped' },
  SKIPPED: { tone: 'neutral', text: 'Not sent' },
};

/**
 * The Post-payment desk's Vaatun tab: copies from the insurer's API to review for Vaatun (the client already has them),
 * Draft policies going to Vaatun, those that stopped (with Vaatun's reason; Correct and send again, or Try again), and
 * those made in the last 30 days.
 */
export default function VaatunDeskTable({ rows, onChanged }: { rows: VaatunDeskItem[]; onChanged: () => void }) {
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ lineId: number; mode: ReviewMode } | null>(null);

  const run = async (fn: () => Promise<CommandResult>, success: string) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(success);
      onChanged();
      return res;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const retry = (r: VaatunDeskItem) => {
    const unsure = r.step === 'POLICY_CREATING';
    modal.confirm({
      closable: true,
      title: unsure ? 'Is there a Draft policy for it in Vaatun?' : 'Send it to Vaatun again?',
      content: unsure
        ? `Vaatun did not answer when BimaSetu created the Draft policy for ${r.code}. Search Vaatun for policy ${r.code}'s number first: send again only if there is no Draft, or Vaatun gets two.`
        : `BimaSetu goes on from where it stopped: ${r.lastError || ''}`,
      okText: unsure ? 'No Draft in Vaatun: send again' : 'Send again',
      onOk: () => run(() => lineService.vaatunRetry(r.id, unsure), 'Sent to Vaatun again'),
    });
  };

  if (!rows.length) return <EmptyState title="Nothing for Vaatun" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs font-medium text-neutral-500">
            <th className="px-3 py-2">Opportunity</th>
            <th className="px-3 py-2">Account</th>
            <th className="px-3 py-2">Copy from</th>
            <th className="px-3 py-2">Vaatun</th>
            <th className="px-3 py-2">Updated</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const st = STATUS[r.status] || { tone: 'neutral', text: r.status };
            return (
              <tr key={r.syncId} className="border-0 border-t border-solid border-neutral-100 align-top">
                <td className="cursor-pointer px-3 py-2" onClick={() => navigate(`/opportunities/${r.id}`)}>
                  <div className="font-semibold text-primary-400">{r.code}</div>
                  <div className="text-xs text-neutral-500">
                    {r.product}
                    {r.insurer ? ` · ${r.insurer}` : ''}
                  </div>
                </td>
                <td className="px-3 py-2">
                  {toTitleCase(r.accountName)}
                  {r.ownerName && <div className="text-xs text-neutral-500">{r.ownerName}</div>}
                </td>
                <td className="px-3 py-2">{ROUTE[r.route]}</td>
                <td className="max-w-sm px-3 py-2">
                  <Chip tone={st.tone}>{st.text}</Chip>
                  {r.vaatunPolicyId && <div className="mt-0.5 text-xs text-neutral-500">Vaatun policy {r.vaatunPolicyId}</div>}
                  {r.status === 'NEEDS_ATTENTION' && r.lastError && (
                    <div className="mt-0.5 text-xs text-error-600">{r.lastError}</div>
                  )}
                </td>
                <td className="px-3 py-2 text-xs text-neutral-500">{fmtDateTime(r.updatedAt)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {r.status === 'REVIEW' && r.route === 'INSURER_API' && (
                    <Button onClick={() => setReview({ lineId: r.id, mode: 'insurerApi' })}>Review</Button>
                  )}
                  {r.status === 'NEEDS_ATTENTION' && (
                    <div className="flex justify-end gap-2">
                      {!r.vaatunPolicyId && r.step !== 'POLICY_CREATING' && (
                        <Button variant="secondary" onClick={() => setReview({ lineId: r.id, mode: 'fix' })}>
                          Correct
                        </Button>
                      )}
                      <Button variant="secondary-neutral" loading={busy} onClick={() => retry(r)}>
                        Try again
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {review && (
        <VaatunReviewModal
          lineId={review.lineId}
          mode={review.mode}
          open={!!review}
          busy={busy}
          onClose={() => setReview(null)}
          run={async (fn, success) => {
            setBusy(true);
            try {
              const res = await fn();
              toast.success(success);
              return res;
            } catch (e) {
              toast.error(errorMessage(e));
              return null;
            } finally {
              setBusy(false);
            }
          }}
          onDone={onChanged}
        />
      )}
    </div>
  );
}
