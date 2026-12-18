import { Alert, Input, InputNumber, Modal, Radio, Select } from 'antd';
import { useMemo, useState } from 'react';
import { useMasters } from '../../../context/AuthContext';
import taskConfigService, {
  ABM_STEPS,
  AbmStep,
  Route,
  StopMode,
  TaskConfig,
  TaskConfigPayload,
  TasksMaster,
  Team,
  TimeUnit,
} from '../../../services/taskConfig';
import { errorMessage } from '../../../utils/format';
import { dur } from './TasksMasterTab';

const SALES_END = 12;

type Draft = TaskConfigPayload & { stageChoice: string };

function draftOf(c: TaskConfig | null): Draft {
  if (!c)
    return {
      kind: 'STAGE',
      stage: 2,
      abmStage: null,
      stageChoice: '2',
      name: '',
      productIds: [],
      route: 'BOTH',
      team: 'RM',
      dueN: 2,
      dueUnit: 'H',
      againN: 4,
      againUnit: 'H',
      maxPerDay: 3,
      stopMode: 'AFTER_N',
      stopN: 10,
      stopPeriodN: 5,
      stopPeriodUnit: 'D',
      stopTaskId: null,
      maxTasks: 1,
      closeMode: 'STAGE',
      daysBefore: 60,
      escN: 1,
      escUnit: 'D',
      active: true,
    };
  return {
    kind: c.kind,
    stage: c.stage,
    abmStage: c.abmStage,
    stageChoice: c.abmStage
      ? `abm:${c.abmStage}`
      : c.kind === 'RENEW'
        ? 'renew'
        : String(c.stage ?? ''),
    name: c.name,
    productIds: c.productIds,
    route: c.route,
    team: c.team || 'RM',
    dueN: c.dueN,
    dueUnit: c.dueUnit,
    againN: c.againN,
    againUnit: c.againUnit,
    maxPerDay: c.maxPerDay,
    stopMode: c.stopMode,
    stopN: c.stopN,
    stopPeriodN: c.stopPeriodN ?? 5,
    stopPeriodUnit: c.stopPeriodUnit ?? 'D',
    stopTaskId: c.stopTaskId,
    maxTasks: c.maxTasks,
    closeMode: c.closeMode,
    daysBefore: c.daysBefore ?? 60,
    escN: c.escN,
    escUnit: c.escUnit,
    active: c.active,
  };
}

const UNITS = [
  { value: 'M', label: 'Minutes' },
  { value: 'H', label: 'Hours' },
  { value: 'D', label: 'Days' },
];

function NumUnit({
  n,
  u,
  onN,
  onU,
}: {
  n: number | null;
  u: TimeUnit | null;
  onN: (v: number) => void;
  onU: (v: TimeUnit) => void;
}) {
  return (
    <div className="flex gap-2">
      <InputNumber
        min={0}
        value={n ?? 0}
        onChange={(v) => onN(Number(v) || 0)}
        className="w-24"
      />
      <Select
        value={u || 'H'}
        onChange={onU}
        options={UNITS}
        className="w-32"
      />
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <div className="mb-1 text-sm font-medium text-neutral-800">{label}</div>
      {children}
      {hint && <div className="mt-1 text-xs text-neutral-500">{hint}</div>}
    </div>
  );
}

/** Add a task / Edit call task / Edit to-do (prototype FLOWS.ctForm). */
export default function TaskConfigModal({
  editing,
  all,
  onClose,
  onSaved,
}: {
  editing: TaskConfig | 'new';
  all: TaskConfig[];
  onClose: () => void;
  onSaved: (list: TasksMaster, message: string) => void;
}) {
  const m = useMasters();
  const existing = editing === 'new' ? null : editing;
  const [d, setD] = useState<Draft>(() => draftOf(existing));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  const isTodo = d.kind === 'TODO' || d.kind === 'RENEW';
  // a pre-sales task, for an ABM step (QA round 4 #1)
  const abm = !!d.abmStage;
  const post = !abm && (d.kind === 'RENEW' || (d.stage || 0) >= SALES_END);
  const others = all.filter(
    (c) => c.id !== existing?.id && c.type === 'CALL' && c.kind !== 'WEB',
  );
  const stageOptions = [
    ...(existing && !abm
      ? []
      : [
          {
            label: 'Pre-sales · ABM steps',
            options: ABM_STEPS.map((s) => ({
              value: `abm:${s.code}`,
              label: `${s.name} (pre-sales)`,
            })),
          },
        ]),
    {
      label: 'Opportunity stages',
      options: [
        ...m.stages.map((s) => ({
          value: String(s.n),
          label: `${s.n} · ${s.name}${s.n >= SALES_END ? ' (post-sales)' : ''}`,
        })),
        ...(isTodo
          ? [
              {
                value: 'renew',
                label: 'Renewal · policy expiring (post-sales)',
              },
            ]
          : []),
      ],
    },
  ];

  const explain = useMemo(() => {
    const stageName =
      m.stages.find((s) => s.n === d.stage)?.name || `stage ${d.stage}`;
    const who = !post
      ? 'Sales or RM - whoever owns the opportunity'
      : d.team === 'ABM'
        ? 'the ABM (the RM if the account has no ABM yet)'
        : d.team === 'BOTH'
          ? 'the RM and the ABM - one each; when either is done, the other’s closes too'
          : 'the RM';
    const esc =
      d.escN > 0
        ? `If it is not done it escalates to the owner’s manager ${dur(d.escN, d.escUnit)} after it is due.`
        : 'It never escalates.';
    const name = d.name || '…';
    if (abm) {
      const step = ABM_STEPS.find((s) => s.code === d.abmStage)?.name;
      if (d.kind === 'TODO')
        return `When a prospect reaches ${step}, a to-do “${name}” is created for the ABM who owns it, due in ${dur(d.dueN, d.dueUnit)}. Once each time it reaches the step; it closes when marked done, or by itself when the prospect moves on. ${esc}`;
      const due =
        d.abmStage === 'MEETING_SETUP' && !(d.dueN > 0)
          ? 'due at the booked consultation call'
          : `due in ${dur(d.dueN, d.dueUnit)}`;
      return `When a prospect reaches ${step}, a call task “${name}” is created for the ABM who owns it, ${due}. Logging outreach does it; if the prospect is still at ${step}, the next one is due ${dur(d.againN, d.againUnit)} later. It closes by itself when the prospect moves on. ${esc}`;
    }
    if (d.kind === 'RENEW')
      return `When a customer’s policy is ${d.daysBefore} days or less from expiry, a to-do “${name}” is created for ${who}, due in ${dur(d.dueN, d.dueUnit)}. Once per policy. It closes only when marked done. ${esc}`;
    if (d.kind === 'TODO')
      return `When an opportunity is at ${d.stage} · ${stageName}, a to-do “${name}” is created for ${who}, due in ${dur(d.dueN, d.dueUnit)}. It closes ${d.closeMode === 'DONE' ? 'only when marked done, even if the opportunity moves on' : 'when marked done, or by itself when the opportunity leaves the stage'}. ${d.maxTasks === 1 ? 'Once each time the opportunity enters the stage.' : `The next is due ${dur(d.againN, d.againUnit)} after one is done${d.maxTasks > 0 ? `, up to ${d.maxTasks}` : ', with no maximum'}.`} ${esc}`;
    const stop =
      d.stopMode === 'AFTER_N'
        ? `, or after ${d.stopN || 0} missed calls since the last connected call`
        : d.stopMode === 'AFTER_PERIOD'
          ? `, or ${dur(d.stopPeriodN || 0, d.stopPeriodUnit || 'D')} after its first task`
          : d.stopMode === 'WHEN_TASK'
            ? `, or when “${others.find((o) => o.id === d.stopTaskId)?.name || 'the chosen task'}” is done`
            : '';
    const when =
      d.kind === 'WEB'
        ? 'an opportunity came from a website drop-off and nobody has reached the customer yet'
        : `an opportunity is at ${d.stage} · ${stageName}`;
    return `When ${when}, a call task “${name}” is created for ${who}, due in ${dur(d.dueN, d.dueUnit)}. If the customer does not pick up, the task closes and the next one is due in ${dur(d.againN, d.againUnit)}${d.maxPerDay > 0 ? `, at most ${d.maxPerDay} a day` : ', with no daily limit'}. It stops when the opportunity leaves the stage${stop}. ${esc}`;
  }, [d, post, abm, m.stages, others]);

  const save = async () => {
    setSaving(true);
    setError(null);
    const body: TaskConfigPayload = {
      kind: d.kind,
      stage: abm || d.kind === 'WEB' || d.kind === 'RENEW' ? null : d.stage,
      abmStage: abm ? d.abmStage : null,
      name: d.name,
      productIds: d.productIds,
      route: d.route,
      team: post ? d.team : null,
      dueN: d.dueN,
      dueUnit: d.dueUnit,
      againN: d.againN,
      againUnit: d.againUnit,
      maxPerDay: d.maxPerDay,
      stopMode: d.stopMode,
      stopN: d.stopN,
      stopPeriodN: d.stopPeriodN,
      stopPeriodUnit: d.stopPeriodUnit,
      stopTaskId: d.stopTaskId,
      maxTasks: d.maxTasks,
      closeMode: d.closeMode,
      daysBefore: d.kind === 'RENEW' ? d.daysBefore : null,
      escN: d.escN,
      escUnit: d.escUnit,
      active: d.active,
    };
    try {
      const r = existing
        ? await taskConfigService.update(existing.id, body)
        : await taskConfigService.create(body);
      onSaved(
        r.list,
        existing
          ? 'Saved. Tasks already open keep their dates.'
          : isTodo
            ? 'To-do added - opportunities already at that stage get it now.'
            : 'Task added - it applies from the next change on an opportunity or the next check.',
      );
    } catch (e: any) {
      setError(
        e?.details
          ? e.details.map((x: any) => `${x.field}: ${x.message}`).join('; ')
          : errorMessage(e),
      );
    } finally {
      setSaving(false);
    }
  };

  const title = existing
    ? isTodo
      ? 'Edit to-do'
      : 'Edit call task'
    : 'Add a task';
  const canSave = !!d.name.trim();

  return (
    <Modal
      open
      width={760}
      title={title}
      okText={existing ? 'Save' : 'Add task'}
      confirmLoading={saving}
      okButtonProps={{ disabled: !canSave }}
      onOk={save}
      onCancel={onClose}
    >
      {error && (
        <Alert type="error" showIcon message={error} className="mb-4" />
      )}
      {d.kind !== 'WEB' && (
        <Field
          label="Task type"
          hint={
            isTodo
              ? 'No call: the owner does it and marks it done.'
              : 'Closes through the call: Call Now places a click-to-call.'
          }
        >
          <Radio.Group
            optionType="button"
            disabled={!!existing}
            value={isTodo ? 'TODO' : 'STAGE'}
            onChange={(e) =>
              set(
                e.target.value === 'TODO'
                  ? { kind: 'TODO', maxTasks: 1, closeMode: 'STAGE' }
                  : {
                      kind: 'STAGE',
                      stage: d.stage || 2,
                      stageChoice: String(d.stage || 2),
                    },
              )
            }
            options={[
              { value: 'STAGE', label: 'Call task · Call Now' },
              { value: 'TODO', label: 'To-do · Mark done' },
            ]}
          />
        </Field>
      )}
      <div className="grid gap-x-4 md:grid-cols-2">
        <Field
          label="Task name"
          hint="What the owner sees. {customer}, {contact} and {product} are filled in."
        >
          <Input
            value={d.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder={
              isTodo
                ? 'Collect the signed proposal form'
                : 'Consultation Setup · call'
            }
          />
        </Field>
        <Field
          label={d.kind === 'WEB' ? 'When' : 'Stage'}
          hint={
            abm
              ? 'Pre-sales - the task goes to the ABM who owns the prospect.'
              : post
                ? 'Post-sales - choose the role below.'
                : 'The task goes to the opportunity’s owner.'
          }
        >
          {d.kind === 'WEB' ? (
            <Input
              disabled
              value="Website drop-off · any stage, until someone answers"
            />
          ) : (
            <Select
              className="w-full"
              value={d.stageChoice}
              options={stageOptions}
              // a saved task keeps its side: an ABM task its step, an opportunity task its stages
              disabled={!!existing && abm}
              onChange={(v) =>
                set(
                  v.startsWith('abm:')
                    ? {
                        stageChoice: v,
                        abmStage: v.slice(4) as AbmStep,
                        stage: null,
                        kind: d.kind === 'RENEW' ? 'TODO' : d.kind,
                        productIds: [],
                        route: 'BOTH',
                      }
                    : v === 'renew'
                      ? {
                          stageChoice: v,
                          kind: 'RENEW',
                          stage: null,
                          abmStage: null,
                        }
                      : {
                          stageChoice: v,
                          stage: Number(v),
                          abmStage: null,
                          kind: d.kind === 'RENEW' ? 'TODO' : d.kind,
                        },
                )
              }
            />
          )}
        </Field>
      </div>
      <Field
        label="Role"
        hint={
          post
            ? 'Both = the RM and the ABM each get it; when either completes it, the other’s closes too. No ABM yet → the RM.'
            : 'Before Payment Completed the task goes to whoever owns the opportunity. Pick stage 12 or later to choose RM, ABM or both.'
        }
      >
        {post && d.kind !== 'WEB' ? (
          <Radio.Group
            optionType="button"
            value={d.team || 'RM'}
            onChange={(e) => set({ team: e.target.value as Team })}
            options={[
              { value: 'RM', label: 'RM' },
              { value: 'ABM', label: 'ABM' },
              { value: 'BOTH', label: 'ABM and RM' },
            ]}
          />
        ) : (
          <Input
            disabled
            value={abm ? 'The ABM who owns the prospect' : 'Sales or RM'}
            className="max-w-xs"
          />
        )}
      </Field>
      {/* products and route are an opportunity's; a prospect task has neither */}
      {!abm && (
        <div className="grid gap-x-4 md:grid-cols-2">
          <Field label="Products">
            <Select
              mode="multiple"
              allowClear
              className="w-full"
              placeholder="All products"
              value={d.productIds}
              onChange={(v) => set({ productIds: v })}
              options={m.products.map((p) => ({ value: p.id, label: p.name }))}
            />
          </Field>
          <Field label="Route">
            <Radio.Group
              optionType="button"
              value={d.route}
              onChange={(e) => set({ route: e.target.value as Route })}
              options={[
                { value: 'BOTH', label: 'DUA and Non-DUA' },
                { value: 'DUA', label: 'DUA' },
                { value: 'NON_DUA', label: 'Non-DUA' },
              ]}
            />
          </Field>
        </div>
      )}

      {d.kind === 'RENEW' && (
        <div className="grid gap-x-4 md:grid-cols-2">
          <Field
            label="Days before expiry"
            hint="Created once per policy, when it is this close to expiry."
          >
            <InputNumber
              min={1}
              max={365}
              value={d.daysBefore ?? 60}
              onChange={(v) => set({ daysBefore: Number(v) || 60 })}
            />
          </Field>
          <Field label="Due in" hint="From when it is created.">
            <NumUnit
              n={d.dueN}
              u={d.dueUnit}
              onN={(v) => set({ dueN: v })}
              onU={(v) => set({ dueUnit: v })}
            />
          </Field>
        </div>
      )}
      {d.kind === 'TODO' && (
        <>
          <div className="grid gap-x-4 md:grid-cols-3">
            <Field
              label="Due in"
              hint="From when the opportunity reaches the stage."
            >
              <NumUnit
                n={d.dueN}
                u={d.dueUnit}
                onN={(v) => set({ dueN: v })}
                onU={(v) => set({ dueUnit: v })}
              />
            </Field>
            <Field
              label="Maximum tasks"
              hint="Each time the opportunity enters the stage."
            >
              <Select
                value={d.maxTasks}
                onChange={(v) => set({ maxTasks: v })}
                options={[
                  { value: 1, label: '1 · once' },
                  ...[2, 3, 4, 5, 6, 8, 10].map((n) => ({
                    value: n,
                    label: String(n),
                  })),
                  { value: 0, label: 'No maximum' },
                ]}
              />
            </Field>
            {d.maxTasks !== 1 && (
              <Field label="Next task after one is done">
                <NumUnit
                  n={d.againN}
                  u={d.againUnit}
                  onN={(v) => set({ againN: v })}
                  onU={(v) => set({ againUnit: v })}
                />
              </Field>
            )}
          </div>
          <Field label="Closes when" hint="Mark done always closes it.">
            <Select
              className="w-full max-w-md"
              value={d.closeMode}
              onChange={(v) => set({ closeMode: v })}
              options={[
                {
                  value: 'STAGE',
                  label: 'Marked done, or the opportunity leaves the stage',
                },
                {
                  value: 'DONE',
                  label:
                    'Only when marked done - even if the opportunity moves on',
                },
              ]}
            />
          </Field>
        </>
      )}
      {!isTodo && (
        <>
          <div className="grid gap-x-4 md:grid-cols-3">
            <Field
              label="Due in"
              hint="From when the opportunity reaches the stage."
            >
              <NumUnit
                n={d.dueN}
                u={d.dueUnit}
                onN={(v) => set({ dueN: v })}
                onU={(v) => set({ dueUnit: v })}
              />
            </Field>
            <Field
              label="Call again in"
              hint="After a call that does not connect."
            >
              <NumUnit
                n={d.againN}
                u={d.againUnit}
                onN={(v) => set({ againN: v })}
                onU={(v) => set({ againUnit: v })}
              />
            </Field>
            <Field label="Max calls a day" hint="0 = no daily limit.">
              <InputNumber
                min={0}
                value={d.maxPerDay}
                onChange={(v) => set({ maxPerDay: Number(v) || 0 })}
              />
            </Field>
          </div>
          {d.kind !== 'WEB' && (
            <div className="grid gap-x-4 md:grid-cols-2">
              <Field
                label="Stops"
                hint="It always stops when the opportunity leaves the stage or its status changes."
              >
                <Select
                  className="w-full"
                  value={d.stopMode}
                  onChange={(v: StopMode) => set({ stopMode: v })}
                  options={[
                    {
                      value: 'LEAVE',
                      label: 'When the opportunity leaves the stage',
                    },
                    { value: 'AFTER_N', label: '…or after N missed calls' },
                    {
                      value: 'AFTER_PERIOD',
                      label: '…or a period after the first task',
                    },
                    {
                      value: 'WHEN_TASK',
                      label: '…or when another task is done',
                    },
                  ]}
                />
              </Field>
              {d.stopMode === 'AFTER_N' && (
                <Field
                  label="Missed calls"
                  hint="Counted since the last connected call."
                >
                  <InputNumber
                    min={1}
                    value={d.stopN ?? 10}
                    onChange={(v) => set({ stopN: Number(v) || 1 })}
                  />
                </Field>
              )}
              {d.stopMode === 'AFTER_PERIOD' && (
                <Field label="Period">
                  <NumUnit
                    n={d.stopPeriodN}
                    u={d.stopPeriodUnit}
                    onN={(v) => set({ stopPeriodN: v })}
                    onU={(v) => set({ stopPeriodUnit: v })}
                  />
                </Field>
              )}
              {d.stopMode === 'WHEN_TASK' && (
                <Field label="Task">
                  <Select
                    className="w-full"
                    placeholder="Choose a task"
                    value={d.stopTaskId ?? undefined}
                    onChange={(v) => set({ stopTaskId: v })}
                    options={others.map((o) => ({
                      value: o.id,
                      label: `${o.code} · ${o.name}`,
                    }))}
                  />
                </Field>
              )}
            </div>
          )}
        </>
      )}
      <div className="grid gap-x-4 md:grid-cols-2">
        <Field
          label="Escalate after"
          hint="To the owner’s manager if it is not done after it is due. 0 = never."
        >
          <NumUnit
            n={d.escN}
            u={d.escUnit}
            onN={(v) => set({ escN: v })}
            onU={(v) => set({ escUnit: v })}
          />
        </Field>
        <Field label="Status">
          <Radio.Group
            optionType="button"
            value={d.active ? 'on' : 'off'}
            onChange={(e) => set({ active: e.target.value === 'on' })}
            options={[
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
          />
        </Field>
      </div>
      <div className="rounded-lg border border-primary-100 bg-primary-25 p-3 text-sm text-neutral-800">
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary-600">
          What this task will do
        </div>
        {explain}
      </div>
    </Modal>
  );
}
