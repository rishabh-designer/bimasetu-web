import { App, Popconfirm, Skeleton, Switch, Table, Tooltip } from 'antd';
import { useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useAuth, useMasters } from '../../../context/AuthContext';
import { useApi } from '../../../hooks/useApi';
import taskConfigService, {
  OutcomeTask,
  TaskConfig,
  TasksMaster,
  TimeUnit,
} from '../../../services/taskConfig';
import { errorMessage } from '../../../utils/format';
import { PillSwitch } from '../../Home/HomeTabs';
import OutcomeTaskModal from './OutcomeTaskModal';
import TaskConfigModal from './TaskConfigModal';
import { toast } from '../../../components/Toast';

const UNIT: Record<TimeUnit, [string, string]> = {
  M: ['min', 'min'],
  H: ['working hour', 'working hours'],
  D: ['working day', 'working days'],
};
export const dur = (n: number, u: TimeUnit) =>
  `${n} ${UNIT[u][n === 1 ? 0 : 1]}`;

/**
 * The Tasks master (prototype §4 · feedback #4, #5). Two kinds of task, owned by the opportunity's owner:
 * a call task (Call Now, closes through the call) and a to-do (Mark done). Each task is added or edited in a
 * pop-up, switched on or off, or deleted — deleting closes its open tasks.
 */
export default function TasksMasterTab() {
  const { user } = useAuth();
  const m = useMasters();
  const { message } = App.useApp();
  const api = useApi(() => taskConfigService.list(), []);
  const [tab, setTab] = useState<'stage' | 'outcome'>('stage');
  const [editing, setEditing] = useState<TaskConfig | 'new' | null>(null);
  const [editingOutcome, setEditingOutcome] = useState<OutcomeTask | null>(
    null,
  );
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const canEdit = ['ADMIN', 'MGR', 'RM_HEAD'].includes(user?.role || '');
  const d = api.data;
  if (!d) return <Skeleton active />;

  const run = async (work: () => Promise<TasksMaster>, done: string) => {
    setBusy(true);
    try {
      api.setData(await work());
      toast.success(done);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const productNames = (ids: number[]) =>
    ids.map((id) => m.products.find((p) => p.id === id)?.name || id).join(', ');
  const only = (t: { productIds: number[]; route: string }) =>
    [
      t.productIds.length ? productNames(t.productIds) : '',
      t.route === 'DUA'
        ? 'DUA only'
        : t.route === 'NON_DUA'
          ? 'Non-DUA only'
          : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const info = (key: string) => (
    <Tooltip title="What this task will do">
      <button
        type="button"
        className="ml-1 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-neutral-300 bg-neutral-0 text-[10px] text-neutral-500"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => ({ ...o, [key]: !o[key] }));
        }}
      >
        i
      </button>
    </Tooltip>
  );

  const stageRows = d.stageTasks;
  return (
    // the Tasks section, open under Masters' tabs: the note, the kind of task as chips (the second level, on the
    // right) with Add task, then the tables
    <div className="flex flex-col gap-3">
      <div className="text-sm text-neutral-600">
        A <b>call task</b> has a Call Now button and closes through the call. A{' '}
        <b>to-do</b> has a Mark done button and closes when the owner marks it
        done. Add or edit a task in the pop-up and switch it on or off.
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          <PillSwitch<'stage' | 'outcome'>
            label="Kind of task"
            value={tab}
            onChange={setTab}
            options={[
              {
                value: 'stage',
                label: `Stage tasks · ${stageRows.filter((c) => c.active).length} on`,
              },
              {
                value: 'outcome',
                label: `After a connected call · ${d.outcomeTasks.filter((o) => o.createsTask && o.active).length} on`,
              },
            ]}
          />
          {tab === 'stage' && canEdit && (
            <Button size="sm" onClick={() => setEditing('new')}>
              Add task
            </Button>
          )}
        </div>
      </div>

      {tab === 'stage' ? (
        (['PRE_SALES', 'SALES', 'POST_SALES'] as const).map((section) => (
          // each group: its name and who it is for, a hairline, then its tasks
          <div key={section} className="flex flex-col gap-3 pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 text-sm font-semibold leading-5 text-side-ink">
                {section === 'PRE_SALES'
                  ? 'Pre-sales'
                  : section === 'SALES'
                    ? 'Sales'
                    : 'Post-sales'}
              </h2>
              <span className="text-xs font-medium leading-4 text-side-muted">
                {section === 'PRE_SALES'
                  ? 'ABM steps: Prospect, Not Connected, MQL, Meeting Set-up, Meeting Completed · the prospect’s ABM'
                  : section === 'SALES'
                    ? 'website drop-off and stages 1–11 · the opportunity’s owner'
                    : 'stage 12 onwards · the RM, the ABM or both'}
              </span>
            </div>
            <div aria-hidden className="h-px bg-side-card" />
            <Table<TaskConfig>
              className="line-table-wrap"
              rowKey="id"
              size="middle"
              pagination={false}
              dataSource={stageRows.filter((c) => c.section === section)}
              rowClassName={(c) => (c.active ? '' : 'opacity-60')}
              expandable={{
                expandedRowKeys: stageRows
                  .filter((c) => open[c.code])
                  .map((c) => c.id),
                showExpandColumn: false,
                expandedRowRender: (c) => (
                  <div className="text-sm text-neutral-700">{c.explain}</div>
                ),
              }}
              columns={[
                {
                  title: 'Task',
                  render: (_, c) => (
                    <div>
                      <span className="font-medium">{c.name}</span>
                      {info(c.code)}
                      <div className="text-xs text-neutral-500">
                        {c.code}
                        {only(c) ? ` · ${only(c)}` : ''}
                      </div>
                    </div>
                  ),
                },
                {
                  title: 'Type',
                  render: (_, c) => (
                    <Chip tone={c.type === 'CALL' ? 'violet' : 'neutral'}>
                      {c.type === 'CALL' ? 'Call' : 'To-do'}
                    </Chip>
                  ),
                },
                {
                  title: 'When',
                  render: (_, c) =>
                    c.kind === 'WEB' ? (
                      <div>
                        Website drop-off
                        <div className="text-xs text-neutral-500">
                          any stage · until someone answers
                        </div>
                      </div>
                    ) : c.kind === 'RENEW' ? (
                      <div>
                        Policy expiring
                        <div className="text-xs text-neutral-500">
                          {c.daysBefore} days before expiry
                        </div>
                      </div>
                    ) : c.abmStage ? (
                      c.stageName
                    ) : (
                      `${c.stage} · ${c.stageName}`
                    ),
                },
                {
                  title: 'Timing',
                  render: (_, c) => (
                    <div>
                      Due in {dur(c.dueN, c.dueUnit)}
                      <div className="text-xs text-neutral-500">
                        {c.type === 'TODO'
                          ? c.kind === 'RENEW'
                            ? 'once per policy'
                            : c.maxTasks === 1
                              ? 'once per stage entry'
                              : `next ${dur(c.againN, c.againUnit)} after done · ${c.maxTasks > 0 ? `up to ${c.maxTasks}` : 'no maximum'}`
                          : `again in ${dur(c.againN, c.againUnit)} · ${c.maxPerDay > 0 ? `${c.maxPerDay} a day` : 'no daily limit'}`}
                      </div>
                    </div>
                  ),
                },
                { title: 'Role', render: (_, c) => c.roleText },
                {
                  title: 'Escalates after',
                  render: (_, c) =>
                    c.escN > 0 ? (
                      dur(c.escN, c.escUnit)
                    ) : (
                      <span className="text-neutral-400">never</span>
                    ),
                },
                {
                  title: 'On',
                  render: (_, c) => (
                    <Switch
                      size="small"
                      checked={c.active}
                      disabled={!canEdit || busy}
                      onChange={(on) =>
                        run(
                          () => taskConfigService.setActive(c.id, on),
                          on
                            ? `${c.name} creates tasks from the next change or check`
                            : `${c.name} creates no new tasks. Open ones stay.`,
                        )
                      }
                    />
                  ),
                },
                {
                  title: '',
                  align: 'right',
                  render: (_, c) =>
                    canEdit && (
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="secondary-neutral"
                          onClick={() => setEditing(c)}
                        >
                          Edit
                        </Button>
                        {c.kind !== 'WEB' && (
                          <Popconfirm
                            title={`Delete ${c.code}?`}
                            description="Its open tasks close. This cannot be undone."
                            okText="Delete task"
                            okButtonProps={{ danger: true }}
                            onConfirm={async () => {
                              setBusy(true);
                              try {
                                const r = await taskConfigService.remove(c.id);
                                api.setData(r.list);
                                toast.success(
                                  `Deleted ${c.code} · ${r.closedTasks ? `${r.closedTasks} open task(s) closed` : 'no open tasks'}`,
                                );
                              } catch (e) {
                                toast.error(errorMessage(e));
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            <Button size="sm" variant="link-neutral">
                              Delete
                            </Button>
                          </Popconfirm>
                        )}
                      </div>
                    ),
                },
              ]}
            />
          </div>
        ))
      ) : (
        <Table<OutcomeTask>
          className="line-table-wrap"
          rowKey="outcome"
          size="middle"
          pagination={false}
          dataSource={d.outcomeTasks}
          rowClassName={(o) => (o.createsTask && !o.active ? 'opacity-60' : '')}
          expandable={{
            expandedRowKeys: d.outcomeTasks
              .filter((o) => open[o.outcome])
              .map((o) => o.outcome),
            showExpandColumn: false,
            expandedRowRender: (o) => (
              <div className="text-sm text-neutral-700">{o.explain}</div>
            ),
          }}
          columns={[
            {
              title: 'Outcome',
              render: (_, o) => (
                <div>
                  <span className="font-medium">{o.label}</span>
                  {info(o.outcome)}
                  <div className="text-xs text-neutral-500">{o.desc}</div>
                </div>
              ),
            },
            {
              title: 'Creates',
              render: (_, o) =>
                o.createsTask ? (
                  o.name
                ) : (
                  <span className="text-neutral-400">no task</span>
                ),
            },
            {
              title: 'Due',
              render: (_, o) =>
                !o.createsTask
                  ? '-'
                  : o.outcome === 'NEW_POC'
                    ? `in ${dur(o.dueN || 15, o.dueUnit || 'M')}`
                    : 'when the owner says, on the outcome',
            },
            {
              title: 'Only for',
              render: (_, o) =>
                o.createsTask
                  ? only(o) || <span className="text-neutral-400">all</span>
                  : '-',
            },
            {
              title: 'Escalates after',
              render: (_, o) =>
                !o.createsTask ? (
                  '-'
                ) : o.escN > 0 ? (
                  dur(o.escN, o.escUnit)
                ) : (
                  <span className="text-neutral-400">never</span>
                ),
            },
            {
              title: 'On',
              render: (_, o) =>
                o.createsTask && (
                  <Switch
                    size="small"
                    checked={o.active}
                    disabled={!canEdit || busy}
                    onChange={(on) =>
                      run(
                        () =>
                          taskConfigService.updateOutcome(o.outcome, {
                            name: o.name || '',
                            active: on,
                            dueN: o.dueN,
                            dueUnit: o.dueUnit,
                            escN: o.escN,
                            escUnit: o.escUnit,
                            productIds: o.productIds,
                            route: o.route,
                          }),
                        on
                          ? `${o.label} creates its task`
                          : `${o.label} creates no task`,
                      )
                    }
                  />
                ),
            },
            {
              title: '',
              align: 'right',
              render: (_, o) =>
                canEdit &&
                o.createsTask && (
                  <Button
                    size="sm"
                    variant="secondary-neutral"
                    onClick={() => setEditingOutcome(o)}
                  >
                    Edit
                  </Button>
                ),
            },
          ]}
        />
      )}
      <div className="rounded-lg border border-neutral-200 p-3 text-xs text-neutral-600">
        {tab === 'stage'
          ? 'Tested at every change on an opportunity and at the hourly and daily checks. To-dos run alongside the call task. One open call task per opportunity: a task from a call outcome holds the stage’s task until it is done. Missed calls are counted since the last connected call - a connected call resets the count. When a limit is reached nothing more is created; the owner can mark the opportunity Lost.'
          : 'Six outcomes, the same at every call stage. A call outcome never moves the stage. Not interested and Deferred change the status straight from the call.'}
      </div>

      {editing && (
        <TaskConfigModal
          editing={editing}
          all={d.stageTasks}
          onClose={() => setEditing(null)}
          onSaved={(list, msg) => {
            api.setData(list);
            setEditing(null);
            toast.success(msg);
          }}
        />
      )}
      {editingOutcome && (
        <OutcomeTaskModal
          outcome={editingOutcome}
          onClose={() => setEditingOutcome(null)}
          onSaved={(list) => {
            api.setData(list);
            setEditingOutcome(null);
            toast.success('Saved');
          }}
        />
      )}
    </div>
  );
}
