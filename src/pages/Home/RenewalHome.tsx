import { Alert, Modal, Skeleton, Tabs } from 'antd';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import RenewalTable from '../../components/RenewalTable';
import renewalService, {
  lakh,
  MonthList,
  RenewalHome,
} from '../../services/renewals';
import { fmtDate, inr, toTitleCase } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import RenewalNumbers from './RenewalNumbers';

/**
 * The renewal part of the RM home, in Figma 1770:68397's order: the month's numbers, the Ikkat Line, then the
 * renewals that need the RM now. Upcoming renewals live in Home's tabs (UpcomingRenewalsPanel).
 */
export default function RenewalHomeSection({
  data,
  onMonth,
}: {
  data: RenewalHome;
  onMonth: (month: string) => void;
}) {
  const [listOpen, setListOpen] = useState(false);
  const navigate = useNavigate();
  const { urgent } = data;
  const monthLabel =
    data.months.find((m) => m.value === data.month)?.label || data.month;
  return (
    <>
      <RenewalNumbers
        data={data}
        onMonth={onMonth}
        onOpenList={() => setListOpen(true)}
      />

      {/* Figma 1770:69742: what needs the RM now - a red headline, the count in grey, then the table */}
      {urgent.rows.length > 0 && (
        <section className="mb-4 flex flex-col gap-3 px-3 py-6">
          <header className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1 text-sm leading-none">
              <h3 className="m-0 text-sm font-semibold leading-none text-side-error-ink">
                {urgent.rows.length} renewal
                {urgent.rows.length === 1 ? ' needs' : 's need'} you now
              </h3>
              <span className="font-medium text-side-muted">
                {[
                  urgent.lapsed ? `${urgent.lapsed} lapsed` : null,
                  urgent.expiring
                    ? `${urgent.expiring} expiring in ${data.urgentDays} days`
                    : null,
                  urgent.atRisk ? `${lakh(urgent.atRisk)} at risk` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <Button
              variant="ghost"
              size="xs"
              className="bg-neutral-0"
              onClick={() => navigate('/renewals')}
            >
              All renewals
            </Button>
          </header>
          <div aria-hidden className="h-px bg-side-card" />
          <div className="pt-3">
            <RenewalTable rows={urgent.rows} />
          </div>
        </section>
      )}

      <MonthListModal
        open={listOpen}
        month={data.month}
        label={monthLabel}
        onClose={() => setListOpen(false)}
      />
    </>
  );
}

/** View list: the month's renewals with how each ended, and the cross-sells paid that month. */
function MonthListModal({
  open,
  month,
  label,
  onClose,
}: {
  open: boolean;
  month: string;
  label: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<MonthList | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  useEffect(() => {
    if (!open) return;
    setData(null);
    setError(null);
    renewalService
      .monthList(month)
      .then(setData)
      .catch((e) => setError(e));
  }, [open, month]);
  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      // a fixed 1200 × 720 box (shorter screens keep 16px clear); the list scrolls inside it
      width={1200}
      centered
      styles={{
        content: {
          height: 720,
          maxHeight: 'calc(100vh - 32px)',
          display: 'flex',
          flexDirection: 'column',
        },
        body: { flex: 1, minHeight: 0, overflowY: 'auto' },
      }}
      title={`Renewals and Cross-Sells · ${label}`}
      destroyOnHidden
    >
      {error && <Alert type="error" showIcon message={error.message} />}
      {!data && !error && <Skeleton active />}
      {data && (
        // the month's two lists as tabs (the app-wide tab bar), renewals first
        <Tabs
          // the tab bar stays put while the list scrolls under it
          className="[&>.ant-tabs-nav]:sticky [&>.ant-tabs-nav]:top-0 [&>.ant-tabs-nav]:z-10 [&>.ant-tabs-nav]:bg-neutral-0"
          items={[
            {
              key: 'renewals',
              label: `Renewals Due(${data.renewals.length})`,
              children: (
                <RenewalTable
                  rows={data.renewals}
                  showMark
                  emptyTitle="No policy expires this month"
                />
              ),
            },
            {
              key: 'crossSells',
              label: `Cross-Sells(${data.crossSells.length})`,
              children: (
                <>
                  {data.crossSells.length ? (
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="text-left text-xs font-medium text-neutral-500">
                          <th className="px-3 py-2">Opportunity</th>
                          <th className="px-3 py-2">Account</th>
                          <th className="px-3 py-2">Product</th>
                          <th className="px-3 py-2">Paid</th>
                          <th className="px-3 py-2 text-right">Premium</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.crossSells.map((c) => (
                          <tr
                            key={c.id}
                            className="border-0 border-t border-solid border-neutral-100"
                          >
                            <td className="px-3 py-2">
                              <Link
                                to={`/opportunities/${c.id}`}
                                className="text-primary-400"
                              >
                                {c.code}
                              </Link>
                            </td>
                            <td className="px-3 py-2">
                              {toTitleCase(c.accountName)}
                            </td>
                            <td className="px-3 py-2">{c.product}</td>
                            <td className="px-3 py-2">{fmtDate(c.paidAt)}</td>
                            <td className="px-3 py-2 text-right">
                              {c.amount ? inr(c.amount) : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="m-0 text-sm text-neutral-500">
                      No new product sold to your accounts this month.
                    </p>
                  )}
                </>
              ),
            },
          ]}
        />
      )}
    </Modal>
  );
}
