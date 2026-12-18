import { Alert, Skeleton } from 'antd';
import { useEffect, useState } from 'react';
import RenewalTable from '../../components/RenewalTable';
import renewalService, { RenewalRow } from '../../services/renewals';
import { ApiError } from '../../utils/getRestClient';

/**
 * The account's renewals (developer guide): each renewal is its own opportunity, linked to the policy it renews.
 * Due ones first (soonest expiry), then the renewed and not-renewed ones.
 */
export default function AccountRenewals({
  accountId,
  onCount,
}: {
  accountId: number;
  onCount?: (n: number) => void;
}) {
  const [rows, setRows] = useState<RenewalRow[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    renewalService
      .list(accountId)
      .then((d) => {
        const all = [
          ...d.buckets.flatMap((b) => b.rows),
          ...d.renewed,
          ...d.notRenewed,
        ];
        setRows(all);
        onCount?.(all.length);
      })
      .catch((e) => setError(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  if (error) return <Alert type="error" showIcon message={error.message} />;
  if (!rows) return <Skeleton active />;
  return (
    <>
      <p className="mb-3 mt-0 text-sm text-neutral-500">
        Each renewal is its own opportunity, opened 90 days before the policy it
        renews expires.
      </p>
      <RenewalTable
        rows={rows}
        emptyTitle="No policy on this account is due for renewal"
      />
    </>
  );
}
