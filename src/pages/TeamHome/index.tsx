import { Alert, Skeleton } from 'antd';
import Button from '../../components/Button';
import LineTable from '../../components/LineTable';
import PageHeader from '../../components/PageHeader';
import TaskList from '../../components/TaskList';
import HomeTabs, { HomeTab, TabSection } from '../Home/HomeTabs';
import { useTeamHome } from './operations';
import PeopleTable from './PeopleTable';
import StageGroups from './StageGroups';

/**
 * The manager / head team home (PRD §3.4): sees everything, acts on none of it —
 * except closing an escalated task. To work a line, take ownership from the line.
 */
export default function TeamHomePage() {
  const { data, loading, error, closing, closeEscalated, groups } =
    useTeamHome();
  // as on Home, the numbers come first and the lists sit under one right-aligned tab bar
  const tabs: HomeTab[] = data
    ? [
        {
          key: 'escalated',
          label: 'Escalated Tasks',
          alert: data.attention.length > 0,
          panel: (
            <TabSection
              title="Escalated Tasks"
              count={data.attention.length}
              hint="Needs your attention - the one thing you can close from here"
            >
              <TaskList
                tasks={data.attention}
                showOwner
                emptyTitle="Nothing escalated"
                actions={(t) => (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={closing === t.id}
                    onClick={() => closeEscalated(t.id)}
                  >
                    Close task
                  </Button>
                )}
              />
            </TabSection>
          ),
        },
        {
          key: 'people',
          label: 'People',
          // someone has an overdue task
          alert: data.people.some((p) => p.overdue > 0),
          panel: (
            <TabSection
              title="People"
              count={data.people.length}
              hint="Open lines, escalations and overdue tasks per person"
            >
              <PeopleTable people={data.people} />
            </TabSection>
          ),
        },
        {
          key: 'stalled',
          label: 'Stalled',
          panel: (
            <TabSection
              title="Stalled"
              count={data.stalled.length}
              hint="Lines that stopped moving, and why"
            >
              <LineTable
                lines={data.stalled}
                columns={['account', 'product', 'owner', 'why']}
                emptyTitle="Nothing stalled"
              />
            </TabSection>
          ),
        },
      ]
    : [];
  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Your team's work - read-only. Take ownership of a line to act on it."
        // the Ikkat Line sits under the numbers instead, as on Home
        divider={false}
      />
      {error && (
        <Alert type="error" showIcon message={error.message} className="mb-4" />
      )}
      {loading && !data ? (
        <Skeleton active />
      ) : (
        data && (
          <>
            <StageGroups groups={groups} empty={!data.pipeline.length} />
            <HomeTabs tabs={tabs} />
          </>
        )
      )}
    </>
  );
}
