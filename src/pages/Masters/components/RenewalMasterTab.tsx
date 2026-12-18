import { Alert, App, Skeleton, Switch } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { Chip } from '../../../components/Chips';
import renewalService, {
  RenewalMaster,
  RenewalMasterProduct,
} from '../../../services/renewals';
import { ApiError } from '../../../utils/getRestClient';
import { toast } from '../../../components/Toast';

/**
 * Renewal master (developer guide): which products renew. A product marked not renewable gets no renewal opportunity,
 * is left out of every renewal list and does not count in Renewal %. Admin changes it; others read it.
 */
export default function RenewalMasterTab() {
  const { message } = App.useApp();
  const [data, setData] = useState<RenewalMaster | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    renewalService
      .master()
      .then(setData)
      .catch((e) => setError(e));
  }, []);

  const groups = useMemo(() => {
    const out = new Map<string, RenewalMasterProduct[]>();
    (data?.products || []).forEach((p) => {
      out.set(p.category, [...(out.get(p.category) || []), p]);
    });
    return [...out.entries()];
  }, [data]);

  const toggle = async (p: RenewalMasterProduct, renewable: boolean) => {
    setBusy(p.id);
    try {
      const res = await renewalService.setRenewable(p.id, renewable);
      setData(res);
      const opened = res.changed?.opened || 0;
      toast.success(
        renewable
          ? `${p.name} renews${opened ? ` · ${opened} renewal opportunit${opened === 1 ? 'y' : 'ies'} opened for policies expiring in the next 90 days` : ''}`
          : `${p.name} no longer renews - it leaves every renewal list and Renewal %`,
      );
    } catch (e: any) {
      toast.error(e?.message || 'Not saved');
    } finally {
      setBusy(null);
    }
  };

  if (error) return <Alert type="error" showIcon message={error.message} />;
  if (!data) return <Skeleton active />;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Chip>Products({data.counts.products})</Chip>
        <Chip tone="green">Renewable({data.counts.renewable})</Chip>
        <Chip tone="red">Not renewable({data.counts.notRenewable})</Chip>
        {!data.canEdit && <Chip tone="violet">View only</Chip>}
      </div>
      <Alert
        className="mb-4"
        type="info"
        showIcon
        message="Every policy of a renewable product gets one renewal opportunity, 90 days before it expires. Turning a product on opens them straight away for its policies expiring in the next 90 days."
      />
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-medium text-neutral-500">
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Renews</th>
              <th className="px-3 py-2 text-right">Policies in force</th>
              <th className="px-3 py-2 text-right">Expiring in 90 days</th>
              <th className="px-3 py-2 text-right">
                Open renewal opportunities
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map(([category, products]) => [
              <tr key={`g-${category}`}>
                <td
                  colSpan={5}
                  className="bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-600"
                >
                  {category}
                </td>
              </tr>,
              ...products.map((p) => (
                <tr
                  key={p.id}
                  className="border-0 border-t border-solid border-neutral-100"
                >
                  <td className="px-3 py-2 text-neutral-900">{p.name}</td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <Switch
                        size="small"
                        checked={p.renewable}
                        disabled={!data.canEdit}
                        loading={busy === p.id}
                        onChange={(v) => toggle(p, v)}
                      />
                      <span
                        className={
                          p.renewable ? 'text-success-700' : 'text-neutral-500'
                        }
                      >
                        {p.renewable ? 'Renewable' : 'Not renewable'}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">{p.policiesInForce}</td>
                  <td className="px-3 py-2 text-right">{p.expiring90}</td>
                  <td className="px-3 py-2 text-right">
                    {p.openRenewals === null ? '-' : p.openRenewals}
                  </td>
                </tr>
              )),
            ])}
          </tbody>
        </table>
      </div>
    </>
  );
}
