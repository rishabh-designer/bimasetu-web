import { Tag } from 'antd';
import { useEffect, useState } from 'react';
import Card from '../../../components/Card';
import lineService from '../../../services/lines';
import { VaatunReview } from '../../../services/types';
import { fmtDateTime } from '../../../utils/format';

const STATUS: Record<string, { color: string; text: string }> = {
  REVIEW: { color: 'blue', text: 'Waiting for review' },
  QUEUED: { color: 'default', text: 'Going to Vaatun' },
  RUNNING: { color: 'default', text: 'Going to Vaatun' },
  DONE: { color: 'green', text: 'Draft policy in Vaatun' },
  NEEDS_ATTENTION: { color: 'red', text: 'Stopped: with the Post-payment desk' },
  SKIPPED: { color: 'default', text: 'Not sent to Vaatun' },
};

/**
 * Where this opportunity's policy stands in Vaatun: its copy is read by AI Entry, reviewed, then made a Draft policy in
 * Vaatun (account, KYC files, policy, copy) that ops books there. Shown only once there is a copy for Vaatun.
 */
export default function VaatunCard({ lineId, refreshKey }: { lineId: number; refreshKey?: unknown }) {
  const [review, setReview] = useState<VaatunReview | null>(null);
  useEffect(() => {
    let live = true;
    lineService
      .vaatun(lineId)
      .then((r) => live && setReview(r))
      .catch(() => live && setReview(null));
    return () => {
      live = false;
    };
  }, [lineId, refreshKey]);
  const sync = review?.sync;
  if (!sync) return null;
  const st = STATUS[sync.status] || { color: 'default', text: sync.status };
  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold">Vaatun</span>
        <Tag color={st.color}>{st.text}</Tag>
        {sync.vaatunPolicyId && <span>Policy {sync.vaatunPolicyId}</span>}
        {sync.vaatunAccountId && <span className="text-neutral-500">Account {sync.vaatunAccountId}</span>}
        {sync.approvedAt && <span className="text-neutral-500">Approved {fmtDateTime(sync.approvedAt)}</span>}
      </div>
      {sync.status === 'NEEDS_ATTENTION' && sync.lastError && (
        <div className="mt-1 text-xs text-error-600">{sync.lastError}</div>
      )}
    </Card>
  );
}
