import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Spin,
  Tooltip,
  Typography,
} from 'antd';
import React, { useEffect, useMemo, useState } from 'react';
import lineService from '../../../services/lines';
import mastersService from '../../../services/masters';
import {
  BkAnswer,
  BkChoice,
  BkL1Form,
  BkQuestion,
  LineWorkspace,
} from '../../../services/types';
import { answered, missing as missingOf, visible } from '../../../utils/bkL1';
import { FieldTextarea, FieldSelect } from '../../../components/FieldInput';
import { ChoiceField } from '../../../components/ChoiceField';
import { Chip } from '../../../components/Chips';
import { User } from 'lucide-react';

/**
 * The requirement on a BK product: BK's own L1 form, drawn from BK's questions the way BK's website draws them
 * (BK_Web_V2.0 component/L1QuestionForm) — each question by its BK question type — and saved in BK's form.
 * Answers are kept as the website keeps them: {answerId, answerText, storedValue}.
 */

const CHOICE = new Set([
  'drop-down',
  'drop-down-without-search',
  'chip-radio-with-dropdown',
]);
const CHIPS = new Set(['chip-radio', 'tab', 'image-option', 'boolean']);
const NUMBER = new Set(['number', 'number-currency', 'fire-component']);

type Field = {
  key: string;
  label: string;
  kind: 'num' | 'text' | 'bool' | 'limit';
};
const num = (key: string, label: string): Field => ({
  key,
  label,
  kind: 'num',
});

/** The value blocks BK's website draws for these types (ProjectValue, SectionContent, FLOPStock). */
const BLOCKS: Record<string, Field[]> = {
  // ProjectValue: the website keeps the main value as constructionProjectValue for CAR, EAR and CPM alike; the
  // third-party limit is the id of one of the product's limit-of-liability ranges; terrorism is a sum insured
  'project-value': [
    num('constructionProjectValue', 'Project value'),
    {
      key: 'thirdPartyLimitLiability',
      label: 'Third-party liability limit',
      kind: 'limit',
    },
    num('surroundingPropertyValue', 'Surrounding property value'),
    num('plantAndMachineryValue', 'Plant & machinery value'),
    num('terrorismValue', 'Terrorism · sum insured'),
  ],
  'machinery-value': [
    num('plant_and_machinery_value', 'Plant and machinery value'),
  ],
  'fire-content': [
    num('plant_and_machinery_value', 'Plant and machinery value'),
    num('electronic_equipment', 'Electronic equipment'),
    num('portable_electronic_equipment', 'Portable electronic equipment'),
    num('furniture_fixtures_fittings', 'Furniture, fixtures & fittings'),
  ],
  'fire-stock': [
    num('raw_material_value', 'Raw material value'),
    num('stock_in_process_value', 'Stock in-process value'),
    num('finished_goods_value', 'Finished goods value'),
    num('stock_in_open_value', 'Stock in open value'),
    num('any_other_stocks_value', 'Any other stocks value'),
  ],
  'marine-annual-turnover': [
    num('domestic_sales', 'Domestic sales'),
    num('export_sales', 'Export sales'),
    num('domestic_purchases', 'Domestic purchases'),
    num('import_purchases', 'Import purchases'),
    num('sales_purchase_return_transit', 'Sales / purchase return transit'),
    num('purchase_of_plant_machinery', 'Purchase of plant & machinery'),
  ],
};
/** The building types BK's website offers (BuildingTypeValue). */
const BUILDING_TYPES = [
  'Building including basement',
  'Building including Plinth, Basement and additional structure',
  'Building including Plinth and foundation',
];
const SKILLS: { key: string; label: string }[] = [
  { key: 'skilled', label: 'Skilled' },
  { key: 'semiSkilled', label: 'Semi-skilled' },
  { key: 'unskilled', label: 'Unskilled' },
];

const first = (v: any) => (Array.isArray(v) ? v[0] : v);
const isCounts = (q: BkQuestion) =>
  q.optionType === 'businessLocationName' || q.optionType === 'subsidiaryName';
const currency = (q: BkQuestion) =>
  q.prefix ||
  (q.type === 'number-currency' || q.type === 'fire-component'
    ? '₹'
    : undefined);
const money = {
  formatter: (v: any) =>
    v === undefined || v === null || String(v) === ''
      ? ''
      : Number(v).toLocaleString('en-IN'),
  parser: (v?: string) =>
    v ? Number(String(v).replace(/[^\d.]/g, '')) : (null as any),
};

/** A choice as the answer BK keeps: its id, its words and its stored value. */
const pick = (c?: BkChoice | null): BkAnswer | null =>
  c
    ? {
        answerId: c.id,
        answerText: c.label,
        storedValue: c.storedValue ?? null,
      }
    : null;

type Put = (a: BkAnswer | null) => void;

export default function BkL1FormModal({
  line,
  open,
  onClose,
  onSaved,
  level = 'L1',
}: {
  line: LineWorkspace;
  open: boolean;
  onClose: () => void;
  onSaved: (res: any) => void;
  /** L2: the picked insurer's L2 questions (BK's L2 form for the picked quote), asked the same way as L1. */
  level?: 'L1' | 'L2';
}) {
  const isL2 = level === 'L2';
  const [l2Info, setL2Info] = useState<{ insurerName?: string; status?: string | null } | null>(null);
  const [data, setData] = useState<BkL1Form | null>(null);
  const [answers, setAnswers] = useState<Record<string, BkAnswer>>({});
  const [extra, setExtra] = useState<Record<string, Record<string, BkAnswer>>>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [districts, setDistricts] = useState<BkChoice[]>([]);
  const [pincodes, setPincodes] = useState<BkChoice[]>([]);
  const [areaCodes, setAreaCodes] = useState<BkChoice[]>([]);
  const [limits, setLimits] = useState<BkChoice[]>([]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setLoading(true);
    setError(null);
    setTried(false);
    const load: Promise<BkL1Form> = isL2
      ? lineService.l2(line.id).then((r) => {
          if (!r.available) {
            throw { message: 'No BK quote is picked for this opportunity, so BK has no L2 questions for it.' };
          }
          setL2Info({ insurerName: r.insurerName, status: r.status });
          return { ...r, productId: 0, extra: null, form: r.form || null } as unknown as BkL1Form;
        })
      : lineService.l1(line.id);
    load
      .then((res) => {
        if (!live) return;
        setData(res);
        setAnswers(res.answers || {});
        setExtra(res.extra?.answers || {});
      })
      .catch(
        (e: any) =>
          live &&
          setError(e?.message || `Could not load the ${level} questions from BK`),
      )
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [open, line.id]);

  const questions = useMemo(() => data?.questions || [], [data]);
  const shown = useMemo(
    () => visible(questions, answers),
    [questions, answers],
  );
  const left = useMemo(
    () => missingOf(questions, answers),
    [questions, answers],
  );
  const required = shown.filter(
    (s) => !s.q.optional && s.q.type !== 'file',
  ).length;
  // MLOP / FLOP: BK's website asks its extra form when the customer has no Machinery Breakdown / Fire policy
  const extraNeeded =
    !!data?.extra &&
    String(first(answers[data.extra.trigger]?.answerText) || '')
      .trim()
      .toLowerCase() === 'no';

  // the project value block's third-party limit: the product's limit-of-liability ranges
  const needsLimits = shown.some((s) => s.q.type === 'project-value');
  useEffect(() => {
    if (!needsLimits || !data?.productId || limits.length) return;
    mastersService
      .limits(data.productId)
      .then((rows) =>
        setLimits(rows.map((r) => ({ id: r.id, label: r.label }))),
      )
      .catch(() => setLimits([]));
  }, [needsLimits, data?.productId, limits.length]);

  // the fire form: districts from BK's pincode master, the district's pincodes
  const districtQ = shown.find((s) => s.q.schema === 'mx_fire_district')?.q;
  const pincodeQ = shown.find((s) => s.q.schema === 'mx_fire_pincode')?.q;
  const districtName = districtQ
    ? first(answers[districtQ.id]?.answerText)
    : null;
  useEffect(() => {
    if (!districtQ || districts.length) return;
    mastersService
      .districts()
      .then((rows) =>
        setDistricts(rows.map((d) => ({ id: d.id, label: d.name }))),
      )
      .catch(() => setDistricts([]));
  }, [districtQ, districts.length]);
  useEffect(() => {
    if (!pincodeQ || !districtName) {
      setPincodes([]);
      return;
    }
    mastersService
      .pincodes(String(districtName))
      .then((rows) =>
        setPincodes(
          rows.map((r) => ({
            id: r.id ?? null,
            label: r.pincode,
            storedValue: r.city || null,
          })),
        ),
      )
      .catch(() => setPincodes([]));
  }, [pincodeQ, districtName]);

  /** Sets an answer; a question in a BK group keeps its answer as a one-row array, as the website does. */
  const set = (q: BkQuestion, a: BkAnswer | null) =>
    setAnswers((prev) => {
      const next = { ...prev };
      if (!a) delete next[q.id];
      else
        next[q.id] = q.group
          ? {
              answerId: [a.answerId ?? null],
              answerText: [a.answerText ?? null],
              storedValue: [a.storedValue ?? null],
            }
          : a;
      return next;
    });
  const get = (q: BkQuestion): BkAnswer | null => {
    const a = answers[q.id];
    return a
      ? {
          answerId: first(a.answerId),
          answerText: first(a.answerText),
          storedValue: first(a.storedValue),
        }
      : null;
  };
  const setExtraAnswer = (section: number, q: BkQuestion, a: BkAnswer | null) =>
    setExtra((prev) => {
      const s = { ...(prev[section] || {}) };
      if (!a) delete s[q.id];
      else s[q.id] = a;
      return { ...prev, [section]: s };
    });

  const choicesOf = (q: BkQuestion): BkChoice[] =>
    q.schema === 'mx_fire_district' && !q.options.length
      ? districts
      : q.schema === 'mx_fire_pincode' && !q.options.length
        ? pincodes
        : q.options;

  /** One question's input, drawn by its BK question type. */
  const field = (q: BkQuestion, a: BkAnswer | null, put: Put) => {
    const disabled = !!data?.locked;
    if (q.type === 'file')
      return (
        <Typography.Text type="secondary">
          Uploaded by the customer on the website; not asked here.
        </Typography.Text>
      );
    if (isCounts(q)) {
      const v: Record<string, { id: any; name: string; count: number }> =
        (a?.answerText && typeof a.answerText === 'object'
          ? a.answerText
          : {}) || {};
      return (
        <Space direction="vertical" style={{ width: '100%' }}>
          {q.options.map((o) => {
            const on = !!v[String(o.id)];
            return (
              <Space key={String(o.id)}>
                <Checkbox
                  checked={on}
                  disabled={disabled}
                  onChange={(e) => {
                    const next = { ...v };
                    if (e.target.checked)
                      next[String(o.id)] = {
                        id: o.id,
                        name: o.label,
                        count: 1,
                      };
                    else delete next[String(o.id)];
                    put(
                      Object.keys(next).length
                        ? { answerId: null, answerText: next }
                        : null,
                    );
                  }}
                >
                  {o.label}
                </Checkbox>
                {on && (
                  <InputNumber
                    min={1}
                    max={26}
                    size="small"
                    value={v[String(o.id)].count}
                    disabled={disabled}
                    onChange={(n) =>
                      put({
                        answerId: null,
                        answerText: {
                          ...v,
                          [String(o.id)]: {
                            ...v[String(o.id)],
                            count: Number(n) || 1,
                          },
                        },
                      })
                    }
                  />
                )}
              </Space>
            );
          })}
        </Space>
      );
    }
    // a work category, then its sub-category: {category, subCategory: {name, value}}
    if (q.optionType === 'category') {
      const v =
        a?.answerText && typeof a.answerText === 'object' ? a.answerText : {};
      const chosen = q.options.find((o) => o.id === a?.answerId);
      return (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Select
            showSearch
            allowClear
            disabled={disabled}
            style={{ width: '100%' }}
            placeholder="Pick the category"
            optionFilterProp="label"
            value={a?.answerId ?? undefined}
            options={[
              ...q.options.map((o) => ({ value: o.id as any, label: o.label })),
              ...(a?.answerId !== null &&
              a?.answerId !== undefined &&
              !chosen &&
              v.category
                ? [{ value: a.answerId, label: String(v.category) }]
                : []),
            ]}
            onChange={(id) => {
              const o = q.options.find((x) => x.id === id);
              put(
                o
                  ? {
                      answerId: o.id,
                      answerText: { category: o.label },
                      storedValue: o.storedValue ?? null,
                    }
                  : null,
              );
            }}
          />
          {(!!chosen?.subCategories?.length || !!v.subCategory) && (
            <Select
              showSearch
              disabled={disabled}
              style={{ width: '100%' }}
              placeholder="Pick the sub-category"
              optionFilterProp="label"
              value={v.subCategory?.value ?? undefined}
              options={[
                ...(chosen?.subCategories || []).map((s) => ({
                  value: s.id as any,
                  label: s.label,
                })),
                // a sub-category BK kept that is not on today's list still shows by its name
                ...(v.subCategory &&
                !(chosen?.subCategories || []).some(
                  (s) => s.id === v.subCategory.value,
                )
                  ? [
                      {
                        value: v.subCategory.value,
                        label: String(
                          v.subCategory.name || v.subCategory.value,
                        ),
                      },
                    ]
                  : []),
              ]}
              onChange={(id) => {
                const s = chosen?.subCategories?.find((x) => x.id === id);
                // the stored sub-category kept when it is picked again
                const sub = s
                  ? { name: s.label, value: s.id }
                  : v.subCategory && v.subCategory.value === id
                    ? v.subCategory
                    : undefined;
                put({
                  answerId: chosen ? chosen.id : (a?.answerId ?? null),
                  answerText: {
                    category: chosen ? chosen.label : v.category,
                    subCategory: sub,
                  },
                  storedValue: chosen?.storedValue ?? null,
                });
              }}
            />
          )}
        </Space>
      );
    }
    // Marine pincode: searched in BK's pincode list once 4 digits are typed; the answer is the pincode
    if (q.schema === 'mx_Pincode' && !q.options.length) {
      return (
        <Select
          showSearch
          allowClear
          disabled={disabled}
          style={{ width: '100%' }}
          placeholder="Type 4 or more digits of the pincode"
          filterOption={false}
          value={a?.answerText ?? undefined}
          onSearch={(text) => {
            const digits = text.replace(/\D/g, '');
            if (digits.length < 4) return setAreaCodes([]);
            mastersService
              .areaCodes(digits)
              .then((rows) =>
                setAreaCodes(
                  rows.map((r) => ({
                    id: r.pincode,
                    label: r.area ? `${r.pincode} · ${r.area}` : r.pincode,
                    storedValue: r.pincode,
                  })),
                ),
              )
              .catch(() => setAreaCodes([]));
          }}
          options={[
            ...areaCodes.map((o) => ({ value: o.id as any, label: o.label })),
            ...(a?.answerText && !areaCodes.some((o) => o.id === a.answerText)
              ? [{ value: a.answerText, label: String(a.answerText) }]
              : []),
          ]}
          onChange={(pin) =>
            put(pin ? { answerId: pin, answerText: pin } : null)
          }
        />
      );
    }
    if (CHOICE.has(q.type || '') || q.schema === 'mx_fire_pincode') {
      const list = choicesOf(q);
      const chosen = list.find((o) => String(o.id) === (a?.answerId != null ? String(a.answerId) : undefined));
      const opts = [
        ...list.map((o) => ({ value: String(o.id), label: o.label })),
        ...(a && a.answerId === null && a.answerText && typeof a.answerText !== 'object'
          ? [{ value: `t:${a.answerText}`, label: String(a.answerText) }]
          : []),
      ];
      const selectValue =
        a?.answerId != null
          ? String(a.answerId)
          : a?.answerText
            ? `t:${a.answerText}`
            : undefined;
      return (
        <Space direction="vertical" style={{ width: '100%' }}>
          <FieldSelect
            showSearch={q.type !== 'drop-down-without-search'}
            allowClear
            disabled={disabled}
            placeholder={
              q.schema === 'mx_fire_pincode' && !districtName
                ? 'Pick the district first'
                : 'Pick one'
            }
            info={q.toolTip || undefined}
            options={opts}
            value={selectValue}
            onChange={(id) => {
              if (!id) { put(null); return; }
              if (id.startsWith('t:')) {
                put({ answerId: null, answerText: id.slice(2), storedValue: null });
                return;
              }
              const o = list.find((x) => String(x.id) === id);
              // a range that takes a typed amount: the amount is the answer, the range its id (as on the website)
              put(
                o?.manual
                  ? {
                      answerId: o.id,
                      answerText: '',
                      storedValue: o.storedValue ?? null,
                    }
                  : pick(o ?? null),
              );
            }}
          />
          {chosen?.manual && (
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              prefix="₹"
              placeholder="Enter the amount"
              disabled={disabled}
              value={
                a?.answerText === '' ||
                a?.answerText === null ||
                a?.answerText === undefined
                  ? null
                  : Number(a.answerText)
              }
              {...money}
              onChange={(n) =>
                put({
                  answerId: chosen.id,
                  answerText: n === null || n === undefined ? '' : String(n),
                  storedValue: chosen.storedValue ?? null,
                })
              }
            />
          )}
        </Space>
      );
    }
    if (CHIPS.has(q.type || '')) {
      const list = q.options.length
        ? q.options
        : [
            { id: 'Yes', label: 'Yes' },
            { id: 'No', label: 'No' },
          ];
      const choiceOptions = list.map((o) => ({ label: o.label, value: o.id as string }));
      return (
        <div className={disabled ? 'pointer-events-none opacity-50' : undefined}>
          <ChoiceField
            options={choiceOptions}
            value={a?.answerId as string | undefined}
            onChange={(val) => put(pick(list.find((o) => o.id === val) ?? null))}
          />
        </div>
      );
    }
    if (NUMBER.has(q.type || '')) {
      return (
        <InputNumber
          style={{ width: '100%' }}
          min={0}
          disabled={disabled}
          prefix={currency(q)}
          value={
            a?.answerText === null ||
            a?.answerText === undefined ||
            a?.answerText === ''
              ? null
              : Number(a.answerText)
          }
          {...money}
          onChange={(n) =>
            put(
              n === null || n === undefined
                ? null
                : { answerId: null, answerText: String(n) },
            )
          }
        />
      );
    }
    // a building's type and value (BuildingTypeValue)
    if (q.type === 'fire-building') {
      const v: Record<string, any> =
        (a?.answerText && typeof a.answerText === 'object'
          ? a.answerText
          : {}) || {};
      const putKey = (k: string, x: any) =>
        put({ answerId: null, answerText: { ...v, [k]: x } });
      return (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Select
            allowClear
            disabled={disabled}
            style={{ width: '100%' }}
            placeholder="Type"
            value={v.buildingType || undefined}
            options={BUILDING_TYPES.map((t) => ({ value: t, label: t }))}
            onChange={(t) => putKey('buildingType', t || '')}
          />
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            prefix="₹"
            placeholder="Building value"
            disabled={disabled}
            value={
              v.buildingValue === '' || v.buildingValue === undefined
                ? null
                : Number(v.buildingValue)
            }
            {...money}
            onChange={(n) =>
              putKey('buildingValue', n === null ? '' : String(n))
            }
          />
        </Space>
      );
    }
    const block = BLOCKS[q.type || ''];
    if (block) {
      const v: Record<string, any> =
        (a?.answerText && typeof a.answerText === 'object'
          ? a.answerText
          : {}) || {};
      const putKey = (k: string, x: any) =>
        put({ answerId: null, answerText: { ...v, [k]: x } });
      return (
        <Space direction="vertical" style={{ width: '100%' }}>
          {block.map((f) =>
            f.kind === 'limit' ? (
              <Select
                key={f.key}
                allowClear
                showSearch
                optionFilterProp="label"
                disabled={disabled}
                style={{ width: '100%' }}
                placeholder={f.label}
                value={
                  v[f.key] === '' || v[f.key] === undefined || v[f.key] === null
                    ? undefined
                    : v[f.key]
                }
                options={[
                  ...limits.map((l) => ({
                    value: l.id as any,
                    label: l.label,
                  })),
                  ...(v[f.key] && !limits.some((l) => l.id === v[f.key])
                    ? [{ value: v[f.key], label: `Limit ${v[f.key]}` }]
                    : []),
                ]}
                onChange={(id) => putKey(f.key, id ?? '')}
              />
            ) : f.kind === 'bool' ? (
              <Checkbox
                key={f.key}
                disabled={disabled}
                checked={!!v[f.key]}
                onChange={(e) => putKey(f.key, e.target.checked)}
              >
                {f.label}
              </Checkbox>
            ) : f.kind === 'num' ? (
              <InputNumber
                key={f.key}
                style={{ width: '100%' }}
                min={0}
                prefix="₹"
                placeholder={f.label}
                disabled={disabled}
                value={
                  v[f.key] === '' || v[f.key] === undefined
                    ? null
                    : Number(v[f.key])
                }
                {...money}
                onChange={(n) => putKey(f.key, n === null ? '' : String(n))}
              />
            ) : (
              <Input
                key={f.key}
                placeholder={f.label}
                disabled={disabled}
                value={v[f.key] || ''}
                onChange={(e) => putKey(f.key, e.target.value)}
              />
            ),
          )}
        </Space>
      );
    }
    if (q.type === 'employee-details') {
      const rows: any[] =
        Array.isArray(a?.answerText) && a?.answerText.length
          ? a.answerText
          : [{ occupancy: '' }];
      const putRow = (i: number, k: string, x: any) =>
        put({
          answerId: null,
          answerText: rows.map((r, j) => (j === i ? { ...r, [k]: x } : r)),
        });
      return (
        <Space direction="vertical" style={{ width: '100%' }}>
          {rows.map((r, i) => (
            <Space
              key={i}
              direction="vertical"
              style={{
                width: '100%',
                padding: 8,
                border: '1px solid #eee',
                borderRadius: 8,
              }}
            >
              <Input
                placeholder="Occupancy"
                disabled={disabled}
                value={r.occupancy || ''}
                onChange={(e) => putRow(i, 'occupancy', e.target.value)}
              />
              {SKILLS.map((s) => (
                <Space key={s.key}>
                  <span style={{ width: 96, display: 'inline-block' }}>
                    {s.label}
                  </span>
                  <InputNumber
                    min={0}
                    placeholder="Workers"
                    disabled={disabled}
                    value={r[s.key]?.numberOfWorkers ?? null}
                    onChange={(n) =>
                      putRow(i, s.key, {
                        ...(r[s.key] || {}),
                        numberOfWorkers: n === null ? '' : String(n),
                      })
                    }
                  />
                  <InputNumber
                    min={0}
                    prefix="₹"
                    placeholder="Monthly salary"
                    disabled={disabled}
                    value={r[s.key]?.monthlySalary ?? null}
                    onChange={(n) =>
                      putRow(i, s.key, {
                        ...(r[s.key] || {}),
                        monthlySalary: n === null ? '' : String(n),
                      })
                    }
                  />
                </Space>
              ))}
            </Space>
          ))}
          <Button
            size="small"
            disabled={disabled}
            onClick={() =>
              put({ answerId: null, answerText: [...rows, { occupancy: '' }] })
            }
          >
            Add occupancy
          </Button>
        </Space>
      );
    }
    if (q.type === 'text-area')
      return (
        <FieldTextarea
          minRows={3}
          maxLength={4000}
          disabled={disabled}
          value={a?.answerText || ''}
          onChange={(val) =>
            put(
              val
                ? { answerId: null, answerText: val }
                : null,
            )
          }
        />
      );
    // text, and any type BimaSetu does not draw yet: the words as typed
    return (
      <Input
        disabled={disabled}
        value={a?.answerText ?? ''}
        prefix={q.prefix || undefined}
        onChange={(e) =>
          put(
            e.target.value
              ? { answerId: null, answerText: e.target.value }
              : null,
          )
        }
      />
    );
  };

  const label = (q: BkQuestion, need: boolean) => (
    <div className="mb-1.5 flex items-center gap-1">
      <span className="text-sm font-medium text-neutral-800">{q.label}</span>
      {need && <span className="text-error-500 text-sm">*</span>}
    </div>
  );

  const save = async () => {
    setTried(true);
    setSaving(true);
    setError(null);
    try {
      const res = isL2
        ? await lineService.saveL2(line.id, { answers, version: line.version })
        : await lineService.saveL1(line.id, {
            answers,
            extra: extraNeeded ? extra : undefined,
            version: line.version,
          });
      onSaved(res);
    } catch (e: any) {
      setError(e?.message || 'Could not save the answers to BK');
    } finally {
      setSaving(false);
    }
  };

  let lastSection: string | number | null | undefined;
  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={760}
      title={
        isL2 ? (
          <div className="flex flex-col gap-3">
            <div>L2 Questions</div>
            <div className="flex items-center gap-2">
              <Chip tone="amber">
                <User size={12} aria-hidden />
                {line.accountName}
              </Chip>
              <span className="text-sm font-normal text-neutral-500">
                {l2Info?.insurerName || line.selectedInsurerName || 'Insurer'} · {data?.productName || line.product}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div>Requirement</div>
            <div className="flex items-center gap-2">
              <Chip tone="amber">
                <User size={12} aria-hidden />
                {line.accountName}
              </Chip>
              <span className="text-sm font-normal text-neutral-500">
                {data?.productName || line.product}
              </span>
            </div>
          </div>
        )
      }
      footer={
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            {data && !loading && (
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-1 w-[240px] overflow-hidden rounded-full bg-side-cta/8"
                >
                  <span
                    className="block h-full rounded-full bg-side-cta"
                    style={{
                      width: `${required ? Math.round(((required - left.length) / required) * 100) : 0}%`,
                    }}
                  />
                </span>
                <span className="text-[10px] font-medium leading-none text-side-cta">
                  {required ? Math.round(((required - left.length) / required) * 100) : 0}%
                </span>
              </div>
            )}
            <span className="text-[12px] text-neutral-500">
              {left.length
                ? `${left.length} required ${left.length === 1 ? 'answer' : 'answers'} left · you can save and finish later`
                : 'Every required answer is in · saving completes it in BK'}
            </span>
          </div>
          <Space>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              type="primary"
              loading={saving}
              disabled={loading || !data || data.locked}
              onClick={save}
            >
              Save to BK
            </Button>
          </Space>
        </div>
      }
    >
      {loading && <Spin />}
      {error && (
        <Alert
          type="error"
          showIcon
          message={error}
          style={{ marginBottom: 12 }}
        />
      )}
      {data?.locked && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={
            isL2
              ? 'The L2 answers are locked once the payment is in.'
              : 'The requirement is locked once the QCR has gone to the client.'
          }
        />
      )}
      {isL2 && l2Info?.status === 'NO_QUOTE' && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message={`BK says these answers rule ${l2Info.insurerName || 'the insurer'} out. Correct an answer if it was wrong, or change the insurer.`}
        />
      )}
      {data && !loading && (
        <>
          {data.form && (
            <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
              BK {level} form {data.form.id}
              {data.form.completed ? ' · complete' : ' · not complete'}
            </Typography.Paragraph>
          )}
          <div className="grid grid-cols-2 gap-x-6">
            {shown.map(({ q, depth }) => {
              const header =
                depth === 0 && (q.sectionTitle || q.section) !== lastSection
                  ? q.sectionTitle || null
                  : null;
              if (depth === 0) lastSection = q.sectionTitle || q.section;
              const need = !q.optional && q.type !== 'file';
              const bad = tried && need && !answered(answers[q.id]);
              // Complex / multi-row fields span both columns
              const wide =
                depth > 0 ||
                CHIPS.has(q.type || '') ||
                q.type === 'file' ||
                q.type === 'text-area' ||
                q.type === 'employee-details' ||
                q.type === 'fire-building' ||
                !!BLOCKS[q.type || ''] ||
                isCounts(q) ||
                q.optionType === 'category';
              return (
                <React.Fragment key={q.id}>
                  {header && (
                    <div className="col-span-2">
                      <Typography.Title level={5} style={{ marginTop: 16 }}>
                        {header}
                      </Typography.Title>
                    </div>
                  )}
                  <div
                    className={wide ? 'col-span-2' : 'col-span-1'}
                    style={{ marginLeft: depth * 16, marginBottom: 14 }}
                  >
                    {label(q, need)}
                    <div className="relative">
                      {field(q, get(q), (a) => set(q, a))}
                      {q.toolTip && !CHIPS.has(q.type || '') && !CHOICE.has(q.type || '') && q.schema !== 'mx_fire_pincode' && (
                        <Tooltip title={q.toolTip}>
                          <span className="absolute right-8 top-[11px] cursor-help select-none text-[11px] text-neutral-400">ⓘ</span>
                        </Tooltip>
                      )}
                    </div>
                    {bad && (
                      <Typography.Text type="danger" style={{ fontSize: 12 }}>
                        {isL2 ? 'Answer this to complete the L2 questions' : 'Answer this to complete the requirement'}
                      </Typography.Text>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          {extraNeeded && data.extra && (
            <>
              <Divider />
              <Typography.Title level={5}>{data.extra.title}</Typography.Title>
              <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
                BK's website asks this when there is no{' '}
                {data.extra.kind === 'MLOP' ? 'Machinery Breakdown' : 'Fire'}{' '}
                policy in place.
              </Typography.Paragraph>
              {data.extra.sections.map((qs, i) =>
                qs.map((q) => (
                  <div key={`${i}-${q.id}`} style={{ marginBottom: 14 }}>
                    {label(q, false)}
                    {field(q, extra[i + 1]?.[q.id] || null, (a) =>
                      setExtraAnswer(i + 1, q, a),
                    )}
                  </div>
                )),
              )}
            </>
          )}
        </>
      )}
    </Modal>
  );
}
