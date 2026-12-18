import {
  DeleteOutlined,
  PaperClipOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { Checkbox, DatePicker, Input, Radio, Select } from 'antd';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import { Answers, FileAnswer, RfqQuestion } from '../../services/rfq';
import {
  fmtINR,
  optionsMissing,
  parseDigits,
  sameValue,
} from '../../utils/rfqForm';
import { Chip } from '../Chips';
import { FieldTextarea } from '../../components/FieldInput';

const MAX_FILE = 10 * 1024 * 1024;
const FILE_OK = /\.(pdf|jpe?g|png)$/i;

export interface RfqFormViewProps {
  productId: number;
  productName: string;
  /** The form's questions in render order (generic first, then product by group). */
  questions: RfqQuestion[];
  /** Which of them show right now (show-when rules applied). */
  visible: RfqQuestion[];
  answers: Answers;
  errors?: Record<string, string>;
  readOnly?: boolean;
  /** What the system prefilled, for the Prefilled / Edited tags. */
  prefill?: Answers;
  showIds?: boolean;
  onChange?: (qid: string, value: any) => void;
  onTouch?: (qid: string) => void;
  onError?: (qid: string, message: string | null) => void;
  onUpload?: (qid: string, file: File) => Promise<FileAnswer>;
  onOpenFile?: (fileId: number) => void;
}

/**
 * The RFQ form, generated from configuration (PRD "Form rendering"): Generic details, then <Product> details grouped
 * by Group; follow-up questions indented under their parent. Used by the customer link and the RM view alike.
 */
export default function RfqFormView(props: RfqFormViewProps) {
  const { questions, visible, productName } = props;
  const shown = new Set(visible.map((q) => q.questionId));
  const generic = questions.filter((q) => q.section === 'generic');
  const product = questions.filter((q) => q.section === 'product');
  const groups: string[] = [];
  product.forEach((q) => {
    if (!groups.includes(q.group)) groups.push(q.group);
  });

  return (
    <div className="grid gap-5">
      <Section
        title="Generic Details"
        sub="Asked once per customer and reused on their other RFQs."
        empty={!generic.length}
      >
        {generic
          .filter((q) => shown.has(q.questionId))
          .map((q) => (
            <QuestionBlock key={q.questionId} q={q} {...props} />
          ))}
      </Section>
      <Section
        title={`${productName} Details`}
        sub="Questions specific to this product."
        empty={!product.length}
      >
        {groups.map((g) => {
          const items = product.filter(
            (q) => q.group === g && shown.has(q.questionId),
          );
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="mt-4 border-0 border-t border-dashed border-neutral-200 pt-4 text-sm font-semibold text-primary-400 first:mt-1 first:border-t-0 first:pt-0">
                {g}
              </div>
              {items.map((q) => (
                <QuestionBlock key={q.questionId} q={q} {...props} />
              ))}
            </div>
          );
        })}
      </Section>
    </div>
  );
}

function Section({
  title,
  sub,
  empty,
  children,
}: {
  title: string;
  sub: string;
  empty: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-solid border-neutral-200 bg-neutral-0">
      <div className="border-0 border-b border-solid border-neutral-200 px-5 py-3.5">
        <h3 className="m-0 text-lg font-semibold text-neutral-900">{title}</h3>
        <p className="m-0 mt-0.5 text-sm text-neutral-500">{sub}</p>
      </div>
      <div className="px-5 pb-3 pt-1">
        {empty ? (
          <p className="py-3 text-sm text-neutral-500">
            No questions are mapped to this product yet.
          </p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function QuestionBlock(props: RfqFormViewProps & { q: RfqQuestion }) {
  const { q, answers, errors, prefill, showIds, onTouch } = props;
  const err = errors?.[q.questionId];
  const follow = !!q.showWhen?.parents?.length;
  const missing = optionsMissing(q);
  const pre = prefill && prefill[q.questionId] !== undefined;
  const edited =
    pre && !sameValue(prefill![q.questionId], answers[q.questionId]);
  const feedsRecord = q.section === 'generic' || q.prefillRule !== 'fresh';
  return (
    <div
      id={`fq-${q.questionId}`}
      className={clsx(
        'grid gap-1.5 border-0 border-b border-solid border-primary-25 py-3 last:border-b-0',
        follow &&
          'ml-1.5 border-b-0 border-l-[3px] border-solid border-l-primary-100 pl-4',
      )}
      onBlur={() => onTouch?.(q.questionId)}
    >
      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-neutral-900">
        <span id={`l-${q.questionId}`}>
          {q.label}
          {q.required && !missing && (
            <span className="text-error-600" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </span>
        {showIds && <Chip>{q.questionId}</Chip>}
        {pre && !edited && <Chip tone="violet">Prefilled</Chip>}
        {pre && edited && feedsRecord && (
          <Chip tone="amber">Edited – updates customer record</Chip>
        )}
      </div>
      {q.help && <p className="m-0 text-sm text-neutral-500">{q.help}</p>}
      <div className="grid min-w-0 gap-1.5">
        <Control {...props} />
      </div>
      {err && (
        <p className="m-0 text-sm text-error-600" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

function Control(props: RfqFormViewProps & { q: RfqQuestion }) {
  const { q, answers, readOnly, onChange } = props;
  const v = answers[q.questionId];
  const set = (value: any) => onChange?.(q.questionId, value);
  const status = props.errors?.[q.questionId] ? 'error' : undefined;
  const label = { 'aria-labelledby': `l-${q.questionId}` };

  if (optionsMissing(q))
    return (
      <p className="m-0 rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700">
        Options for this question aren't configured yet.
      </p>
    );

  switch (q.answerType) {
    case 'text': {
      if (q.format === 'mobile')
        return (
          <Input
            {...label}
            className="max-w-[280px]"
            addonBefore="+91"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit mobile"
            value={v ?? ''}
            status={status}
            disabled={readOnly}
            onChange={(e) => set(e.target.value.replace(/[^0-9]/g, ''))}
          />
        );
      if (q.format) {
        const ph = {
          pan: 'ABCDE1234F',
          gst: '29ABCDE1234F1ZW',
          email: 'name@company.com',
        }[q.format];
        const upper = q.format === 'pan' || q.format === 'gst';
        return (
          <Input
            {...label}
            className="max-w-[280px]"
            placeholder={ph}
            maxLength={q.format === 'pan' ? 10 : q.format === 'gst' ? 15 : 200}
            value={v ?? ''}
            status={status}
            disabled={readOnly}
            onChange={(e) =>
              set(upper ? e.target.value.toUpperCase() : e.target.value)
            }
          />
        );
      }
      const long =
        /details|description|scope|declaration|information|methods|how /i.test(
          q.label,
        );
      return long ? (
        <FieldTextarea
          {...label}
          minRows={2} maxRows={8}
          maxLength={2000}
          value={v ?? ''}
          status={status}
          disabled={readOnly}
          onChange={(v) => set(v)}
        />
      ) : (
        <Input
          {...label}
          className="max-w-[420px]"
          maxLength={2000}
          value={v ?? ''}
          status={status}
          disabled={readOnly}
          onChange={(v) => set(v)}
        />
      );
    }
    case 'number':
      return (
        <Input
          {...label}
          className="max-w-[200px]"
          inputMode="numeric"
          value={v ?? ''}
          status={status}
          disabled={readOnly}
          onChange={(e) => set(parseDigits(e.target.value))}
        />
      );
    case 'currency':
      return (
        <Input
          {...label}
          className="max-w-[280px] tabular-nums"
          prefix="₹"
          inputMode="numeric"
          value={fmtINR(v)}
          status={status}
          disabled={readOnly}
          onChange={(e) => set(parseDigits(e.target.value))}
        />
      );
    case 'percent':
      return (
        <Input
          {...label}
          className="max-w-[150px]"
          suffix="%"
          inputMode="decimal"
          value={v ?? ''}
          status={status}
          disabled={readOnly}
          onChange={(e) => set(e.target.value.replace(/[^0-9.]/g, ''))}
        />
      );
    case 'date':
      return (
        <DatePicker
          {...label}
          className="max-w-[200px]"
          format="DD MMM YYYY"
          value={v && dayjs(v).isValid() ? dayjs(v) : null}
          status={status}
          disabled={readOnly}
          onChange={(d) => set(d ? d.format('YYYY-MM-DD') : '')}
        />
      );
    case 'year':
      return (
        <Input
          {...label}
          className="max-w-[110px]"
          inputMode="numeric"
          maxLength={4}
          placeholder="YYYY"
          value={v ?? ''}
          status={status}
          disabled={readOnly}
          onChange={(e) => set(e.target.value.replace(/[^0-9]/g, ''))}
        />
      );
    case 'yesno':
    case 'radio': {
      const opts = q.answerType === 'yesno' ? ['Yes', 'No'] : q.options;
      return (
        <Radio.Group
          {...label}
          value={v ?? null}
          disabled={readOnly}
          onChange={(e) => {
            set(e.target.value);
            setTimeout(() => props.onTouch?.(q.questionId));
          }}
          className="flex flex-wrap gap-y-2"
        >
          {opts.map((o) => (
            <Radio.Button key={o} value={o} className="mr-2 rounded-md">
              {o}
            </Radio.Button>
          ))}
        </Radio.Group>
      );
    }
    case 'dropdown':
      return (
        <Select
          {...label}
          className="w-full max-w-[420px]"
          placeholder="Choose"
          allowClear
          value={v || undefined}
          status={status}
          disabled={readOnly}
          options={q.options.map((o) => ({ value: o, label: o }))}
          onChange={(val) => {
            set(val ?? '');
            setTimeout(() => props.onTouch?.(q.questionId));
          }}
        />
      );
    case 'checks':
      return (
        <Checkbox.Group
          {...label}
          value={Array.isArray(v) ? v : []}
          disabled={readOnly}
          onChange={(vals) => {
            set(vals);
            setTimeout(() => props.onTouch?.(q.questionId));
          }}
          className="flex flex-wrap gap-2"
          options={q.options.map((o) => ({ value: o, label: o }))}
        />
      );
    case 'file':
      return <FileControl {...props} />;
    case 'address': {
      const a = v && typeof v === 'object' ? v : {};
      const put = (k: string, val: string) => set({ ...a, [k]: val });
      return (
        <div className="grid max-w-[560px] grid-cols-3 gap-1.5">
          <Input
            className="col-span-3"
            aria-label="Address line"
            placeholder="Building, street, area"
            value={a.line ?? ''}
            disabled={readOnly}
            status={status}
            onChange={(e) => put('line', e.target.value)}
          />
          <Input
            aria-label="City"
            placeholder="City"
            value={a.city ?? ''}
            disabled={readOnly}
            status={status}
            onChange={(e) => put('city', e.target.value)}
          />
          <Input
            aria-label="State"
            placeholder="State"
            value={a.state ?? ''}
            disabled={readOnly}
            status={status}
            onChange={(e) => put('state', e.target.value)}
          />
          <Input
            aria-label="Pincode"
            placeholder="Pincode"
            inputMode="numeric"
            maxLength={6}
            value={a.pin ?? ''}
            disabled={readOnly}
            status={status}
            onChange={(e) => put('pin', e.target.value.replace(/[^0-9]/g, ''))}
          />
        </div>
      );
    }
    case 'table':
      return <TableControl {...props} />;
  }
  return null;
}

function TableControl(props: RfqFormViewProps & { q: RfqQuestion }) {
  const { q, answers, readOnly, onChange } = props;
  const fixed = q.tableRows && q.tableRows.length > 0;
  const raw = Array.isArray(answers[q.questionId])
    ? (answers[q.questionId] as any[])
    : [];
  const rows: any[] = fixed
    ? q.tableRows.map((_, i) => raw[i] || {})
    : raw.length
      ? raw
      : [{}];
  const set = (next: any[]) => onChange?.(q.questionId, next);
  const cell = (ri: number, ci: number, val: any) =>
    set(rows.map((r, i) => (i === ri ? { ...r, ['c' + ci]: val } : r)));
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-solid border-neutral-200">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead>
            <tr className="bg-primary-25 text-left text-xs font-semibold text-neutral-700">
              {fixed && <th className="px-2 py-1.5" />}
              {q.tableColumns.map((c, i) => (
                <th key={i} scope="col" className="px-2 py-1.5">
                  {c.name}
                </th>
              ))}
              {!fixed && !readOnly && <th className="w-9" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr
                key={ri}
                className="border-0 border-t border-solid border-primary-25"
              >
                {fixed && (
                  <th
                    scope="row"
                    className="px-2 py-1 text-left text-xs font-medium text-neutral-600"
                  >
                    {q.tableRows[ri]}
                  </th>
                )}
                {q.tableColumns.map((c, ci) => {
                  const val = r['c' + ci];
                  const aria = `${fixed ? q.tableRows[ri] : `Row ${ri + 1}`}, ${c.name}`;
                  return (
                    <td key={ci} className="px-1.5 py-1">
                      {c.type === 'date' ? (
                        <DatePicker
                          aria-label={aria}
                          size="small"
                          format="DD MMM YYYY"
                          disabled={readOnly}
                          value={
                            val && dayjs(val).isValid() ? dayjs(val) : null
                          }
                          onChange={(d) =>
                            cell(ri, ci, d ? d.format('YYYY-MM-DD') : '')
                          }
                        />
                      ) : (
                        <Input
                          aria-label={aria}
                          size="small"
                          disabled={readOnly}
                          inputMode={c.type === 'text' ? undefined : 'numeric'}
                          prefix={c.type === 'currency' ? '₹' : undefined}
                          maxLength={c.type === 'year' ? 4 : undefined}
                          value={
                            c.type === 'currency' ? fmtINR(val) : (val ?? '')
                          }
                          onChange={(e) =>
                            cell(
                              ri,
                              ci,
                              c.type === 'number' || c.type === 'currency'
                                ? parseDigits(e.target.value)
                                : c.type === 'year'
                                  ? e.target.value.replace(/[^0-9]/g, '')
                                  : e.target.value,
                            )
                          }
                        />
                      )}
                    </td>
                  );
                })}
                {!fixed && !readOnly && (
                  <td className="px-1">
                    <button
                      type="button"
                      aria-label={`Remove row ${ri + 1}`}
                      className="cursor-pointer rounded border border-solid border-neutral-200 bg-transparent px-1.5 py-0.5 text-neutral-500 hover:text-error-600"
                      onClick={() => {
                        const next = rows.filter((_, i) => i !== ri);
                        set(next.length ? next : [{}]);
                      }}
                    >
                      <DeleteOutlined />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!fixed && !readOnly && (
        <button
          type="button"
          className="justify-self-start cursor-pointer rounded-md border border-dashed border-primary-400 bg-transparent px-2.5 py-1 text-sm font-semibold text-primary-400"
          onClick={() => set([...rows, {}])}
        >
          <PlusOutlined /> Add row
        </button>
      )}
    </>
  );
}

function FileControl(props: RfqFormViewProps & { q: RfqQuestion }) {
  const { q, answers, readOnly, onChange, onUpload, onOpenFile, onError } =
    props;
  const files: FileAnswer[] = Array.isArray(answers[q.questionId])
    ? answers[q.questionId]
    : [];
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (list: FileList | null) => {
    if (!list || !onUpload) return;
    const bad: string[] = [];
    const added: FileAnswer[] = [];
    setBusy(true);
    for (const f of Array.from(list)) {
      if (!FILE_OK.test(f.name)) bad.push(`${f.name} isn't a PDF, JPG or PNG.`);
      else if (f.size > MAX_FILE) bad.push(`${f.name} is over 10 MB.`);
      else {
        try {
          added.push(await onUpload(q.questionId, f));
        } catch (e: any) {
          bad.push(e?.message || `${f.name} could not be uploaded.`);
        }
      }
    }
    setBusy(false);
    if (added.length) onChange?.(q.questionId, [...files, ...added]);
    onError?.(q.questionId, bad.length ? bad.join(' ') : null);
    if (input.current) input.current.value = '';
  };
  return (
    <div className="grid gap-1.5">
      {files.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2 text-sm">
              <PaperClipOutlined className="text-neutral-500" />
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-blue-600 underline"
                onClick={() => onOpenFile?.(f.id)}
              >
                {f.name}
              </button>
              <span className="text-xs text-neutral-500">
                {(f.size / 1048576).toFixed(1)} MB
              </span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  className="cursor-pointer border-0 bg-transparent p-0 text-neutral-500 hover:text-error-600"
                  onClick={() =>
                    onChange?.(
                      q.questionId,
                      files.filter((x) => x.id !== f.id),
                    )
                  }
                >
                  <DeleteOutlined />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <div className="flex items-center gap-3">
          <input
            ref={input}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
            aria-labelledby={`l-${q.questionId}`}
            onChange={(e) => pick(e.target.files)}
          />
          <button
            type="button"
            disabled={busy}
            className="cursor-pointer rounded-md border border-solid border-neutral-300 bg-neutral-0 px-3 py-1 text-sm font-semibold text-neutral-900 hover:border-primary-400 disabled:opacity-60"
            onClick={() => input.current?.click()}
          >
            <UploadOutlined /> {busy ? 'Uploading…' : 'Add files'}
          </button>
          <span className="text-xs text-neutral-500">
            PDF, JPG or PNG, up to 10 MB per file.
          </span>
        </div>
      )}
      {readOnly && !files.length && (
        <span className="text-sm text-neutral-500">No files</span>
      )}
    </div>
  );
}

/** A read-only rendering of an approved version (or any answers) — e.g. "what the customer approved". */
export function RfqReadOnly({
  productId,
  productName,
  questions,
  answers,
  onOpenFile,
  showIds,
}: {
  productId: number;
  productName: string;
  questions: RfqQuestion[];
  answers: Answers;
  onOpenFile?: (fileId: number) => void;
  showIds?: boolean;
}) {
  // an approved version lists exactly the questions that were visible when it was approved
  return (
    <RfqFormView
      productId={productId}
      productName={productName}
      questions={questions}
      visible={questions}
      answers={answers}
      readOnly
      showIds={showIds}
      onOpenFile={onOpenFile}
    />
  );
}
