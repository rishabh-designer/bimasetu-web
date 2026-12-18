import { Form, Input, Modal, Radio } from 'antd';
import { useEffect } from 'react';
import Button from '../../../components/Button';
import { WorkDateTimePicker } from '../../../components/WorkDatePicker';
import { LineWorkspace } from '../../../services/types';
import { FieldTextarea } from '../../../components/FieldInput';

export type FollowUpAbout = 'QUOTES' | 'RFQ';

export interface FollowUpPayload {
  about: FollowUpAbout;
  channel: string;
  response: string;
  note?: string;
  nextAt?: string;
}

const CHANNELS = [
  { value: 'CALL', label: 'Call' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'MEETING', label: 'Meeting' },
];

const RESPONSES: Record<FollowUpAbout, { value: string; label: string }[]> = {
  QUOTES: [
    { value: 'REVIEWING', label: 'Reviewing the quotes' },
    { value: 'WANTS_CHANGES', label: 'Wants changes or more options' },
    { value: 'WILL_CONFIRM', label: 'Will confirm soon' },
    { value: 'NO_RESPONSE', label: 'No response yet' },
  ],
  RFQ: [
    { value: 'FILLING', label: 'Filling in the RFQ' },
    { value: 'NEEDS_HELP', label: 'Needs help with the RFQ' },
    { value: 'WILL_APPROVE', label: 'Will approve soon' },
    { value: 'NO_RESPONSE', label: 'No response yet' },
  ],
};

/**
 * Follow up with the client (QA #6): on the quotes at Quote Sent, or on the RFQ while it is with them. Records how
 * they were reached and what they said; a next follow-up date becomes a task. The stage does not move — a decision is
 * recorded with "Record client confirmation", an approval comes from the client's RFQ link.
 */
export default function FollowUpModal({
  line,
  about,
  open,
  busy,
  onClose,
  onSubmit,
}: {
  line: LineWorkspace;
  about: FollowUpAbout;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: FollowUpPayload) => Promise<boolean>;
}) {
  const [form] = Form.useForm();
  useEffect(() => {
    if (open) form.resetFields();
  }, [open, form]);
  const who = line.contact?.name || 'the client';
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      destroyOnHidden
      title={
        about === 'QUOTES' ? 'Follow up on the quotes' : 'Follow up on the RFQ'
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => form.submit()}>
            Record follow-up
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ channel: 'CALL' }}
        onFinish={async (v) => {
          const ok = await onSubmit({
            about,
            channel: v.channel,
            response: v.response,
            note: v.note?.trim() || undefined,
            nextAt: v.nextAt ? v.nextAt.toISOString() : undefined,
          });
          if (ok) onClose();
        }}
      >
        <p className="mb-4 mt-0 text-sm text-neutral-600">
          {about === 'QUOTES'
            ? `Record ${who}'s update on the quotes. If they've decided, use Record client confirmation instead.`
            : `Record chasing ${who} to fill in and approve the RFQ. Only they can approve it, from their link.`}
        </p>
        <Form.Item name="channel" label="How you reached them">
          <Radio.Group optionType="button" options={CHANNELS} />
        </Form.Item>
        <Form.Item
          name="response"
          label="What they said"
          rules={[{ required: true, message: 'Choose what the client said' }]}
        >
          <Radio.Group className="flex flex-col gap-2">
            {RESPONSES[about].map((r) => (
              <Radio key={r.value} value={r.value}>
                {r.label}
              </Radio>
            ))}
          </Radio.Group>
        </Form.Item>
        <Form.Item name="note" label="Note (optional)">
          <FieldTextarea
            minRows={2} maxRows={5}
            maxLength={1000}
            placeholder={
              about === 'QUOTES'
                ? 'e.g. comparing HDFC and ICICI, wants a lower deductible'
                : 'e.g. sending the property details tomorrow'
            }
          />
        </Form.Item>
        <Form.Item
          name="nextAt"
          label="Next follow-up (optional)"
          extra="Adds a Follow-up task for the opportunity's owner. Recording the next follow-up closes it."
        >
          <WorkDateTimePicker />
        </Form.Item>
      </Form>
    </Modal>
  );
}
