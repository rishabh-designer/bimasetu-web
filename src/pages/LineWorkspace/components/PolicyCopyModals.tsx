import { DatePicker, Form, Input, Modal, Upload } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import { AttachFiles, filesPayload } from '../../../components/QueryFiles';
import lineService from '../../../services/lines';
import { CommandResult, LineWorkspace } from '../../../services/types';
import { FieldTextarea } from '../../../components/FieldInput';

type Run = (fn: () => Promise<CommandResult>, success: string) => Promise<CommandResult | undefined | null | void>;

const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX = 10 * 1024 * 1024;

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/**
 * Post-payment desk: Upload policy copy (paid through Ops, or HDFC Ergo / Generali's gateway). Vaatun's AI Entry reads
 * the copy; the desk then reviews what it read (Review the policy copy), fills in what is missing and approves, which
 * sends the client the copy. The policy number and dates are optional here.
 */
export function UploadPolicyCopyModal({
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
  useEffect(() => {
    if (open) {
      form.resetFields();
      setFile(null);
      setFileError(null);
    }
  }, [open, form]);

  const submit = async () => {
    const v = await form.validateFields();
    if (!file) {
      setFileError('Attach the policy copy');
      return;
    }
    const data = await readBase64(file);
    const res = await run(
      () =>
        lineService.uploadPolicyCopy(line.id, {
          fileName: file.name,
          contentType: file.type,
          data,
          policyNumber: String(v.policyNumber || '').trim() || undefined,
          startDate: v.dates ? (v.dates[0] as Dayjs).format('YYYY-MM-DD') : undefined,
          endDate: v.dates ? (v.dates[1] as Dayjs).format('YYYY-MM-DD') : undefined,
          version: line.version,
        }),
      'Policy copy uploaded · AI Entry is reading it: review it next',
    );
    if (res) onClose();
  };

  return (
    <Modal
      open={open}
      maskClosable={false}
      onCancel={onClose}
      title="Upload Policy Copy"
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={submit}>
            Upload policy copy
          </Button>
        </div>
      }
    >
      <p className="mt-0 text-sm text-neutral-600">
        {line.purchaseRoute === 'OPS'
          ? 'Paid through Ops. '
          : `${line.selectedInsurerName || 'The insurer'}’s copy does not come back from its payment gateway. `}
        Upload it: Vaatun's AI Entry reads the details, and you review them before the client gets the copy.
      </p>
      <Upload.Dragger
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        maxCount={1}
        beforeUpload={(f) => {
          if (!TYPES.includes(f.type)) {
            setFileError('A PDF, PNG, JPG or WEBP');
          } else if (f.size > MAX) {
            setFileError('Up to 10 MB');
          } else {
            setFile(f);
            setFileError(null);
          }
          return false;
        }}
        onRemove={() => setFile(null)}
        fileList={
          file
            ? [{ uid: '1', name: file.name, status: 'done' as const }]
            : []
        }
      >
        <p className="ant-upload-drag-icon m-0">
          <InboxOutlined />
        </p>
        <p className="m-0 text-sm">Policy copy · PDF or image, up to 10 MB</p>
      </Upload.Dragger>
      {fileError && (
        <div className="mt-1 text-xs text-error-600">{fileError}</div>
      )}
      <Form form={form} layout="vertical" className="mt-4">
        <Form.Item
          name="policyNumber"
          label="Insurer policy number (optional)"
          extra="AI Entry reads it from the copy; you check it on review."
        >
          <Input maxLength={80} />
        </Form.Item>
        <Form.Item
          name="dates"
          label="Policy start and end dates (optional)"
          rules={[
            {
              validator: (_, v) =>
                !v || (v[0] && v[1] && v[1].isAfter(v[0]))
                  ? Promise.resolve()
                  : Promise.reject(new Error('The end date is after the start date')),
            },
          ]}
        >
          <DatePicker.RangePicker className="w-full" format="DD MMM YYYY" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/**
 * Post-payment desk: Ask the owner — a query in the opportunity's Queries tab and a to-do for the RM (a missing
 * detail, which copy). The owner's answer comes back to the Queries tab.
 */
export function AskOwnerModal({
  line,
  open,
  busy,
  onClose,
  onAsked,
  run,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onAsked?: () => void;
  run: Run;
}) {
  const [form] = Form.useForm();
  const [files, setFiles] = useState<File[]>([]);
  useEffect(() => {
    if (open) {
      form.resetFields();
      setFiles([]);
    }
  }, [open, form]);
  const submit = async () => {
    const v = await form.validateFields();
    const payload = await filesPayload(files);
    const res = await run(
      () =>
        lineService.askOwnerPolicyCopy(line.id, {
          note: String(v.note).trim(),
          files: payload,
          version: line.version,
        }),
      `Asked ${line.ownerName} · in Queries`,
    );
    if (res) {
      onClose();
      onAsked?.();
    }
  };
  return (
    <Modal
      open={open}
      maskClosable={false}
      onCancel={onClose}
      title={`Ask ${line.ownerName}`}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={submit}>
            Ask the owner
          </Button>
        </div>
      }
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="note"
          label="What do you need?"
          extra="It goes to the Queries tab of this opportunity; the owner's reply comes back there."
          rules={[
            { required: true, whitespace: true, message: 'Write what you need' },
          ]}
        >
          <FieldTextarea minRows={3} maxLength={1000} placeholder="e.g. The insurer needs the signed proposal form before issuing. Can the client sign it today?" />
        </Form.Item>
      </Form>
      <AttachFiles files={files} onChange={setFiles} />
    </Modal>
  );
}
