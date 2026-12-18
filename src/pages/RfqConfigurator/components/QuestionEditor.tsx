import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import { Checkbox, Input, Select, Switch } from 'antd';
import { useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import {
  AnswerType,
  ColumnType,
  ConfigOverview,
  PrefillRule,
  QuestionDraft,
  TextFormat,
} from '../../../services/rfq';
import { CHOICE_TYPES, PARENT_TYPES } from '../../../utils/rfqForm';
import { FieldTextarea } from '../../../components/FieldInput';

const FORMATS: { value: TextFormat; label: string }[] = [
  { value: '', label: 'None' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'pan', label: 'PAN' },
  { value: 'gst', label: 'GST' },
  { value: 'email', label: 'Email' },
];
const PREFILL: { value: PrefillRule; label: string }[] = [
  { value: 'once', label: 'Ask once – always prefilled' },
  { value: 'shared', label: 'Prefill if answered for another product' },
  { value: 'fresh', label: 'Fresh for each product' },
];
const COLTYPES: { value: ColumnType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency' },
  { value: 'year', label: 'Year' },
  { value: 'date', label: 'Date' },
];
const NEW_GROUP = '__new__';

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`grid gap-1 ${full ? 'md:col-span-2' : ''}`}>
      <span className="text-sm font-semibold text-neutral-700">{label}</span>
      {children}
    </label>
  );
}

function Box({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2 rounded-lg border border-solid border-neutral-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="m-0 text-sm font-semibold text-neutral-900">{title}</h4>
        {right}
      </div>
      {children}
    </div>
  );
}

/** Question editor: every field in the PRD's table, move up / down, retire / restore, and the save's reach. */
export default function QuestionEditor({
  data,
  mode,
  initial,
  busy,
  onSave,
  onCancel,
  onMove,
  onSetStatus,
}: {
  data: ConfigOverview;
  mode: 'new' | 'edit';
  initial: QuestionDraft;
  busy: boolean;
  onSave: (d: QuestionDraft) => void;
  onCancel: () => void;
  onMove: (d: QuestionDraft, dir: -1 | 1) => void;
  onSetStatus: (d: QuestionDraft, retire: boolean) => void;
}) {
  const [d, setD] = useState<QuestionDraft>(initial);
  const [newGroup, setNewGroup] = useState(false);
  // retired forms aren't offered, but a question keeps its ticks on them (RFQs made from them still render)
  const activeIds = new Set(
    data.products.filter((p) => p.status === 'ACTIVE').map((p) => p.id),
  );
  const keepRetired = (ids: number[]) =>
    d.products
      .filter((id) => !activeIds.has(id))
      .concat(ids)
      .sort((a, b) => a - b);
  const set = (patch: Partial<QuestionDraft>) =>
    setD((x) => ({ ...x, ...patch }));

  const parents = data.questions.filter(
    (q) =>
      q.questionId !== d.questionId &&
      q.status === 'ACTIVE' &&
      PARENT_TYPES.includes(q.answerType),
  );
  const parentId = d.showWhen?.parents?.[0];
  const parent = data.questions.find((q) => q.questionId === parentId);
  const parentValues = parent
    ? parent.answerType === 'yesno'
      ? ['Yes', 'No']
      : [...(parent.answerType === 'checks' ? ['any'] : []), ...parent.options]
    : [];
  const names = d.products
    .map((id) => data.products.find((p) => p.id === id)?.shortName)
    .filter(Boolean) as string[];
  const isChoice = CHOICE_TYPES.includes(d.answerType);

  const setType = (t: AnswerType) =>
    set({
      answerType: t,
      format: t === 'text' ? d.format : '',
      tableColumns:
        t === 'table' && !d.tableColumns.length
          ? [{ name: 'Column 1', type: 'text' }]
          : d.tableColumns,
    });

  const setParent = (id: string | undefined) => {
    if (!id) {
      const always = d.showWhen?.always_for || [];
      set({
        showWhen: always.length
          ? { parents: [], equals: 'any', always_for: always }
          : null,
      });
      return;
    }
    const p = data.questions.find((q) => q.questionId === id)!;
    set({
      showWhen: {
        parents: [id],
        equals:
          p.answerType === 'checks'
            ? 'any'
            : p.answerType === 'yesno'
              ? 'Yes'
              : p.options[0] || '',
        always_for: d.showWhen?.always_for || [],
      },
    });
  };

  const opts = d.options;
  const moveOpt = (i: number, j: number) => {
    if (j < 0 || j >= opts.length) return;
    const next = [...opts];
    [next[i], next[j]] = [next[j], next[i]];
    set({ options: next });
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="link-neutral" size="sm" onClick={onCancel}>
          ← All questions
        </Button>
        <div className="flex flex-wrap gap-1.5">
          <Chip tone="violet">{d.questionId || data.nextQuestionId}</Chip>
          {mode === 'new' ? (
            <Chip tone="amber">New question</Chip>
          ) : (
            <Chip>Version {d.version}</Chip>
          )}
          {d.status === 'RETIRED' && <Chip tone="red">Retired</Chip>}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Question text" full>
          <Input
            value={d.label}
            placeholder="What the customer sees"
            onChange={(e) => set({ label: e.target.value })}
            autoFocus={mode === 'new'}
          />
        </Field>
        <Field label="Section">
          <Select
            value={d.section}
            onChange={(v) => set({ section: v })}
            options={[
              { value: 'generic', label: 'Generic (asked once per customer)' },
              { value: 'product', label: 'Product' },
            ]}
          />
        </Field>
        <Field label="Group">
          {newGroup ? (
            <Input
              autoFocus
              placeholder="New group name"
              value={d.group}
              onChange={(e) => set({ group: e.target.value })}
              suffix={
                <CloseOutlined
                  className="cursor-pointer text-neutral-400"
                  onClick={() => {
                    setNewGroup(false);
                    set({ group: initial.group });
                  }}
                />
              }
            />
          ) : (
            <Select
              showSearch
              value={d.group}
              onChange={(v) => {
                if (v === NEW_GROUP) {
                  setNewGroup(true);
                  set({ group: '' });
                } else set({ group: v });
              }}
              options={[
                ...data.groups.map((g) => ({ value: g, label: g })),
                ...(data.groups.includes(d.group) || !d.group
                  ? []
                  : [{ value: d.group, label: d.group }]),
                { value: NEW_GROUP, label: '+ New group…' },
              ]}
            />
          )}
        </Field>
        <Field label="Answer type">
          <Select
            value={d.answerType}
            onChange={setType}
            options={data.answerTypes.map((t) => ({
              value: t.code,
              label: t.label,
            }))}
          />
        </Field>
        {d.answerType === 'text' && (
          <Field label="Format check">
            <Select
              value={d.format}
              onChange={(v) => set({ format: v })}
              options={FORMATS}
            />
          </Field>
        )}
        <Field label="Prefill rule">
          <Select
            value={d.prefillRule}
            onChange={(v) => set({ prefillRule: v })}
            options={PREFILL}
          />
        </Field>
        <Field label="Prefill from opportunity (first with a value wins)" full>
          <Select
            mode="multiple"
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Nothing - the customer answers it"
            value={d.prefillSources || []}
            onChange={(v) => set({ prefillSources: v })}
            options={Object.entries(
              data.prefillSources.reduce<
                Record<string, { value: string; label: string }[]>
              >((acc, s) => {
                (acc[s.group] = acc[s.group] || []).push({
                  value: s.code,
                  label: s.label,
                });
                return acc;
              }, {}),
            ).map(([label, options]) => ({ label, options }))}
            aria-label="Prefill from opportunity"
          />
          <span className="text-xs font-normal text-neutral-500">
            Fills the question on a new RFQ when the customer hasn’t answered it
            before. Values that don’t fit the answer type are skipped.
          </span>
        </Field>
        <div className="grid gap-1">
          <span className="text-sm font-semibold text-neutral-700">
            Required
          </span>
          <span className="flex items-center gap-2 text-sm">
            <Switch
              checked={d.required}
              onChange={(v) => set({ required: v })}
              aria-label="Required"
            />
            Customer must answer before approving
          </span>
        </div>
        <Field label="Help text (optional)" full>
          <Input
            value={d.help}
            placeholder="Shown under the question"
            onChange={(e) => set({ help: e.target.value })}
          />
        </Field>
      </div>

      {isChoice && (
        <Box title="Options">
          {!opts.length && (
            <p className="m-0 text-sm text-neutral-500">
              {d.optionsTbd
                ? 'Options were not defined in the master sheet. Add them here and they appear on the form at once.'
                : 'No options yet. Without options the form shows a notice and skips this question.'}
            </p>
          )}
          {opts.map((o, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input
                value={o}
                aria-label={`Option ${i + 1}`}
                onChange={(e) =>
                  set({
                    options: opts.map((x, k) => (k === i ? e.target.value : x)),
                  })
                }
              />
              <Button
                size="sm"
                variant="tertiary-neutral"
                aria-label="Move option up"
                onClick={() => moveOpt(i, i - 1)}
                icon={<ArrowUpOutlined />}
              />
              <Button
                size="sm"
                variant="tertiary-neutral"
                aria-label="Move option down"
                onClick={() => moveOpt(i, i + 1)}
                icon={<ArrowDownOutlined />}
              />
              <Button
                size="sm"
                variant="tertiary-neutral"
                aria-label="Remove option"
                onClick={() => set({ options: opts.filter((_, k) => k !== i) })}
                icon={<CloseOutlined />}
              />
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => set({ options: [...opts, ''] })}
            >
              + Add option
            </Button>
          </div>
          <p className="m-0 text-xs text-neutral-500">
            Blank options are dropped on save.
          </p>
        </Box>
      )}

      {d.answerType === 'table' && (
        <Box title="Table Columns">
          {d.tableColumns.map((c, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input
                value={c.name}
                aria-label={`Column ${i + 1} name`}
                onChange={(e) =>
                  set({
                    tableColumns: d.tableColumns.map((x, k) =>
                      k === i ? { ...x, name: e.target.value } : x,
                    ),
                  })
                }
              />
              <Select
                className="w-[140px]"
                value={c.type}
                aria-label={`Column ${i + 1} type`}
                options={COLTYPES}
                onChange={(v) =>
                  set({
                    tableColumns: d.tableColumns.map((x, k) =>
                      k === i ? { ...x, type: v } : x,
                    ),
                  })
                }
              />
              <Button
                size="sm"
                variant="tertiary-neutral"
                aria-label="Remove column"
                disabled={d.tableColumns.length <= 1}
                onClick={() =>
                  set({
                    tableColumns: d.tableColumns.filter((_, k) => k !== i),
                  })
                }
                icon={<CloseOutlined />}
              />
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() =>
                set({
                  tableColumns: [
                    ...d.tableColumns,
                    { name: 'New column', type: 'text' },
                  ],
                })
              }
            >
              + Add column
            </Button>
          </div>
          <Field label="Fixed rows (one per line). Leave empty to let the customer add rows.">
            <FieldTextarea
              minRows={2} maxRows={8}
              value={d.tableRows.join('\n')}
              onChange={(e) => set({ tableRows: e.target.value.split('\n') })}
            />
          </Field>
        </Box>
      )}

      <Box title="Show This Question Only When">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            showSearch
            allowClear
            className="min-w-[260px] flex-1"
            placeholder="Always show"
            value={parentId}
            onChange={setParent}
            optionFilterProp="label"
            options={parents.map((p) => ({
              value: p.questionId,
              label: `${p.questionId} · ${p.label.slice(0, 70)}`,
            }))}
            aria-label="Parent question"
          />
          {parent && (
            <>
              <span className="text-sm">is</span>
              <Select
                className="min-w-[180px]"
                value={d.showWhen?.equals}
                onChange={(v) =>
                  set({ showWhen: { ...d.showWhen!, equals: v } })
                }
                options={parentValues.map((v) => ({
                  value: v,
                  label: v === 'any' ? 'any option ticked' : v,
                }))}
                aria-label="Answer that shows this question"
                notFoundContent="The parent has no options yet"
              />
            </>
          )}
        </div>
        {d.showWhen && d.showWhen.parents.length > 1 && (
          <p className="m-0 text-xs text-neutral-500">
            From the master: also shown when{' '}
            {d.showWhen.parents.slice(1).join(', ')} = {d.showWhen.equals}.
          </p>
        )}
        {d.showWhen && d.showWhen.always_for.length > 0 && (
          <p className="m-0 text-xs text-neutral-500">
            Always shown on{' '}
            {d.showWhen.always_for
              .map((id) => data.products.find((p) => p.id === id)?.name || id)
              .join(', ')}
            .
          </p>
        )}
      </Box>

      <Box
        title={`Products that ask this question(${d.products.filter((id) => activeIds.has(id)).length})`}
        right={
          <span className="flex gap-1.5">
            <Button
              size="sm"
              variant="secondary-neutral"
              onClick={() => set({ products: keepRetired([...activeIds]) })}
            >
              All
            </Button>
            <Button
              size="sm"
              variant="secondary-neutral"
              onClick={() => set({ products: keepRetired([]) })}
            >
              None
            </Button>
          </span>
        }
      >
        <Checkbox.Group
          className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3"
          value={d.products.filter((id) => activeIds.has(id))}
          onChange={(v) => set({ products: keepRetired(v as number[]) })}
          options={data.products
            .filter((p) => activeIds.has(p.id))
            .map((p) => ({ value: p.id, label: p.name }))}
        />
      </Box>

      <div className="rounded-lg bg-primary-25 px-4 py-3 text-sm text-neutral-800">
        {mode === 'new' ? 'Saving adds this question to ' : 'Saving updates '}
        <strong>
          {d.products.length} product form{d.products.length === 1 ? '' : 's'}
        </strong>
        {names.length
          ? ` (${names.slice(0, 8).join(', ')}${names.length > 8 ? '…' : ''})`
          : ''}{' '}
        straight away. RFQs created after saving, and open drafts on their next
        load, use the new version; approved RFQs keep the version the customer
        approved.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {mode === 'edit' && (
            <>
              <Button
                size="sm"
                variant="secondary-neutral"
                disabled={busy}
                onClick={() => onMove(d, -1)}
              >
                Move up
              </Button>
              <Button
                size="sm"
                variant="secondary-neutral"
                disabled={busy}
                onClick={() => onMove(d, 1)}
              >
                Move down
              </Button>
              {d.status === 'RETIRED' ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onSetStatus(d, false)}
                >
                  Restore question
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary-neutral"
                  className="!text-error-600"
                  disabled={busy}
                  onClick={() => onSetStatus(d, true)}
                >
                  Retire question
                </Button>
              )}
            </>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary-neutral" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() =>
              onSave({
                ...d,
                tableRows: d.tableRows.map((r) => r.trim()).filter(Boolean),
              })
            }
          >
            {mode === 'new' ? 'Add question' : 'Save changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
