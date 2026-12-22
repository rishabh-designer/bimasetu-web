import { Select } from 'antd';
import clsx from 'clsx';
import { useMemo, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import EmptyState from '../../../components/EmptyState';
import { SearchField } from '../../../components/SearchField';
import { ConfigOverview, RfqQuestion } from '../../../services/rfq';
import { CHOICE_TYPES } from '../../../utils/rfqForm';

/** Question list: search by text, ID or group; filter by product, section and status (PRD "Screens"). */
export default function QuestionList({
  data,
  onEdit,
  onNew,
  lastChanged,
}: {
  data: ConfigOverview;
  onEdit: (q: RfqQuestion) => void;
  onNew: () => void;
  lastChanged: string | null;
}) {
  const [search, setSearch] = useState('');
  const [product, setProduct] = useState<number | undefined>();
  const [section, setSection] = useState<string | undefined>();
  const [status, setStatus] = useState<'ACTIVE' | 'RETIRED' | 'ALL'>('ACTIVE');
  const typeLabel = useMemo(
    () => Object.fromEntries(data.answerTypes.map((t) => [t.code, t.label])),
    [data.answerTypes],
  );

  const s = search.trim().toLowerCase();
  const list = data.questions.filter(
    (q) =>
      (status === 'ALL' || q.status === status) &&
      (!product || q.products.includes(product)) &&
      (!section || q.section === section) &&
      (!s ||
        q.label.toLowerCase().includes(s) ||
        q.questionId.toLowerCase().includes(s) ||
        q.group.toLowerCase().includes(s)),
  );

  let group: string | null = null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchField
          live
          className="min-w-[220px] flex-1"
          placeholder="Search questions, IDs or groups"
          aria-label="Search questions"
          onSearch={setSearch}
        />
        <Select
          allowClear
          className="w-[220px]"
          placeholder="All products"
          value={product}
          onChange={setProduct}
          options={data.products.map((p) => ({ value: p.id, label: p.name }))}
          aria-label="Filter by product"
        />
        <Select
          allowClear
          className="w-[170px]"
          placeholder="Generic and product"
          value={section}
          onChange={setSection}
          options={[
            { value: 'generic', label: 'Generic only' },
            { value: 'product', label: 'Product only' },
          ]}
          aria-label="Filter by section"
        />
        <Select
          className="w-[120px]"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'RETIRED', label: 'Retired' },
            { value: 'ALL', label: 'All' },
          ]}
          aria-label="Filter by status"
        />
        <Button variant="primary" onClick={onNew}>
          + Add question
        </Button>
      </div>
      <p className="mb-2 text-sm text-neutral-500">
        {list.length} question{list.length === 1 ? '' : 's'}. Select one to edit
        it.
      </p>
      {!list.length ? (
        <EmptyState title="No questions match these filters" />
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((q) => {
            const head =
              q.group !== group ? (
                <div className="mb-2 rounded-lg bg-side-bar p-3 text-xs font-semibold uppercase tracking-wide text-side-ink">
                  {(group = q.group)}
                </div>
              ) : null;
            const noOptions =
              CHOICE_TYPES.includes(q.answerType) && !q.options.length;
            return (
              <div key={q.questionId}>
                {head}
                <button
                  type="button"
                  onClick={() => onEdit(q)}
                  className={clsx(
                    'grid w-full cursor-pointer grid-cols-[64px_1fr] items-start gap-3 rounded-lg border-hairline border-solid border-transparent bg-neutral-0 p-3 text-left transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:shadow-glow focus-visible:border-neutral-0 focus-visible:shadow-glow motion-reduce:transition-none md:grid-cols-[64px_1fr_auto]',
                    q.status === 'RETIRED' && 'opacity-60',
                    lastChanged === q.questionId && 'bg-warning-50',
                  )}
                >
                  <span className="font-mono text-xs font-semibold text-primary-600">
                    {q.questionId}
                  </span>
                  <span className="text-sm text-neutral-900">{q.label}</span>
                  <span className="col-span-2 flex flex-wrap gap-1 md:col-span-1 md:justify-end">
                    {q.section === 'generic' && (
                      <Chip tone="green">Generic</Chip>
                    )}
                    <Chip>
                      {typeLabel[q.answerType]}
                      {q.format ? ` · ${q.format.toUpperCase()}` : ''}
                    </Chip>
                    <Chip>
                      {q.products.length} product
                      {q.products.length === 1 ? '' : 's'}
                    </Chip>
                    {noOptions && <Chip tone="amber">Options not defined</Chip>}
                    {!!q.showWhen?.parents?.length && (
                      <Chip tone="blue">Follow-up</Chip>
                    )}
                    {q.status === 'RETIRED' && <Chip tone="red">Retired</Chip>}
                    {q.version > 1 && <Chip tone="violet">v{q.version}</Chip>}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
