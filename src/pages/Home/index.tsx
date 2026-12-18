import { Alert, Skeleton } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import LineTable from '../../components/LineTable';
import { Avatar } from '../../components/Avatar';
import PageHeader from '../../components/PageHeader';
import TaskList from '../../components/TaskList';
import { useHome } from './operations';
import RenewalHomeSection from './RenewalHome';
import HomeTabs, { HomeTab, PillSwitch, TabSection } from './HomeTabs';
import UpcomingRenewalsPanel from './UpcomingRenewalsPanel';
import { useRenewalHome } from './useRenewalHome';

/** The executive home answers one question: what do I have to do today (PRD §3.4). */
/** Newly assigned, by when it was assigned (QA 29). "All" keeps anything older than this month in reach. */
const WINDOWS = [
  { key: 'today', label: 'Today', from: () => dayjs().startOf('day') },
  {
    key: '3d',
    label: 'Last 3 days',
    from: () => dayjs().startOf('day').subtract(2, 'day'),
  },
  {
    key: 'week',
    label: 'This week',
    from: () => dayjs().startOf('week').add(1, 'day'),
  },
  { key: 'month', label: 'This month', from: () => dayjs().startOf('month') },
  { key: 'all', label: 'All', from: () => null },
] as const;
type WindowKey = (typeof WINDOWS)[number]['key'];

export default function HomePage() {
  const { data, loading, error, greeting, user, workMode } = useHome();
  const newly = data?.newlyAssigned;
  const counts = useMemo(() => {
    const out = {} as Record<WindowKey, number>;
    WINDOWS.forEach((w) => {
      const from = w.from();
      // a Monday-based week: on Sunday startOf('week') + 1 day is tomorrow, so step back a week
      const start =
        w.key === 'week' && from && from.isAfter(dayjs())
          ? from.subtract(7, 'day')
          : from;
      out[w.key] = (newly || []).filter(
        (l) => !start || (l.assignedAt && !dayjs(l.assignedAt).isBefore(start)),
      ).length;
    });
    return out;
  }, [newly]);
  const [windowKey, setWindowKey] = useState<WindowKey | null>(null);
  // opens on the narrowest window that has at least one lead
  useEffect(() => {
    if (newly && windowKey === null) {
      setWindowKey((WINDOWS.find((w) => counts[w.key] > 0) || WINDOWS[0]).key);
    }
  }, [newly, counts, windowKey]);
  const shownNewly = useMemo(() => {
    const w = WINDOWS.find((x) => x.key === (windowKey || 'all'))!;
    const from = w.from();
    const start =
      w.key === 'week' && from && from.isAfter(dayjs())
        ? from.subtract(7, 'day')
        : from;
    return (newly || []).filter(
      (l) => !start || (l.assignedAt && !dayjs(l.assignedAt).isBefore(start)),
    );
  }, [newly, windowKey]);
  // the Sales Executive works from the other cards; the quiet list is for those who look across a book (QA 24)
  const showQuiet = user?.role !== 'EXEC';
  const showRenewals =
    user?.role === 'RM' || user?.role === 'RM_HEAD' || workMode === 'POST';
  const renewals = useRenewalHome(showRenewals);
  const urgentTasks = (data?.tasks || []).some(
    (t) => t.state === 'ESCALATED' || t.state === 'OVERDUE',
  );

  // Figma 1772:70712: everything after the urgent renewals sits in one tab bar
  const tabs: HomeTab[] = data
    ? [
        ...(showRenewals
          ? [
              {
                key: 'upcoming',
                label: 'Upcoming Renewals',
                // the nearest range (8-30 days) has something in it
                alert: !!renewals.data?.upcoming[0]?.rows.length,
                panel: renewals.data ? (
                  <UpcomingRenewalsPanel upcoming={renewals.data.upcoming} />
                ) : (
                  <Skeleton active className="p-3" />
                ),
              },
            ]
          : []),
        {
          key: 'newly',
          label: 'Newly Assigned',
          panel: (
            <TabSection
              title="Newly Assigned"
              count={shownNewly.length}
              hint="Not contacted yet, sorted by website-lead priority"
              controls={
                <PillSwitch
                  label="Assigned"
                  value={windowKey || 'all'}
                  onChange={(v) => setWindowKey(v)}
                  options={WINDOWS.map((w) => ({
                    value: w.key,
                    label: `${w.label}(${counts[w.key]})`,
                  }))}
                />
              }
            >
              <LineTable
                lines={shownNewly}
                columns={['priority', 'account', 'product', 'stage', 'days']}
                emptyTitle="Nothing newly assigned"
                pageSize={5}
              />
            </TabSection>
          ),
        },
        {
          key: 'tasks',
          label: 'Tasks',
          // something escalated or overdue
          alert: urgentTasks,
          panel: (
            <TabSection
              title="Tasks"
              count={data.tasks.length}
              hint="Escalated, overdue and due today"
            >
              <TaskList tasks={data.tasks} emptyTitle="No tasks due today" />
            </TabSection>
          ),
        },
        {
          key: 'action',
          label: 'Action Required',
          panel: (
            <TabSection
              title="Action Required"
              count={data.actionRequired.length}
              hint="Opportunities waiting on us, and parked ones due to revisit"
            >
              <LineTable
                lines={data.actionRequired}
                columns={['account', 'product', 'stage', 'why', 'days']}
                emptyTitle="Nothing is waiting on you"
                pageSize={5}
              />
            </TabSection>
          ),
        },
        ...(showQuiet
          ? [
              {
                key: 'quiet',
                label: 'No Activity in 30 Days',
                panel: (
                  <TabSection
                    title="No Activity in 30 Days"
                    count={data.quiet.length}
                    hint="With the client or the insurer and silent"
                  >
                    <LineTable
                      lines={data.quiet}
                      columns={[
                        'account',
                        'product',
                        'stage',
                        'waiting',
                        'quiet',
                      ]}
                      emptyTitle="No quiet lines"
                      pageSize={5}
                    />
                  </TabSection>
                ),
              },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <PageHeader
        title={`${greeting}, ${user?.name.split(' ')[0]}`}
        subtitle="What needs you today"
        avatar={user && <Avatar name={user.name} size="lg" />}
        // with Renewals, the Ikkat Line sits under its numbers instead (Figma 1770:68397)
        divider={!showRenewals}
      />
      {error && (
        <Alert type="error" showIcon message={error.message} className="mb-4" />
      )}
      {showRenewals &&
        (renewals.error ? (
          <Alert
            type="error"
            showIcon
            message={renewals.error.message}
            className="mb-4"
          />
        ) : renewals.data ? (
          <RenewalHomeSection
            data={renewals.data}
            onMonth={renewals.setMonth}
          />
        ) : (
          <Skeleton active className="mb-4" />
        ))}
      {loading && !data ? <Skeleton active /> : <HomeTabs tabs={tabs} />}
    </>
  );
}
