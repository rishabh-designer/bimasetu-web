import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Skeleton,
  Switch,
  Table,
} from 'antd';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { useMasters } from '../../../context/AuthContext';
import leadService from '../../../services/leadMasters';
import {
  AssignResult,
  LeadOutcome,
  LeadTeam,
  LeadValueGroup,
} from '../../../services/types';
import { errorMessage } from '../../../utils/format';
import { CR, crore, useLeadMasters } from '../leadOperations';

const COMBO_LABEL = (c: string) =>
  c
    .split('|')
    .map((x) => {
      const [k, v] = x.split(':');
      return `${k === 'si' ? 'Sum insured' : 'Turnover'} ${v === 'H' ? 'High' : 'Low'}`;
    })
    .join(' · ');

/**
 * Lead assignment (v75) — inbound website leads only, never manual opportunities.
 * Logic 1: the product's assignment group, round robin across its sales users.
 * Logic 2: when sum insured and turnover are both given and the product's value group has both
 * cut-offs, the Low/High combination decides: round robin, Sales Manager, or Sales Manager + notify.
 */
export default function LeadAssignmentTab() {
  const op = useLeadMasters();
  const masters = useMasters();
  const [editing, setEditing] = useState<LeadTeam | 'new' | null>(null);
  const c = op.data;
  if (!c) return <Skeleton active />;
  const productName = (id: number) =>
    masters.products.find((p) => p.id === id)?.name || `#${id}`;
  const unassigned = masters.products.filter(
    (p) => !c.teams.some((t) => t.productIds.includes(p.id)),
  );

  return (
    <>
      <div className="mb-4 text-sm text-neutral-600">
        Applies to inbound website leads only - a manually created opportunity
        stays with its creator. Every change is audited and applies to the next
        lead.
      </div>

      <div className="mb-2 flex items-center justify-between">
        <div className="text-md-sb text-neutral-900">
          Logic 1 · Assignment groups
        </div>
        {op.canEdit && (
          <Button size="sm" onClick={() => setEditing('new')}>
            New group
          </Button>
        )}
      </div>
      {unassigned.length > 0 && (
        <Alert
          className="mb-3"
          type="warning"
          showIcon
          message={`Not in any group: ${unassigned.map((p) => p.name).join(', ')}. A website lead for these stays with whoever enters it.`}
        />
      )}
      <Table<LeadTeam>
        className="line-table-wrap"
        rowKey="id"
        size="middle"
        pagination={false}
        dataSource={c.teams}
        onRow={(r) =>
          op.canEdit
            ? { onClick: () => setEditing(r), className: 'cursor-pointer' }
            : {}
        }
        columns={[
          {
            title: 'Group',
            render: (_, t) => <span className="font-medium">{t.name}</span>,
          },
          {
            title: 'Products',
            render: (_, t) => (
              <span className="text-sm">
                {t.productIds.map(productName).join(', ') || '-'}
              </span>
            ),
          },
          {
            title: 'Sales users, in turn',
            render: (_, t) => (
              <span className="text-sm">
                {t.members.map((m, i) => (
                  <span
                    key={m.userId}
                    className={
                      m.active
                        ? ''
                        : m.invited
                          ? 'text-neutral-400'
                          : 'text-neutral-400 line-through'
                    }
                    title={
                      m.invited
                        ? 'Gets leads once they accept the invite'
                        : undefined
                    }
                  >
                    {i ? ' → ' : ''}
                    {m.name}
                    {m.invited && ' (invite sent)'}
                  </span>
                ))}
                {!t.members.length && '-'}
              </span>
            ),
          },
          { title: 'Sales Manager', render: (_, t) => t.managerName || '-' },
          { title: 'Next lead to', render: (_, t) => t.nextUser || '-' },
          {
            title: '',
            render: (_, t) =>
              t.status === 'ACTIVE' ? (
                <Chip tone="green">Active</Chip>
              ) : t.status === 'PAUSED' ? (
                <Chip>Paused</Chip>
              ) : (
                <Chip tone="amber">Incomplete</Chip>
              ),
          },
        ]}
      />

      <ValueRules
        key={JSON.stringify(c.groups) + JSON.stringify(c.rules)}
        op={op}
      />
      <TestLead />

      {editing && (
        <TeamEditor
          team={editing === 'new' ? null : editing}
          busy={op.busy}
          onClose={() => setEditing(null)}
          onSave={async (id, body) =>
            (await op.save(
              () => leadService.saveTeam(id, body),
              'Group saved - the next lead uses it',
            )) && setEditing(null)
          }
          onDelete={async (id) =>
            (await op.save(
              () => leadService.deleteTeam(id),
              'Group deleted',
            )) && setEditing(null)
          }
          onReset={async (id) =>
            op.save(
              () => leadService.resetRotation(id),
              'Rotation restarts at the first sales user',
            )
          }
          teams={c.teams}
          salesTeam={c.salesTeam}
        />
      )}
    </>
  );
}

/** Logic 2: value groups (products + cut-offs) and the outcome for each Low/High combination. */
function ValueRules({ op }: { op: ReturnType<typeof useLeadMasters> }) {
  const masters = useMasters();
  const c = op.data;
  const productName = (id: number) =>
    masters.products.find((p) => p.id === id)?.name || `#${id}`;
  const [groups, setGroups] = useState<LeadValueGroup[]>(c!.groups);
  const [rules, setRules] = useState<Record<string, LeadOutcome>>(c!.rules);
  const dirty =
    JSON.stringify(groups) !== JSON.stringify(c!.groups) ||
    JSON.stringify(rules) !== JSON.stringify(c!.rules);
  const set = (i: number, patch: Partial<LeadValueGroup>) =>
    setGroups(groups.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const taken = (i: number) =>
    new Set(groups.flatMap((g, j) => (j === i ? [] : g.productIds)));
  return (
    <>
      <div className="mb-2 mt-8 flex items-center justify-between">
        <div>
          <div className="text-md-sb text-neutral-900">
            Logic 2 · Value groups and outcomes
          </div>
          <div className="text-xs text-neutral-500">
            Each value is Low (below the cut-off) or High (at or above). Missing
            a value or a cut-off → Logic 1.
          </div>
        </div>
        {op.canEdit && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary-neutral"
              onClick={() =>
                setGroups([
                  ...groups,
                  {
                    code: `grp${groups.length + 1}`,
                    name: 'New value group',
                    siCutoff: null,
                    revCutoff: null,
                    productIds: [],
                  },
                ])
              }
            >
              Add value group
            </Button>
            <Button
              size="sm"
              disabled={!dirty}
              loading={op.busy}
              onClick={() =>
                op.save(
                  () => leadService.saveValueRules({ groups, rules }),
                  'Value rules saved',
                )
              }
            >
              Save Logic 2
            </Button>
          </div>
        )}
      </div>
      <Table<LeadValueGroup>
        className="line-table-wrap"
        rowKey={(g) => g.id || g.code}
        size="middle"
        pagination={false}
        dataSource={groups}
        columns={[
          {
            title: 'Value group',
            width: 200,
            render: (_, g, i) =>
              op.canEdit ? (
                <div className="flex flex-col gap-1">
                  <Input
                    size="small"
                    value={g.name}
                    onChange={(e) => set(i, { name: e.target.value })}
                  />
                  <Input
                    size="small"
                    prefix={
                      <span className="text-xs text-neutral-400">code</span>
                    }
                    value={g.code}
                    onChange={(e) => set(i, { code: e.target.value })}
                  />
                </div>
              ) : (
                g.name
              ),
          },
          {
            title: 'Products',
            render: (_, g, i) =>
              op.canEdit ? (
                <Select
                  mode="multiple"
                  size="small"
                  className="w-full"
                  value={g.productIds}
                  onChange={(v) => set(i, { productIds: v })}
                  options={masters.products.map((p) => ({
                    value: p.id,
                    label: p.name,
                    disabled: taken(i).has(p.id),
                  }))}
                  optionFilterProp="label"
                />
              ) : (
                g.productIds.map(productName).join(', ')
              ),
          },
          ...(['siCutoff', 'revCutoff'] as const).map((k) => ({
            title:
              k === 'siCutoff'
                ? 'Sum insured / LOI cut-off'
                : 'Annual turnover cut-off',
            width: 180,
            render: (_: unknown, g: LeadValueGroup, i: number) =>
              op.canEdit ? (
                <InputNumber
                  size="small"
                  min={0}
                  className="w-full"
                  prefix="₹"
                  value={g[k] === null ? null : g[k]! / CR}
                  onChange={(v) =>
                    set(i, {
                      [k]: v === null ? null : Number(v) * CR,
                    } as Partial<LeadValueGroup>)
                  }
                />
              ) : (
                crore(g[k])
              ),
          })),
          ...(op.canEdit
            ? [
                {
                  title: '',
                  width: 40,
                  render: (_: unknown, __: LeadValueGroup, i: number) => (
                    <button
                      type="button"
                      className="border-none bg-transparent text-neutral-500"
                      onClick={() =>
                        setGroups(groups.filter((_, j) => j !== i))
                      }
                    >
                      <DeleteOutlined />
                    </button>
                  ),
                },
              ]
            : []),
        ]}
      />
      <div className="mt-4 grid gap-3 md:grid-cols-4">
        {c!.combos.map((k) => (
          <div key={k} className="rounded-lg border border-neutral-200 p-3">
            <div className="mb-2 text-xs font-semibold text-neutral-600">
              {COMBO_LABEL(k)}
            </div>
            <Select
              size="small"
              className="w-full"
              disabled={!op.canEdit}
              value={rules[k]}
              onChange={(v) => setRules({ ...rules, [k]: v })}
              options={(Object.keys(c!.outcomes) as LeadOutcome[]).map((o) => ({
                value: o,
                label: c!.outcomes[o],
              }))}
            />
          </div>
        ))}
      </div>
    </>
  );
}

function TestLead() {
  const masters = useMasters();
  const [form] = Form.useForm();
  const [res, setRes] = useState<AssignResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    const v = await form.validateFields();
    setErr(null);
    try {
      setRes(await leadService.testAssign(v));
    } catch (e) {
      setRes(null);
      setErr(errorMessage(e));
    }
  };
  return (
    <div className="mt-8 rounded-lg border border-dashed border-neutral-300 p-4">
      <div className="text-md-sb text-neutral-900">Test a lead</div>
      <div className="mb-3 text-xs text-neutral-500">
        Who would get it, and why. The rotation does not move.
      </div>
      <Form
        form={form}
        layout="inline"
        className="gap-y-2"
        onValuesChange={() => setRes(null)}
      >
        <Form.Item
          name="productId"
          rules={[{ required: true, message: 'Pick a product' }]}
        >
          <Select
            placeholder="Product"
            className="min-w-[220px]"
            showSearch
            optionFilterProp="label"
            options={masters.products.map((p) => ({
              value: p.id,
              label: p.name,
            }))}
          />
        </Form.Item>
        <Form.Item name="si">
          <Input placeholder="Sum insured, e.g. 30 Cr" />
        </Form.Item>
        <Form.Item name="rev">
          <Input placeholder="Turnover, e.g. 50 lakh" />
        </Form.Item>
        <Button size="sm" variant="secondary" onClick={run}>
          Test
        </Button>
      </Form>
      {err && <Alert className="mt-3" type="error" message={err} />}
      {res && (
        <Alert
          className="mt-3"
          type={res.userId ? 'success' : 'warning'}
          message={
            res.userId
              ? `${res.who} · ${res.sub}${res.notify ? ' · manager notified' : ''}`
              : res.note
          }
          description={
            (res.logic === 2
              ? `Logic 2 · ${res.group}: ${res.classes!.map(([k, v]) => `${k === 'si' ? 'sum insured' : 'turnover'} ${v === 'H' ? 'High' : 'Low'}`).join(', ')} → ${res.outcomeLabel}`
              : `Logic 1 · ${res.reason} → round robin in ${res.team || 'no group'}`) +
            (res.websiteNote ? ` · ${res.websiteNote}` : '')
          }
        />
      )}
    </div>
  );
}

function TeamEditor({
  team,
  teams,
  salesTeam,
  busy,
  onClose,
  onSave,
  onDelete,
  onReset,
}: {
  team: LeadTeam | null;
  teams: LeadTeam[];
  salesTeam: {
    id: number;
    name: string;
    role: string;
    active: boolean;
    invited?: boolean;
  }[];
  busy: boolean;
  onClose: () => void;
  onSave: (
    id: number | null,
    body: {
      name: string;
      active: boolean;
      managerId: number | null;
      productIds: number[];
      memberIds: number[];
    },
  ) => void;
  onDelete: (id: number) => void;
  onReset: (id: number) => void;
}) {
  const masters = useMasters();
  const [form] = Form.useForm();
  const [members, setMembers] = useState<number[]>(
    team ? team.members.map((m) => m.userId) : [],
  );
  useEffect(() => {
    form.setFieldsValue({
      name: team?.name,
      active: team ? team.active : true,
      managerId: team?.managerId,
      productIds: team?.productIds || [],
    });
  }, [team, form]);
  const elsewhere = new Map(
    teams
      .filter((t) => t.id !== team?.id)
      .flatMap((t) => t.productIds.map((p) => [p, t.name] as [number, string])),
  );
  const userName = (id: number) =>
    salesTeam.find((u) => u.id === id)?.name || `#${id}`;
  const move = (i: number, d: number) => {
    const next = [...members];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setMembers(next);
  };
  const submit = async () => {
    const v = await form.validateFields();
    onSave(team ? team.id : null, {
      ...v,
      managerId: v.managerId || null,
      memberIds: members,
    });
  };
  return (
    <Modal
      open
      width={640}
      maskClosable={false}
      onCancel={onClose}
      title={team ? `Edit ${team.name}` : 'New assignment group'}
      footer={
        <div className="flex justify-between">
          <div className="flex gap-2">
            {team && (
              <Popconfirm
                title="Delete this group? Its products fall back to whoever enters the lead."
                onConfirm={() => onDelete(team.id)}
              >
                <Button size="sm" variant="secondary-neutral">
                  Delete
                </Button>
              </Popconfirm>
            )}
            {team && (
              <Button
                size="sm"
                variant="link-neutral"
                onClick={() => onReset(team.id)}
              >
                Restart rotation
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary-neutral" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={busy} onClick={submit}>
              Save group
            </Button>
          </div>
        </div>
      }
    >
      <Form form={form} layout="vertical">
        <div className="grid grid-cols-3 gap-x-3">
          <Form.Item
            name="name"
            label="Group name"
            className="col-span-2"
            rules={[
              { required: true, whitespace: true, message: 'Name the group' },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="active" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </div>
        <Form.Item
          name="productIds"
          label="Products"
          extra="A product belongs to one group."
        >
          <Select
            mode="multiple"
            optionFilterProp="label"
            options={masters.products.map((p) => ({
              value: p.id,
              label: elsewhere.has(p.id)
                ? `${p.name} (in ${elsewhere.get(p.id)})`
                : p.name,
              disabled: elsewhere.has(p.id),
            }))}
          />
        </Form.Item>
        <Form.Item
          name="managerId"
          label="Sales Manager"
          extra="Gets the lead when Logic 2 says Sales Manager."
        >
          <Select
            allowClear
            options={salesTeam
              .filter((u) => u.role === 'MGR' && u.active)
              .map((u) => ({ value: u.id, label: u.name }))}
          />
        </Form.Item>
        <Form.Item label="Sales users and managers, in round-robin order">
          <Select
            mode="multiple"
            value={members}
            onChange={setMembers}
            optionFilterProp="label"
            options={salesTeam
              // only people who can take leads; anyone already in the list stays visible to be removed
              .filter(
                (u) =>
                  (u.role === 'EXEC' || u.role === 'MGR') &&
                  (u.active || members.includes(u.id)),
              )
              .map((u) => ({
                value: u.id,
                label: `${u.name}${u.role === 'MGR' ? ' (manager)' : ''}${u.active ? '' : u.invited ? ' (invite sent)' : ' (inactive)'}`,
              }))}
          />
          <ol className="m-0 mt-2 list-none p-0">
            {members.map((id, i) => (
              <li
                key={id}
                className="flex items-center justify-between border-b border-neutral-100 py-1 text-sm last:border-none"
              >
                <span>
                  {i + 1}. {userName(id)}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    disabled={!i}
                    className="border-none bg-transparent text-neutral-500"
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUpOutlined />
                  </button>
                  <button
                    type="button"
                    disabled={i === members.length - 1}
                    className="border-none bg-transparent text-neutral-500"
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDownOutlined />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </Form.Item>
      </Form>
    </Modal>
  );
}
