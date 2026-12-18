import { Alert, Skeleton } from 'antd';
import { useEffect, useState } from 'react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import RenewalTable from '../../components/RenewalTable';
import renewalService, {
  BucketKey,
  lakh,
  RenewalList,
} from '../../services/renewals';
import { ApiError } from '../../utils/getRestClient';
import HomeTabs, { PillSwitch } from '../Home/HomeTabs';

type Pill = 'DUE' | 'RENEWED' | 'NOT_RENEWED';
type Range = BucketKey | 'ALL';

/**
 * Renewals (developer guide): every renewal opportunity in the user's scope. Two levels, as on Home: tabs on top,
 * on the right, split due, renewed and not renewed; under Due, chips on the right split by how soon the policy expires (Overdue, 1-7 days,
 * 8-30 days...); then the list, in an open stack like Opportunities'.
 */
export default function RenewalsPage() {
  const [data, setData] = useState<RenewalList | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pill, setPill] = useState<Pill>('DUE');
  const [range, setRange] = useState<Range>('ALL');

  useEffect(() => {
    renewalService
      .list()
      .then(setData)
      .catch((e) => setError(e));
  }, []);

  const buckets = data?.buckets || [];
  const picked = buckets.find((b) => b.key === range);
  const shown = picked ? [picked] : buckets.filter((b) => b.count > 0);

  return (
    <>
      <PageHeader
        title="Renewals"
        subtitle="Policies expiring in the next 90 days."
      />
      {error && (
        <Alert type="error" showIcon message={error.message} className="mb-4" />
      )}
      {!data && !error ? (
        <Skeleton active />
      ) : (
        data && (
          <HomeTabs
            value={pill}
            onChange={(k) => setPill(k as Pill)}
            tabs={[
              {
                key: 'DUE',
                label: `Due in ${data.leadDays} days(${data.due})`,
              },
              { key: 'RENEWED', label: `Renewed(${data.renewed.length})` },
              {
                key: 'NOT_RENEWED',
                label: `Not renewed(${data.notRenewed.length})`,
              },
            ]}
          >
            <section className="flex flex-col gap-3 px-3 py-6">
              {pill === 'DUE' && (
                // the chips hug their content, on the right, as Home's do
                <div className="self-end">
                  <PillSwitch<Range>
                    label="Expiring in"
                    value={range}
                    onChange={setRange}
                    options={[
                      { value: 'ALL', label: `All(${data.due})` },
                      ...buckets.map((b) => ({
                        value: b.key,
                        label: `${b.label}(${b.count})`,
                      })),
                    ]}
                  />
                </div>
              )}

              {pill === 'DUE' &&
                (shown.some((b) => b.count) ? (
                  shown.map((b) => (
                    // each group: its name and what's at stake, a hairline, then its renewals
                    <div key={b.key} className="flex flex-col gap-3 pt-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="m-0 text-sm font-semibold leading-5 text-side-ink">
                          {b.label}
                          <span className="ml-1.5 font-medium text-side-muted">
                            {b.count}
                          </span>
                        </h2>
                        <span className="text-xs font-medium leading-none text-side-muted">
                          {[
                            b.premium ? `${lakh(b.premium)} expiring` : null,
                            b.subtitle,
                          ]
                            .filter(Boolean)
                            .join(' - ')}
                        </span>
                      </div>
                      <div aria-hidden className="h-px bg-side-card" />
                      <RenewalTable
                        rows={b.rows}
                        emptyTitle={`No renewal ${b.label.toLowerCase()}`}
                      />
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="Nothing here yet"
                    body={`Every policy on your accounts expiring in the next ${data.leadDays} days gets a renewal line here, opened by the system.`}
                  />
                ))}
              {pill === 'RENEWED' && (
                <RenewalTable
                  rows={data.renewed}
                  emptyTitle="No renewal has reached Payment Completed yet"
                />
              )}
              {pill === 'NOT_RENEWED' && (
                <RenewalTable
                  rows={data.notRenewed}
                  emptyTitle="No renewal closed as Lost, No Appetite or Withdrawn"
                />
              )}
            </section>
          </HomeTabs>
        )
      )}
    </>
  );
}
