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
  Radio,
  Select,
  Skeleton,
  Switch,
  Table,
} from 'antd';
import { useState } from 'react';
import Button from '../../../components/Button';
import { Chip, PriorityBadge } from '../../../components/Chips';
import { useMasters } from '../../../context/AuthContext';
import leadService, {
  PriorityRulePayload,
} from '../../../services/leadMasters';
import {
  LeadMastersConfig,
  LeadPriorityRule,
  OPENS_AT_LABEL,
  OpensAt,
  PriorityResult,
} from '../../../services/types';
import { errorMessage } from '../../../utils/format';
import { CR, crore, PRIO, useLeadMasters } from '../leadOperations';

const FIELD = {
  si: 'Sum insured / LOI',
  rev: 'Annual turnover',
  product: 'Product',
  pgroup: 'Product group',
} as const;

/** "If annual turnover is at least ₹30 Cr, make it at least P1." */
function sentence(
  r: LeadPriorityRule,
  c: LeadMastersConfig,
  productName: (id: number) => string,
) {
  const number = r.field === 'si' || r.field === 'rev';
  const what = number
    ? `${r.op === 'gte' ? 'is at least' : 'is below'} ${crore(r.value)}`
    : `${r.op === 'in' ? 'is' : 'is not'} ${r.values
        .map((v) =>
          r.field === 'product'
            ? productName(Number(v))
            : c.groups.find((g) => g.code === v)?.name || v,
        )
        .join(' or ')}`;
  return `If ${FIELD[r.field].toLowerCase()} ${what}, ${r.effect === 'raise' ? 'raise it by one level' : `make it at least ${PRIO[r.target ?? 0]}`}.`;
}

/**
 * Lead prioritisation (v75): a website lead's priority is its drop-off stage's priority
 * (P0 highest … P3), then every active raise rule that matches. A rule never lowers it.
 */
export default function LeadPriorityTab() {
  const op = useLeadMasters();
  const masters = useMasters();
  const [editing, setEditing] = useState<LeadPriorityRule | 'new' | null>(null);
  const c = op.data;
  if (!c) return <Skeleton active />;
  const productName = (id: number) =>
    masters.products.find((p) => p.id === id)?.name || `#${id}`;

  return (
    <>
      <div className="mb-4 text-sm text-neutral-600">
        Website leads only. The drop-off stage sets the priority; raise rules
        can only lift it. Priorities show on every list and order the work.
      </div>
      <Stages key={JSON.stringify(c.stages)} op={op} />

      <div className="mb-2 mt-8 flex items-center justify-between">
        <div className="text-md-sb text-neutral-900">Raise rules</div>
        {op.canEdit && (
          <Button size="sm" onClick={() => setEditing('new')}>
            New rule
          </Button>
        )}
      </div>
      <Table<LeadPriorityRule>
        className="line-table-wrap"
        rowKey="id"
        size="middle"
        pagination={false}
        dataSource={c.priorityRules}
        locale={{
          emptyText:
            'No raise rules - the drop-off stage alone sets the priority.',
        }}
        onRow={(r) =>
          op.canEdit
            ? { onClick: () => setEditing(r), className: 'cursor-pointer' }
            : {}
        }
        columns={[
          {
            title: 'Reads as',
            render: (_, r) => (
              <span className="text-sm">{sentence(r, c, productName)}</span>
            ),
          },
          {
            title: '',
            width: 100,
            render: (_, r) =>
              r.active ? <Chip tone="green">Active</Chip> : <Chip>Off</Chip>,
          },
        ]}
      />

      <TestPriority c={c} />

      {editing && (
        <RuleEditor
          rule={editing === 'new' ? null : editing}
          c={c}
          busy={op.busy}
          onClose={() => setEditing(null)}
          onSave={async (id, body) =>
            (await op.save(
              () => leadService.savePriorityRule(id, body),
              'Rule saved',
            )) && setEditing(null)
          }
          onDelete={async (id) =>
            (await op.save(
              () => leadService.deletePriorityRule(id),
              'Rule deleted',
            )) && setEditing(null)
          }
        />
      )}
    </>
  );
}

/** The website's drop-off stages, in journey order, each with its priority. */
function Stages({ op }: { op: ReturnType<typeof useLeadMasters> }) {
  const c = op.data!;
  type Row = { key: number; step: string; priority: string; opensAt: string };
  const [rows, setRows] = useState<Row[]>(
    c.stages.map((s) => ({
      key: s.id,
      step: s.step,
      priority: PRIO[s.priority] || 'P3',
      opensAt: s.opensAt || 'NEW_LEAD',
    })),
  );
  const plain = (list: Omit<Row, 'key'>[]) =>
    list.map(({ step, priority, opensAt }) => ({ step, priority, opensAt }));
  const dirty =
    JSON.stringify(plain(rows)) !==
    JSON.stringify(
      c.stages.map((s) => ({
        step: s.step,
        priority: PRIO[s.priority] || 'P3',
        opensAt: s.opensAt || 'NEW_LEAD',
      })),
    );
  const set = (i: number, patch: Partial<Row>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => {
    const next = [...rows];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setRows(next);
  };
  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="text-md-sb text-neutral-900">Drop-off stages</div>
          <div className="text-xs text-neutral-500">
            Where on the website the visitor stopped, in journey order, and the
            stage the opportunity opens at. From L1 completed the capture form
            is pre-filled from the L1 answers.
          </div>
        </div>
        {op.canEdit && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary-neutral"
              onClick={() =>
                setRows([
                  ...rows,
                  {
                    key: Date.now(),
                    step: '',
                    priority: 'P3',
                    opensAt: 'NEW_LEAD',
                  },
                ])
              }
            >
              Add stage
            </Button>
            <Button
              size="sm"
              disabled={!dirty}
              loading={op.busy}
              onClick={() =>
                op.save(
                  () => leadService.saveStages(plain(rows)),
                  'Drop-off stages saved',
                )
              }
            >
              Save stages
            </Button>
          </div>
        )}
      </div>
      <Table
        className="line-table-wrap"
        rowKey="key"
        size="small"
        pagination={false}
        dataSource={rows}
        columns={[
          { title: '#', width: 48, render: (_, __, i) => i + 1 },
          {
            title: 'Stage',
            render: (_, r, i) =>
              op.canEdit ? (
                <Input
                  size="small"
                  value={r.step}
                  onChange={(e) => set(i, { step: e.target.value })}
                />
              ) : (
                r.step
              ),
          },
          {
            title: 'Priority',
            width: 140,
            render: (_, r, i) =>
              op.canEdit ? (
                <Select
                  size="small"
                  className="w-full"
                  value={r.priority}
                  onChange={(v) => set(i, { priority: v })}
                  options={PRIO.map((p) => ({ value: p, label: p }))}
                />
              ) : (
                <PriorityBadge priority={r.priority} />
              ),
          },
          {
            title: 'Opens at',
            width: 280,
            render: (_, r, i) =>
              op.canEdit ? (
                <Select
                  size="small"
                  className="w-full"
                  value={r.opensAt}
                  onChange={(v) => set(i, { opensAt: v })}
                  options={Object.entries(OPENS_AT_LABEL).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
              ) : (
                OPENS_AT_LABEL[r.opensAt as OpensAt]
              ),
          },
          ...(op.canEdit
            ? [
                {
                  title: '',
                  width: 100,
                  render: (_: unknown, __: unknown, i: number) => (
                    <span className="flex gap-2 text-neutral-500">
                      <button
                        type="button"
                        disabled={!i}
                        className="border-none bg-transparent"
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUpOutlined />
                      </button>
                      <button
                        type="button"
                        disabled={i === rows.length - 1}
                        className="border-none bg-transparent"
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDownOutlined />
                      </button>
                      <button
                        type="button"
                        className="border-none bg-transparent"
                        onClick={() => setRows(rows.filter((_, j) => j !== i))}
                      >
                        <DeleteOutlined />
                      </button>
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
    </>
  );
}

function RuleEditor({
  rule,
  c,
  busy,
  onClose,
  onSave,
  onDelete,
}: {
  rule: LeadPriorityRule | null;
  c: LeadMastersConfig;
  busy: boolean;
  onClose: () => void;
  onSave: (id: number | null, body: PriorityRulePayload) => void;
  onDelete: (id: number) => void;
}) {
  const masters = useMasters();
  const [form] = Form.useForm();
  const field = Form.useWatch('field', form);
  const effect = Form.useWatch('effect', form);
  const number = field === 'si' || field === 'rev';
  const submit = async () => {
    const v = await form.validateFields();
    onSave(rule ? rule.id : null, {
      active: v.active,
      field: v.field,
      op: v.op,
      value: number ? Number(v.valueCr) * CR : null,
      values: number ? [] : v.values,
      effect: v.effect,
      target: v.effect === 'atleast' ? v.target : null,
    });
  };
  return (
    <Modal
      open
      maskClosable={false}
      onCancel={onClose}
      title={rule ? 'Edit raise rule' : 'New raise rule'}
      footer={
        <div className="flex justify-between">
          <div>
            {rule && (
              <Popconfirm
                title="Delete this rule?"
                onConfirm={() => onDelete(rule.id)}
              >
                <Button size="sm" variant="secondary-neutral">
                  Delete
                </Button>
              </Popconfirm>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary-neutral" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={busy} onClick={submit}>
              Save rule
            </Button>
          </div>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={
          rule
            ? { ...rule, valueCr: rule.value ? rule.value / CR : undefined }
            : {
                active: true,
                field: 'rev',
                op: 'gte',
                effect: 'atleast',
                target: 1,
                values: [],
              }
        }
        onValuesChange={(ch) => {
          if (ch.field)
            form.setFieldsValue({
              op: ch.field === 'si' || ch.field === 'rev' ? 'gte' : 'in',
              values: [],
            });
        }}
      >
        <Form.Item name="field" label="If">
          <Select
            options={(Object.keys(FIELD) as (keyof typeof FIELD)[]).map(
              (k) => ({ value: k, label: FIELD[k] }),
            )}
          />
        </Form.Item>
        <Form.Item name="op">
          <Radio.Group
            options={
              number
                ? [
                    { value: 'gte', label: 'is at least' },
                    { value: 'lt', label: 'is below' },
                  ]
                : [
                    { value: 'in', label: 'is one of' },
                    { value: 'notin', label: 'is not one of' },
                  ]
            }
          />
        </Form.Item>
        {number ? (
          <Form.Item
            name="valueCr"
            rules={[{ required: true, message: 'Give an amount' }]}
          >
            <InputNumber min={0} prefix="₹" suffix="Cr" className="w-full" />
          </Form.Item>
        ) : (
          <Form.Item
            name="values"
            rules={[{ required: true, message: 'Pick at least one' }]}
          >
            <Select
              mode="multiple"
              optionFilterProp="label"
              options={
                field === 'product'
                  ? masters.products.map(
                      (p): { value: string | number; label: string } => ({
                        value: p.id,
                        label: p.name,
                      }),
                    )
                  : c.groups.map(
                      (g): { value: string | number; label: string } => ({
                        value: g.code,
                        label: g.name,
                      }),
                    )
              }
            />
          </Form.Item>
        )}
        <Form.Item name="effect" label="Then">
          <Radio.Group
            options={[
              { value: 'atleast', label: 'Make it at least' },
              { value: 'raise', label: 'Raise by one level' },
            ]}
          />
        </Form.Item>
        {effect === 'atleast' && (
          <Form.Item name="target">
            <Select options={PRIO.map((p, i) => ({ value: i, label: p }))} />
          </Form.Item>
        )}
        <Form.Item name="active" label="Active" valuePropName="checked">
          <Switch />
        </Form.Item>
        <div className="text-xs text-neutral-500">
          A rule never lowers a priority. Product groups are the Logic 2 value
          groups.
        </div>
      </Form>
    </Modal>
  );
}

function TestPriority({ c }: { c: LeadMastersConfig }) {
  const masters = useMasters();
  const [form] = Form.useForm();
  const [res, setRes] = useState<PriorityResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    const v = await form.validateFields();
    setErr(null);
    try {
      setRes(await leadService.testPriority(v));
    } catch (e) {
      setRes(null);
      setErr(errorMessage(e));
    }
  };
  return (
    <div className="mt-8 rounded-lg border border-dashed border-neutral-300 p-4">
      <div className="text-md-sb text-neutral-900">Test a priority</div>
      <div className="mb-3 text-xs text-neutral-500">
        Where the visitor dropped off, and what they told us.
      </div>
      <Form
        form={form}
        layout="inline"
        className="gap-y-2"
        onValuesChange={() => setRes(null)}
      >
        <Form.Item
          name="stageId"
          rules={[{ required: true, message: 'Pick a stage' }]}
        >
          <Select
            placeholder="Drop-off stage"
            className="min-w-[260px]"
            options={c.stages.map((s) => ({ value: s.id, label: s.step }))}
          />
        </Form.Item>
        <Form.Item name="productId">
          <Select
            allowClear
            placeholder="Product"
            className="min-w-[200px]"
            showSearch
            optionFilterProp="label"
            options={masters.products.map((p) => ({
              value: p.id,
              label: p.name,
            }))}
          />
        </Form.Item>
        <Form.Item name="si">
          <Input placeholder="Sum insured" />
        </Form.Item>
        <Form.Item name="rev">
          <Input placeholder="Turnover" />
        </Form.Item>
        <Button size="sm" variant="secondary" onClick={run}>
          Test
        </Button>
      </Form>
      {err && <Alert className="mt-3" type="error" message={err} />}
      {res && (
        <Alert
          className="mt-3"
          type="info"
          message={
            <span>
              Priority <PriorityBadge priority={res.priority} />{' '}
              {res.stage ? `· ${res.stage} sets ${res.base}` : ''}
            </span>
          }
          description={
            res.steps.length
              ? res.steps
                  .map(
                    (s) =>
                      `${sentence(
                        c.priorityRules.find((r) => r.id === s.ruleId)!,
                        c,
                        (id) =>
                          masters.products.find((p) => p.id === id)?.name || '',
                      )} ${s.before} → ${s.after}`,
                  )
                  .join(' ')
              : 'No raise rule matched.'
          }
        />
      )}
    </div>
  );
}
