import { Skeleton } from 'antd';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import PageHeader from '../../components/PageHeader';
import TaskList from '../../components/TaskList';
import HomeTabs from '../Home/HomeTabs';
import { AddTaskModal } from '../LineWorkspace/components/ManageModals';
import { useTasks } from './operations';

/** The task queue, grouped by urgency — escalated, overdue, due today, upcoming (PRD §9). */
export default function TasksPage() {
  const op = useTasks();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle="Call tasks have Call now; to-dos are marked done. Follow-up and manual tasks never escalate."
        showScope
        actions={<Button onClick={() => op.setAdding(true)}>Add a task</Button>}
      />
      {/* The page's one split as tabs, on the right as on Home; the tasks under them, unboxed */}
      <HomeTabs
        value={op.filter}
        onChange={op.setFilter}
        tabs={op.filterOptions.map((o) => ({
          key: String(o.value),
          label: String(o.label),
        }))}
      >
        <section className="flex flex-col px-3 py-6">
          {op.loading && !op.data ? (
            <Skeleton active />
          ) : (
            <TaskList
              tasks={op.visible}
              showOwner={op.showOwner}
              emptyTitle="No tasks here"
              actions={(t) => (
                <>
                  {t.ownerId === op.userId &&
                    (t.isCall && t.prospectId ? (
                      // a pre-sales call is made and logged on the prospect, which does the task
                      <Button
                        size="sm"
                        onClick={() => navigate(`/prospects/${t.prospectId}`)}
                      >
                        Open prospect
                      </Button>
                    ) : t.isCall && t.lineId ? (
                      // a call task closes through the call, on the opportunity
                      <Button
                        size="sm"
                        onClick={() =>
                          navigate(`/opportunities/${t.lineId}?call=${t.id}`)
                        }
                      >
                        Call now
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary-neutral"
                        onClick={() => op.complete(t.id)}
                      >
                        {t.isTodo ? 'Mark done' : 'Done'}
                      </Button>
                    ))}
                  {t.state === 'ESCALATED' && op.canCloseEscalated(t) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => op.closeEscalated(t.id)}
                    >
                      Close escalated
                    </Button>
                  )}
                </>
              )}
            />
          )}
        </section>
      </HomeTabs>
      <AddTaskModal
        open={op.adding}
        onClose={() => op.setAdding(false)}
        onSubmit={op.add}
      />
    </>
  );
}
