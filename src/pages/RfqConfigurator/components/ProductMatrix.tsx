import { Select } from 'antd';
import { useState } from 'react';
import { SearchField } from '../../../components/SearchField';
import { ConfigOverview } from '../../../services/rfq';

/** Product matrix: questions × products; a tick saves immediately; per-product counts. Products are added on the Products tab. */
export default function ProductMatrix({
  data,
  busy,
  onToggle,
}: {
  data: ConfigOverview;
  busy: boolean;
  onToggle: (questionId: string, productId: number, on: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<string | undefined>();
  const products = data.products.filter((p) => p.status === 'ACTIVE');
  const s = search.trim().toLowerCase();
  const active = data.questions.filter((q) => q.status === 'ACTIVE');
  const rows = active.filter(
    (q) =>
      (!group || q.group === group) &&
      (!s ||
        q.label.toLowerCase().includes(s) ||
        q.questionId.toLowerCase().includes(s)),
  );

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap gap-2">
        <SearchField
          live
          className="min-w-[220px] flex-1"
          placeholder="Search questions"
          aria-label="Search matrix"
          onSearch={setSearch}
        />
        <Select
          allowClear
          className="w-[260px]"
          placeholder="All groups"
          value={group}
          onChange={setGroup}
          options={data.groups.map((g) => ({ value: g, label: g }))}
          aria-label="Filter by group"
        />
      </div>
      <p className="mb-2 text-sm text-neutral-500">
        Tick a box to add a question to that product's form. Changes go live
        straight away. Green rows are generic questions. Add products on the
        Products tab.
      </p>
      <div className="max-h-[70vh] overflow-auto rounded-lg border border-solid border-neutral-200">
        <table className="border-collapse text-sm">
          <thead className="sticky top-0 z-[2] bg-neutral-0">
            <tr>
              <th className="sticky left-0 z-[3] min-w-[320px] bg-neutral-0 px-2 py-2 text-left text-xs">
                Question
              </th>
              {products.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  title={p.name}
                  className="whitespace-nowrap px-1.5 py-2 text-xs font-semibold"
                >
                  {p.shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((q) => (
              <tr
                key={q.questionId}
                className={q.section === 'generic' ? 'bg-success-50' : ''}
              >
                <th
                  scope="row"
                  title={q.label}
                  className={`sticky left-0 z-[1] max-w-[320px] truncate border-0 border-t border-solid border-neutral-100 px-2 py-1 text-left font-normal ${
                    q.section === 'generic' ? 'bg-success-50' : 'bg-neutral-0'
                  }`}
                >
                  <b className="mr-1.5 font-mono text-xs text-primary-600">
                    {q.questionId}
                  </b>
                  {q.label}
                </th>
                {products.map((p) => (
                  <td
                    key={p.id}
                    className="border-0 border-t border-solid border-neutral-100 text-center"
                  >
                    <input
                      type="checkbox"
                      className="cursor-pointer accent-primary-400"
                      checked={q.products.includes(p.id)}
                      disabled={busy}
                      onChange={(e) =>
                        onToggle(q.questionId, p.id, e.target.checked)
                      }
                      aria-label={`${q.questionId} in ${p.name}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-neutral-50">
            <tr>
              <th className="sticky left-0 bg-neutral-50 px-2 py-2 text-left text-xs">
                Questions per product
              </th>
              {products.map((p) => (
                <td
                  key={p.id}
                  className="px-1.5 py-2 text-center text-xs font-semibold tabular-nums"
                >
                  {active.filter((q) => q.products.includes(p.id)).length}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
