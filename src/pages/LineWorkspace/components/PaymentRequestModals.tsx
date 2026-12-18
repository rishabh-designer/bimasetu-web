import { Alert, Checkbox, Form, FormInstance, Input, InputNumber, Modal, Select, Upload } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { AttachFiles, filesPayload, QueryFileList } from '../../../components/QueryFiles';
import Button from '../../../components/Button';
import lineService from '../../../services/lines';
import { CommandResult, LineWorkspace } from '../../../services/types';
import { inr } from '../../../utils/format';
import InsurerBranchSelect from './InsurerBranchSelect';
import { FieldTextarea } from '../../../components/FieldInput';

type Run = (fn: () => Promise<CommandResult>, success: string) => Promise<CommandResult | undefined | null | void>;

const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX = 10 * 1024 * 1024;

export const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** What a payment request is raised with (Raise payment request, and Switch to Ops). */
export function paymentRequestBody(v: any) {
  return {
    mode: v.mode,
    amount: v.amount,
    businessName: String(v.businessName || '').trim(),
    email: String(v.email || '').trim(),
    phone: String(v.phone || '').trim(),
    branch: String(v.branch || '').trim(),
    branchVaatunId: v.branchVaatunId || null,
    combineLineIds: v.combineLineIds || [],
  };
}

/**
 * The request's fields (flow chart, Raise payment request): business name as on the PAN, the client's email and phone,
 * the payment mode, the amount (the premium with GST) and the insurer branch; combine with the account's other
 * opportunities at Purchase Requested for the same insurer, so the client pays once.
 */
export function PaymentRequestFields({
  line,
  form,
  combine,
}: {
  line: LineWorkspace;
  form: FormInstance;
  combine: boolean;
}) {
  const pd = line.paymentDesk;
  const combined: number[] = Form.useWatch('combineLineIds', form) || [];
  const mode = Form.useWatch('mode', form);
  const branchId: number | null = Form.useWatch('branchVaatunId', form) || null;
  const branchText: string = Form.useWatch('branch', form) || '';
  const total =
    Number(pd?.defaults.amount || 0) +
    (pd?.combinable || [])
      .filter((c) => combined.includes(c.id))
      .reduce((s, c) => s + Number(c.total || 0), 0);
  useEffect(() => {
    if (total) form.setFieldValue('amount', Math.round(total * 100) / 100);
  }, [total, form]);
  if (!pd) return null;
  return (
    <>
      <Form.Item name="mode" label="Payment mode" rules={[{ required: true, message: 'Pick the payment mode' }]}>
        <Select placeholder="Choose…" options={pd.modes} />
      </Form.Item>
      {mode === 'CHEQUE' && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message="A cheque does not go to Payment Ops. Record the payment with the proof when it clears."
        />
      )}
      {combine && pd.combinable.length > 0 && (
        <Form.Item
          name="combineLineIds"
          label="Combine with this account's other opportunities (same insurer)"
          extra="The client pays one amount for all of them."
        >
          <Checkbox.Group
            className="flex flex-col gap-1"
            options={pd.combinable.map((c) => ({
              value: c.id,
              label: `${c.code} · ${c.product}${c.total ? ` · ${inr(c.total)}` : ''}`,
            }))}
          />
        </Form.Item>
      )}
      <Form.Item
        name="amount"
        label="Amount (premium with GST)"
        rules={[{ required: true, message: 'Enter the amount' }]}
      >
        <InputNumber className="w-full" min={1} prefix="₹" />
      </Form.Item>
      <Form.Item
        name="businessName"
        label="Business name (as on the PAN)"
        rules={[{ required: true, whitespace: true, message: 'Enter the business name' }]}
      >
        <Input maxLength={200} />
      </Form.Item>
      <div className="grid grid-cols-2 gap-3">
        <Form.Item
          name="email"
          label="Client email"
          rules={[{ required: true, type: 'email', message: 'Enter the client email' }]}
        >
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="phone" label="Client phone">
          <Input maxLength={20} />
        </Form.Item>
      </div>
      {/* QA: the insurer's branches as BK-admin maps them (synced from Vaatun) */}
      <Form.Item name="branch" hidden>
        <Input />
      </Form.Item>
      <Form.Item
        label="Insurer branch"
        extra={
          !branchId && branchText ? `Typed earlier: ${branchText} - pick it from the list to keep it with BK's branch.` : undefined
        }
      >
        <InsurerBranchSelect
          lineId={line.id}
          insurerId={line.selectedInsurerId}
          value={branchId}
          onChange={(b) =>
            form.setFieldsValue({ branch: b.branch || branchText || '', branchVaatunId: b.vaatunBranchId || null })
          }
        />
      </Form.Item>
      <Form.Item name="branchVaatunId" hidden>
        <Input />
      </Form.Item>
      <div className="text-xs text-neutral-500">
        The PAN card and GST certificate go with the request from the account&apos;s KYC.
      </div>
    </>
  );
}

export function useRequestForm(line: LineWorkspace, open: boolean) {
  const [form] = Form.useForm();
  useEffect(() => {
    if (open) {
      const d = line.paymentDesk?.defaults;
      form.resetFields();
      form.setFieldsValue({
        businessName: d?.businessName,
        email: d?.email,
        phone: d?.phone,
        amount: d?.amount || undefined,
        branch: d?.branch,
        branchVaatunId: d?.branchVaatunId || null,
        combineLineIds: [],
      });
    }
  }, [open, form, line.paymentDesk]);
  return form;
}

/** Raise payment request → Send to Payment Ops (stage 10, route 1). */
export function RaisePaymentModal({
  line,
  open,
  busy,
  onClose,
  run,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  run: Run;
}) {
  const form = useRequestForm(line, open);
  const submit = async () => {
    const v = await form.validateFields();
    const res = await run(
      () => lineService.paymentRequest(line.id, '', { ...paymentRequestBody(v), version: line.version }),
      v.mode === 'CHEQUE' ? 'Cheque payment noted' : 'Payment request sent to Payment Ops',
    );
    if (res) onClose();
  };
  return (
    <Modal
      open={open}
      title="Raise Payment Request"
      maskClosable={false}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={submit}>
            Send to Payment Ops
          </Button>
        </div>
      }
    >
      <p className="mt-0 text-sm text-neutral-600">
        Payment Ops sends the client the payment details for {line.selectedInsurerName || 'the insurer'}; the
        opportunity then moves to Payment Details Shared.
      </p>
      <Form form={form} layout="vertical">
        <PaymentRequestFields line={line} form={form} combine />
      </Form>
    </Modal>
  );
}

/** Answer Payment Ops: one answer covers every opportunity on the request. */
export function ReplyPaymentQueryModal({
  line,
  open,
  busy,
  onClose,
  run,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  run: Run;
}) {
  const [reply, setReply] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  useEffect(() => {
    if (open) {
      setReply('');
      setFiles([]);
    }
  }, [open]);
  const req = line.paymentDesk?.request;
  return (
    <Modal
      open={open}
      title={`Answer Payment Ops · ${req?.code || ''}`}
      onCancel={onClose}
      okText="Send answer"
      okButtonProps={{ disabled: !reply.trim() && !files.length }}
      confirmLoading={busy}
      onOk={async () => {
        const payload = await filesPayload(files);
        const res = await run(
          () => lineService.paymentRequest(line.id, 'reply', { reply, files: payload, version: line.version }),
          'Answer sent to Payment Ops',
        );
        if (res) onClose();
      }}
    >
      {req?.query && (
        <Alert
          className="mb-3"
          type="warning"
          showIcon
          message={req.query.question}
          description={
            <>
              Asked by {req.query.askedByName}
              <QueryFileList lineId={line.id} query={`PAY-${req.id}`} side="question" files={req.query.questionFiles} />
            </>
          }
        />
      )}
      <FieldTextarea
        minRows={4}
        maxLength={1000}
        placeholder="Your answer"
        value={reply}
        onChange={(v) => setReply(v)}
      />
      <AttachFiles files={files} onChange={setFiles} />
    </Modal>
  );
}

/**
 * Record payment on a request: the client's proof, the amount and the reference. One proof covers every opportunity
 * on the request; each moves to Payment Completed and the RM takes it over.
 */
export function ConfirmPaymentModal({
  line,
  open,
  busy,
  onClose,
  run,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  run: Run;
}) {
  const [form] = Form.useForm();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const req = line.paymentDesk?.request;
  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({ amount: req?.amount });
      setFile(null);
      setFileError(null);
    }
  }, [open, form, req?.amount]);
  const submit = async () => {
    const v = await form.validateFields();
    if (!file) {
      setFileError('Attach the payment proof');
      return;
    }
    const data = await readBase64(file);
    const res = await run(
      () =>
        lineService.paymentRequest(line.id, 'confirm', {
          reference: String(v.reference).trim(),
          amount: v.amount,
          fileName: file.name,
          contentType: file.type,
          data,
          version: line.version,
        }),
      'Payment recorded',
    );
    if (res) onClose();
  };
  return (
    <Modal
      open={open}
      title={`Record Payment · ${req?.code || ''}`}
      maskClosable={false}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={submit}>
            Record payment
          </Button>
        </div>
      }
    >
      {req && req.lines.length > 1 && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={`One payment for ${req.lines.map((l) => l.code).join(', ')}`}
          description="Each opportunity is marked paid with its own premium with GST."
        />
      )}
      <Upload.Dragger
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        maxCount={1}
        beforeUpload={(f) => {
          if (!TYPES.includes(f.type)) setFileError('A PDF, PNG, JPG or WEBP');
          else if (f.size > MAX) setFileError('Up to 10 MB');
          else {
            setFile(f);
            setFileError(null);
          }
          return false;
        }}
        onRemove={() => setFile(null)}
        fileList={file ? [{ uid: '1', name: file.name, status: 'done' as const }] : []}
      >
        <p className="ant-upload-drag-icon m-0">
          <InboxOutlined />
        </p>
        <p className="m-0 text-sm">Payment proof · screenshot or PDF, up to 10 MB</p>
      </Upload.Dragger>
      {fileError && <div className="mt-1 text-xs text-error-600">{fileError}</div>}
      <Form form={form} layout="vertical" className="mt-4">
        <Form.Item
          name="amount"
          label="Amount paid (premium with GST)"
          rules={[{ required: true, message: 'Enter the amount paid' }]}
        >
          <InputNumber className="w-full" min={1} prefix="₹" />
        </Form.Item>
        <Form.Item
          name="reference"
          label="Transaction reference / UTR (or cheque number)"
          rules={[{ required: true, whitespace: true, message: 'Enter the reference' }]}
        >
          <Input maxLength={80} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
