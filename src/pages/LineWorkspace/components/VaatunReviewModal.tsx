import { DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Checkbox,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Tag,
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '../../../components/Button';
import VaatunIndustrySelect from '../../../components/VaatunIndustrySelect';
import lineService from '../../../services/lines';
import mastersService from '../../../services/masters';
import { CommandResult, VaatunReview, VaatunValues } from '../../../services/types';
import { errorMessage, fmtDate, inr, toTitleCase } from '../../../utils/format';
import { toast } from '../../../components/Toast';

type Run = (fn: () => Promise<CommandResult>, success: string) => Promise<CommandResult | undefined | null | void>;

/**
 * desk: the Post-payment desk approves the uploaded copy (BK, the client's email, Policy Copy Sent, then Vaatun).
 * portal: the owner RM sends the copy kept at Record payment (the same, from Payment Completed).
 * insurerApi: the copy came from the insurer's API (already with the client): only Vaatun is left.
 * fix: a sync that stopped before its policy was made in Vaatun: correct the values and run it again.
 */
export type ReviewMode = 'desk' | 'portal' | 'insurerApi' | 'fix';

const READING = ['WAITING_COPY', 'SENDING', 'QUEUED', 'PROCESSING'];
const POLL_MS = 5000;

const AI_LABEL: Record<string, { tone: string; text: string }> = {
  NOT_SENT: { tone: 'default', text: 'Not sent to AI Entry' },
  WAITING_COPY: { tone: 'processing', text: 'Waiting for the copy' },
  SENDING: { tone: 'processing', text: 'Sending to AI Entry' },
  QUEUED: { tone: 'processing', text: 'AI Entry is reading' },
  PROCESSING: { tone: 'processing', text: 'AI Entry is reading' },
  READY: { tone: 'success', text: 'Read by AI Entry' },
  FAILED: { tone: 'error', text: 'AI Entry could not read it' },
  ERROR: { tone: 'error', text: 'Not sent: Vaatun did not answer' },
};

const MISSING_LABEL: Record<string, string> = {
  policyNumber: 'Policy number',
  startDate: 'Start date',
  endDate: 'End date',
  insuredName: 'Insured name',
  productType: 'Vaatun product',
  insurerBranchId: 'Insurer branch',
  pincode: 'Pincode',
  industry: 'Industry',
  components: 'Covers',
  instalments: 'Instalments',
};

const toDay = (d?: string | null) => (d ? dayjs(d) : undefined);
const fromDay = (d?: Dayjs | null) => (d ? d.format('YYYY-MM-DD') : null);

/** The review's values as the form holds them (dates as dayjs). */
function toForm(v: VaatunValues) {
  return {
    ...v,
    startDate: toDay(v.startDate),
    endDate: toDay(v.endDate),
    components: (v.components || []).map((c) => ({ ...c, expiryDate: toDay(c.expiryDate) })),
    instalments: (v.instalments || []).map((i) => ({
      ...i,
      dueDate: toDay(i.dueDate),
      paymentDate: toDay(i.paymentDate || null),
    })),
  };
}

function fromForm(f: any): VaatunValues {
  return {
    policyNumber: String(f.policyNumber || '').trim() || null,
    startDate: fromDay(f.startDate),
    endDate: fromDay(f.endDate),
    insuredName: String(f.insuredName || '').trim() || null,
    isHypothecated: !!f.isHypothecated,
    productType: f.productType || null,
    insurerBranchId: f.insurerBranchId ? Number(f.insurerBranchId) : null,
    pincode: String(f.pincode || '').trim() || null,
    industry: f.industry || null,
    components: (f.components || []).map((c: any) => ({
      name: String(c?.name || '').trim(),
      sumInsured: c?.sumInsured ?? null,
      expiryDate: fromDay(c?.expiryDate),
    })),
    instalments: (f.instalments || []).map((i: any) => ({
      dueDate: fromDay(i?.dueDate),
      paymentDate: fromDay(i?.paymentDate),
      paymentMode: i?.paymentMode || null,
      groups: (i?.groups || []).map((g: any) => ({
        componentNames: g?.componentNames || [],
        netPremium: g?.netPremium ?? null,
        taxAmount: g?.taxAmount ?? null,
      })),
    })),
  };
}

/**
 * The review of a policy copy: what Vaatun's AI Entry read from it beside what BimaSetu has, editable, with what is
 * still missing marked. Approval sends the values on: BK and the client (desk, portal), and Vaatun's Draft policy.
 * When nothing goes to Vaatun (no Vaatun key, e.g. a laptop, or Send policies to Vaatun off), only the policy number and dates are asked.
 */
export default function VaatunReviewModal({
  lineId,
  version,
  mode,
  open,
  busy,
  onClose,
  run,
  onDone,
  emailClient,
}: {
  lineId: number;
  version?: number;
  mode: ReviewMode;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  run: Run;
  onDone?: () => void;
  /** portal: whether the client gets the copy by email (Record payment's choice) */
  emailClient?: boolean;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [review, setReview] = useState<VaatunReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null | undefined>(undefined);
  const [productTypes, setProductTypes] = useState<{ id: number; name: string; active: boolean }[]>([]);
  const filled = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(false);

  // filled: the form holds the values of a finished read (or the reviewer has typed); readDone: a read finished after
  // the reviewer started typing, so its values wait for "Use what AI Entry read"
  const [readDone, setReadDone] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await lineService.vaatun(lineId);
      if (!alive.current) return;
      setReview(r);
      setError(null);
      const reading = !!r.sync && READING.includes(r.sync.aiStatus);
      if (r.values && !filled.current) {
        if (!reading && form.isFieldsTouched()) {
          setReadDone(true);
        } else if (!reading || !form.isFieldsTouched()) {
          form.setFieldsValue(toForm(r.values));
        }
        filled.current = !reading;
      }
      if (reading) timer.current = setTimeout(load, POLL_MS);
    } catch (e) {
      if (alive.current) setError(errorMessage(e));
    }
  }, [lineId, form]);

  useEffect(() => {
    if (!open) return undefined;
    alive.current = true;
    filled.current = false;
    setReadDone(false);
    setReview(null);
    setError(null);
    setLink(undefined);
    form.resetFields();
    load();
    (mode === 'insurerApi' || mode === 'fix'
      ? lineService.policy(lineId, true).then((r) => r.policy?.copyLink || null)
      : lineService.policyCopyLink(lineId).then((r) => r.link)
    )
      .then(setLink)
      .catch(() => setLink(null));
    mastersService
      .vaatunProductTypes()
      .then(setProductTypes)
      .catch(() => setProductTypes([]));
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [open, lineId, mode, form, load]);

  // no Vaatun product mapped to BimaSetu's product: take the one AI Entry matched the copy to
  const readTypeId = review?.read?.productTypeId;
  useEffect(() => {
    if (!review || !readTypeId || !productTypes.length || form.getFieldValue('productType')) return;
    const hit = productTypes.find((p) => p.id === readTypeId);
    if (hit) form.setFieldsValue({ productType: hit.name });
  }, [review, readTypeId, productTypes, form]);

  const sync = review?.sync || null;
  const toVaatun = !!review?.enabled && !!sync && (sync.status === 'REVIEW' || (mode === 'fix' && sync.canFix));
  const reading = !!sync && READING.includes(sync.aiStatus);
  const corporate = review?.account?.accountType === 'CORPORATE';
  const components: string[] = (Form.useWatch('components', form) || [])
    .map((c: any) => String(c?.name || '').trim())
    .filter(Boolean);

  const takeRead = () => {
    if (review?.values) {
      form.setFieldsValue(toForm(review.values));
      setReadDone(false);
    }
  };

  const reread = async () => {
    const res = await run(() => lineService.vaatunReread(lineId), 'Sent to AI Entry again');
    if (res) {
      filled.current = false;
      form.resetFields();
      load();
    }
  };

  const submit = async () => {
    await form.validateFields();
    // every value the form holds, also those it does not show (an instalment's payment mode)
    const values = fromForm(form.getFieldsValue(true));
    let res: CommandResult | undefined | null | void;
    if (mode === 'desk') {
      res = await run(
        () => lineService.approvePolicyCopy(lineId, values, version),
        toVaatun
          ? 'Approved · the client has the copy - Policy Copy Sent · going to Vaatun'
          : 'Approved · the client has the copy - Policy Copy Sent',
      );
    } else if (mode === 'portal') {
      res = await run(
        () => lineService.sendPolicyCopy(lineId, values, version),
        emailClient === false ? 'Policy created, the copy not emailed - Policy Copy Sent' : 'Policy copy sent - Policy Copy Sent',
      );
    } else if (mode === 'insurerApi') {
      res = await run(() => lineService.vaatunApprove(lineId, values), 'Approved · going to Vaatun as a Draft policy');
    } else {
      res = await run(() => lineService.vaatunFix(lineId, values), 'Corrected · sent to Vaatun again');
    }
    if (res) {
      if ((res as CommandResult).warning) toast.warning((res as CommandResult).warning, 8000);
      onDone?.();
      onClose();
    }
  };

  const title =
    mode === 'desk'
      ? 'Review the policy copy'
      : mode === 'portal'
        ? 'Review and send the policy copy'
        : mode === 'insurerApi'
          ? 'Review the policy for Vaatun'
          : 'Correct the values for Vaatun';
  const okText =
    mode === 'desk' ? 'Approve and send' : mode === 'portal' ? 'Send the policy copy' : mode === 'insurerApi' ? 'Approve for Vaatun' : 'Save and send again';
  const missing = (review?.missing || []).filter((m) => toVaatun || ['policyNumber', 'startDate', 'endDate'].includes(m));

  return (
    <Modal
      open={open}
      maskClosable={false}
      onCancel={onClose}
      title={title}
      width={920}
      destroyOnHidden
      footer={
        <div className="flex items-center justify-between gap-2">
          <div>
            {toVaatun && sync?.status === 'REVIEW' && !reading && (
              <Button variant="secondary-neutral" onClick={reread} loading={busy}>
                <ReloadOutlined /> Read again
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary-neutral" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={busy} onClick={submit} disabled={!review || (mode === 'fix' && !sync?.canFix)}>
              {okText}
            </Button>
          </div>
        </div>
      }
    >
      {error && <Alert type="error" showIcon message={error} className="mb-3" />}
      {!review && !error && <Skeleton active />}
      {review && (
        <>
          <Descriptions column={2} size="small" bordered className="mb-3">
            <Descriptions.Item label="Policy copy">
              {link === undefined ? (
                'Loading…'
              ) : link ? (
                <a href={link} target="_blank" rel="noreferrer" className="text-primary-400">
                  Open {sync?.fileName || 'the copy'}
                </a>
              ) : (
                <span className="text-neutral-500">Not available to open here</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="AI Entry">
              {sync ? (
                <span>
                  <Tag color={AI_LABEL[sync.aiStatus]?.tone}>{AI_LABEL[sync.aiStatus]?.text || sync.aiStatus}</Tag>
                  {reading && <span className="text-xs text-neutral-500">checking every few seconds</span>}
                </span>
              ) : (
                'No copy for Vaatun'
              )}
            </Descriptions.Item>
            {review.bimasetu && (
              <>
                <Descriptions.Item label="Product · insurer">
                  {review.bimasetu.productName} · {review.bimasetu.insurerName || '-'}
                  {review.bimasetu.insurerBranch ? ` (${review.bimasetu.insurerBranch})` : ''}
                </Descriptions.Item>
                <Descriptions.Item label="Premium in BimaSetu">
                  {review.bimasetu.netPremium ? `${inr(review.bimasetu.netPremium)}${review.bimasetu.tax != null ? ` + GST ${inr(review.bimasetu.tax)}` : ' excl. GST'}` : '-'}
                  {review.bimasetu.sumInsured ? ` · SI ${inr(review.bimasetu.sumInsured)}` : ''}
                </Descriptions.Item>
              </>
            )}
            {toVaatun && review.account && (
              <Descriptions.Item label="Vaatun account" span={2}>
                {review.account.isNew ? (
                  <span>
                    <Tag color="blue">New in Vaatun</Tag>
                    {toTitleCase(review.account.name)} · {review.account.accountType === 'CORPORATE' ? 'Corporate' : 'Retail'} · PAN{' '}
                    {review.account.pan || '-'}
                    {review.account.gstin ? ` · GSTIN ${review.account.gstin}` : ''}. Created on approval, with the KYC files.
                  </span>
                ) : (
                  <span>
                    <Tag color="green">In Vaatun</Tag>
                    {toTitleCase(review.account.name)}
                    {review.account.gstinOnAccount === false
                      ? ` · the GSTIN ${review.account.gstin} is added to it on approval`
                      : ''}
                  </span>
                )}
                {review.account.matches && review.account.matches > 1 ? (
                  <div className="mt-1 text-xs text-error-600">
                    Vaatun has {review.account.matches} accounts on this PAN: ops picks the right one before the policy is made.
                  </div>
                ) : null}
              </Descriptions.Item>
            )}
          </Descriptions>

          {!review.enabled && (
            <Alert
              className="mb-3"
              type="info"
              showIcon
              message={`${review.offReason || 'Nothing is sent to Vaatun here'}: check the policy number and dates for BK.`}
            />
          )}
          {sync && (sync.aiStatus === 'FAILED' || sync.aiStatus === 'ERROR') && toVaatun && (
            <Alert
              className="mb-3"
              type="warning"
              showIcon
              message="AI Entry could not read this copy: enter the details by hand."
              description={sync.failureMessage || undefined}
            />
          )}
          {reading && toVaatun && (
            <Alert
              className="mb-3"
              type="info"
              showIcon
              message="AI Entry is reading the copy. The details fill in when it is done; you can also enter them now."
            />
          )}
          {readDone && toVaatun && (
            <Alert
              className="mb-3"
              type="success"
              showIcon
              message="AI Entry has read the copy since you started typing."
              action={
                <Button variant="secondary-neutral" onClick={takeRead}>
                  Use what AI Entry read
                </Button>
              }
            />
          )}
          {mode === 'fix' && sync?.lastError && (
            <Alert className="mb-3" type="error" showIcon message="Vaatun stopped" description={sync.lastError} />
          )}
          {missing.length > 0 && (
            <Alert
              className="mb-3"
              type="warning"
              showIcon
              message={`To fill in: ${missing.map((m) => MISSING_LABEL[m] || m).join(', ')}`}
            />
          )}

          <Form form={form} layout="vertical" requiredMark={false}>
            <div className="grid grid-cols-3 gap-3">
              <Form.Item
                name="policyNumber"
                label="Insurer policy number"
                extra={review.read?.policyNumber && review.bimasetu?.policyNumber && review.read.policyNumber !== review.bimasetu.policyNumber
                  ? `BimaSetu has ${review.bimasetu.policyNumber}`
                  : undefined}
                rules={[{ required: true, whitespace: true, message: 'The policy number on the copy' }]}
              >
                <Input maxLength={80} />
              </Form.Item>
              <Form.Item name="startDate" label="Start date" rules={[{ required: true, message: 'The start date' }]}>
                <DatePicker className="w-full" format="DD MMM YYYY" />
              </Form.Item>
              <Form.Item
                name="endDate"
                label="End date"
                dependencies={['startDate']}
                rules={[
                  { required: true, message: 'The end date' },
                  ({ getFieldValue }) => ({
                    validator: (_, v) =>
                      !v || !getFieldValue('startDate') || v.isAfter(getFieldValue('startDate'))
                        ? Promise.resolve()
                        : Promise.reject(new Error('After the start date')),
                  }),
                ]}
              >
                <DatePicker className="w-full" format="DD MMM YYYY" />
              </Form.Item>
            </div>

            {toVaatun && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <Form.Item
                    name="insuredName"
                    label="Insured name"
                    className="col-span-2"
                    rules={[{ required: true, whitespace: true, message: 'The insured name' }]}
                  >
                    <Input maxLength={200} />
                  </Form.Item>
                  <Form.Item name="isHypothecated" label="Hypothecated" valuePropName="checked">
                    <Checkbox>Bank interest on the policy</Checkbox>
                  </Form.Item>
                  <Form.Item
                    name="productType"
                    label="Vaatun product"
                    rules={[{ required: true, message: 'The Vaatun product' }]}
                  >
                    <Select
                      showSearch
                      optionFilterProp="label"
                      options={productTypes.filter((p) => p.active).map((p) => ({ value: p.name, label: p.name }))}
                    />
                  </Form.Item>
                  <Form.Item
                    name="insurerBranchId"
                    label="Vaatun insurer branch id"
                    extra={review.bimasetu?.insurerBranch || undefined}
                    rules={[{ required: true, message: "The insurer branch's Vaatun id" }]}
                  >
                    <InputNumber className="w-full" min={1} precision={0} />
                  </Form.Item>
                  <Form.Item
                    name="pincode"
                    label="Client's pincode"
                    rules={[
                      { required: true, message: 'The pincode' },
                      { pattern: /^[1-9]\d{5}$/, message: '6 digits' },
                    ]}
                  >
                    <Input maxLength={6} inputMode="numeric" />
                  </Form.Item>
                  {corporate && (
                    <Form.Item
                      name="industry"
                      label="Client's industry"
                      className="col-span-3"
                      rules={[{ required: true, message: 'The industry' }]}
                    >
                      <VaatunIndustrySelect />
                    </Form.Item>
                  )}
                </div>

                <div className="mb-1 mt-2 text-sm font-semibold">Covers</div>
                <Form.List name="components">
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((f) => (
                        <div key={f.key} className="grid grid-cols-[2fr_1fr_1fr_auto] items-start gap-2">
                          <Form.Item name={[f.name, 'name']} rules={[{ required: true, whitespace: true, message: 'The cover' }]}>
                            <Input placeholder="e.g. CORE_COVERAGES" maxLength={120} />
                          </Form.Item>
                          <Form.Item name={[f.name, 'sumInsured']} rules={[{ required: true, message: 'Sum insured' }]}>
                            <InputNumber className="w-full" min={0} placeholder="Sum insured" />
                          </Form.Item>
                          <Form.Item name={[f.name, 'expiryDate']} rules={[{ required: true, message: 'Expiry' }]}>
                            <DatePicker className="w-full" format="DD MMM YYYY" placeholder="Expiry" />
                          </Form.Item>
                          <Button variant="secondary-neutral" onClick={() => remove(f.name)} disabled={fields.length < 2}>
                            <DeleteOutlined />
                          </Button>
                        </div>
                      ))}
                      <Button
                        variant="secondary-neutral"
                        onClick={() => add({ name: '', sumInsured: null, expiryDate: form.getFieldValue('endDate') })}
                      >
                        <PlusOutlined /> Add a cover
                      </Button>
                    </>
                  )}
                </Form.List>

                <div className="mb-1 mt-4 text-sm font-semibold">Instalments</div>
                <Form.List name="instalments">
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((f, n) => (
                        <div key={f.key} className="mb-3 rounded border border-solid border-neutral-100 p-3">
                          <div className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                            <Form.Item
                              name={[f.name, 'dueDate']}
                              label={`Instalment ${n + 1} · due`}
                              rules={[{ required: true, message: 'The due date' }]}
                            >
                              <DatePicker className="w-full" format="DD MMM YYYY" />
                            </Form.Item>
                            <Form.Item name={[f.name, 'paymentDate']} label="Paid on (if paid)">
                              <DatePicker className="w-full" format="DD MMM YYYY" />
                            </Form.Item>
                            <Button
                              variant="secondary-neutral"
                              className="mt-7"
                              onClick={() => remove(f.name)}
                              disabled={fields.length < 2}
                            >
                              <DeleteOutlined />
                            </Button>
                          </div>
                          <Form.List name={[f.name, 'groups']}>
                            {(groups, g) => (
                              <>
                                {groups.map((gf) => (
                                  <div key={gf.key} className="grid grid-cols-[2fr_1fr_1fr_auto] items-start gap-2">
                                    <Form.Item
                                      name={[gf.name, 'componentNames']}
                                      rules={[{ required: true, type: 'array', min: 1, message: 'Which covers' }]}
                                    >
                                      <Select
                                        mode="multiple"
                                        placeholder="Covers"
                                        options={components.map((c) => ({ value: c, label: c }))}
                                      />
                                    </Form.Item>
                                    <Form.Item name={[gf.name, 'netPremium']} rules={[{ required: true, message: 'Net premium' }]}>
                                      <InputNumber className="w-full" min={0} placeholder="Net premium" />
                                    </Form.Item>
                                    <Form.Item name={[gf.name, 'taxAmount']} rules={[{ required: true, message: 'Tax' }]}>
                                      <InputNumber className="w-full" min={0} placeholder="Tax" />
                                    </Form.Item>
                                    <Button
                                      variant="secondary-neutral"
                                      onClick={() => g.remove(gf.name)}
                                      disabled={groups.length < 2}
                                    >
                                      <DeleteOutlined />
                                    </Button>
                                  </div>
                                ))}
                                <Button
                                  variant="secondary-neutral"
                                  onClick={() => g.add({ componentNames: [], netPremium: null, taxAmount: null })}
                                >
                                  <PlusOutlined /> Split the premium by cover
                                </Button>
                              </>
                            )}
                          </Form.List>
                        </div>
                      ))}
                      <Button
                        variant="secondary-neutral"
                        onClick={() =>
                          add({ dueDate: undefined, groups: [{ componentNames: components, netPremium: null, taxAmount: null }] })
                        }
                      >
                        <PlusOutlined /> Add an instalment
                      </Button>
                    </>
                  )}
                </Form.List>

                {review.bimasetu && (
                  <div className="mt-4 text-xs text-neutral-500">
                    Goes to Vaatun as a {review.bimasetu.businessType} Draft policy
                    {review.bimasetu.businessType === 'Renewal' ? ` of Vaatun policy ${review.bimasetu.previousPolicyId}` : ''}, with
                    the copy attached; ops books it there.
                    {review.crediting?.names && (
                      <>
                        {' '}
                        Booked by {review.crediting.names.bookedBy || '-'}, under {review.crediting.names.bookedUnder || '-'},
                        business credit {review.crediting.names.businessCredit || '-'}.
                      </>
                    )}
                    {review.read?.startDate ? ` AI Entry read the start date as ${fmtDate(review.read.startDate)}.` : ''}
                  </div>
                )}
                {review.crediting?.error && (
                  <Alert className="mt-2" type="warning" showIcon message={review.crediting.error} />
                )}
              </>
            )}
          </Form>
          {mode === 'desk' && (
            <Alert
              className="mt-3"
              type="info"
              showIcon
              message="Approve and send puts the copy on the BK policy, where the client has it (BK emails the client), moves this to Policy Copy Sent and tells the RM."
            />
          )}
        </>
      )}
    </Modal>
  );
}
