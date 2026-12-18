import { Alert, App, DatePicker, Form, Input, InputNumber, Modal, Radio, Select, Upload } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import { useMasters } from '../../../context/AuthContext';
import lineService from '../../../services/lines';
import { CommandResult, LineWorkspace } from '../../../services/types';
import { inr } from '../../../utils/format';
import { readBase64 } from './PaymentRequestModals';
import { toast } from '../../../components/Toast';

type Run = (fn: () => Promise<CommandResult>, success: string) => Promise<CommandResult | undefined | null | void>;

const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX = 10 * 1024 * 1024;

/**
 * Record payment (flow chart, route 5 · insurer portal): the client paid on the insurer's own portal and the policy
 * copy came from there. The payment moves the opportunity to Payment Completed (the RM takes it over) and Vaatun's AI
 * Entry reads the copy; the RM then reviews what it read (Review and send), which creates the policy in BK with the
 * copy — BK emails the client unless told not to — and moves it to Policy Copy Sent.
 */
export default function PaymentModal({
  line,
  open,
  busy,
  onClose,
  onRecorded,
  run,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  /** the payment is recorded: the RM reviews the copy next */
  onRecorded?: () => void;
  run: Run;
}) {
  const { message } = App.useApp();
  const masters = useMasters();
  const [form] = Form.useForm();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  // QA: the client pays the premium with GST, so that is what is recorded (the API checks the same)
  const due = line.confirmedTotal || null;
  const insurerId = Form.useWatch('insurerId', form);
  const same = !insurerId || insurerId === line.selectedInsurerId;
  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({
        insurerId: line.selectedInsurerId || undefined,
        amount: due || undefined,
        paidOn: dayjs(),
        emailClient: true,
      });
      setFile(null);
      setFileError(null);
    }
  }, [open, form, due, line.selectedInsurerId]);

  const submit = async () => {
    const v = await form.validateFields();
    if (!file) {
      setFileError('Attach the policy copy from the portal');
      return;
    }
    const data = await readBase64(file);
    const res = await run(
      () =>
        lineService.recordPortalPayment(line.id, {
          insurerId: v.insurerId,
          amount: v.amount,
          paidOn: (v.paidOn as Dayjs).format('YYYY-MM-DD'),
          reference: String(v.reference).trim(),
          policyNumber: String(v.policyNumber || '').trim() || undefined,
          startDate: v.dates ? (v.dates[0] as Dayjs).format('YYYY-MM-DD') : undefined,
          endDate: v.dates ? (v.dates[1] as Dayjs).format('YYYY-MM-DD') : undefined,
          fileName: file.name,
          contentType: file.type,
          data,
          emailClient: v.emailClient,
          version: line.version,
        }),
      'Payment recorded - Payment Completed · review the policy copy next',
    );
    if (res) {
      if (res.warning) toast.warning(res.warning, 8000);
      if (onRecorded) onRecorded();
      else onClose();
    }
  };

  return (
    <Modal
      open={open}
      maskClosable={false}
      onCancel={onClose}
      title="Record Payment"
      destroyOnHidden
      width={600}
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
      <Alert
        className="mb-4"
        type="info"
        message="Paid on the insurer's own portal"
        description={
          'This moves the opportunity to Payment Completed: the account’s RM takes it over and the customer gets its ABM' +
          (line.accountAbm ? ` (${line.accountAbm.name} stays)` : '') +
          '. Vaatun’s AI Entry reads the copy; you review what it read, and sending it creates the policy in BK with the copy.'
        }
      />
      <Form form={form} layout="vertical">
        <Form.Item name="insurerId" label="Insurer" rules={[{ required: true, message: 'Pick the insurer' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            options={(masters?.insurers || []).map((i) => ({ value: i.id, label: i.name }))}
          />
        </Form.Item>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="amount"
            label="Premium paid (with GST, as on the receipt)"
            rules={[
              {
                validator: (_, v) => {
                  const n = Number(v);
                  if (!(n > 0)) return Promise.reject(new Error('Enter the premium paid'));
                  if (same && due && Math.round(n * 100) < Math.round(due * 100))
                    return Promise.reject(new Error(`Amount is less than the premium with GST (${inr(due)})`));
                  if (same && due && Math.round(n * 100) > Math.round(due * 100))
                    return Promise.reject(new Error(`Amount is more than the premium with GST (${inr(due)})`));
                  return Promise.resolve();
                },
              },
            ]}
            extra={
              same && due && line.confirmedPremium
                ? `${inr(due)} · premium ${inr(line.confirmedPremium)} + GST ${inr(due - line.confirmedPremium)}`
                : undefined
            }
          >
            <InputNumber className="w-full" min={1} prefix="₹" />
          </Form.Item>
          <Form.Item name="paidOn" label="Paid on" rules={[{ required: true, message: 'When was it paid?' }]}>
            <DatePicker className="w-full" format="D MMM YYYY" disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
          </Form.Item>
        </div>
        <Form.Item
          name="reference"
          label="Transaction / receipt number"
          rules={[{ required: true, whitespace: true, message: 'Enter the transaction or receipt number' }]}
        >
          <Input maxLength={80} />
        </Form.Item>
        <div className="mb-1 text-sm font-medium">Policy copy from the portal</div>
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
          <p className="m-0 text-sm">PDF or image, up to 10 MB</p>
        </Upload.Dragger>
        {fileError && <div className="mt-1 text-xs text-error-600">{fileError}</div>}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Form.Item
            name="policyNumber"
            label="Insurer policy number (optional)"
          >
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item
            name="dates"
            label="Policy start and end dates (optional)"
            extra="AI Entry reads them from the copy; you check them on review."
          >
            <DatePicker.RangePicker className="w-full" format="D MMM YYYY" />
          </Form.Item>
        </div>
        <Form.Item
          name="emailClient"
          label="Policy copy"
          extra="When you send it after review. Either way the policy is created in BK."
        >
          <Radio.Group className="flex flex-col gap-1">
            <Radio value={true}>Email policy copy to client</Radio>
            <Radio value={false}>Do not email policy copy to client</Radio>
          </Radio.Group>
        </Form.Item>
      </Form>
    </Modal>
  );
}
