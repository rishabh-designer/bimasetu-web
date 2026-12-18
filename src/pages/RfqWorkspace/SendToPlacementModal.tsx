import { Form, Input, InputNumber, Modal, Select } from 'antd';
import { useEffect } from 'react';
import Button from '../../components/Button';
import { useMasters } from '../../context/AuthContext';
import { PlacementInput } from '../../services/rfq';
import { FieldTextarea } from '../../components/FieldInput';

const MAXN = 999999999999;
const inr = (v?: string | number) =>
  v === undefined || v === null || v === ''
    ? ''
    : Number(String(v).replace(/,/g, '')).toLocaleString('en-IN');
const parseInr = (v?: string) => (v ? v.replace(/[^0-9]/g, '') : '') as any;

const premiumRules = (label: string) => [
  {
    validator: (_: unknown, v?: number | null) =>
      v === undefined ||
      v === null ||
      (Number.isInteger(v) && v >= 1 && v <= MAXN)
        ? Promise.resolve()
        : Promise.reject(new Error(`${label}: enter a whole number of rupees`)),
  },
];

/**
 * Send an approved RFQ to Bima Placement. The RM can add a note, the expected and target premium and the insurers to
 * approach; all are optional and go with the RFQ version the customer approved.
 */
export default function SendToPlacementModal({
  open,
  version,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean;
  version: number | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: PlacementInput) => Promise<boolean>;
}) {
  const [form] = Form.useForm();
  const { insurers } = useMasters();
  useEffect(() => {
    if (open) form.resetFields();
  }, [open, form]);
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      destroyOnHidden
      title="Send This RFQ to Bima Placement?"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => form.submit()}>
            Send to Bima Placement
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async (v) => {
          const ok = await onSubmit({
            note: v.note?.trim() || undefined,
            expectedPremium: v.expectedPremium ?? undefined,
            targetPremium: v.targetPremium ?? undefined,
            insurerIds: v.insurerIds || [],
          });
          if (ok) onClose();
        }}
      >
        <p className="mb-4 mt-0 text-sm text-neutral-600">
          Version {version}, as the customer approved it, goes for placement.
          The RFQ is then locked. Everything below is optional.
        </p>
        <div className="grid grid-cols-2 gap-x-3">
          <Form.Item
            name="expectedPremium"
            label="Expected premium (₹)"
            rules={premiumRules('Expected premium')}
          >
            <InputNumber
              className="w-full"
              min={1}
              max={MAXN}
              precision={0}
              formatter={inr}
              parser={parseInr}
              placeholder="e.g. 2,50,000"
            />
          </Form.Item>
          <Form.Item
            name="targetPremium"
            label="Target premium (₹)"
            rules={premiumRules('Target premium')}
          >
            <InputNumber
              className="w-full"
              min={1}
              max={MAXN}
              precision={0}
              formatter={inr}
              parser={parseInr}
              placeholder="e.g. 2,00,000"
            />
          </Form.Item>
        </div>
        <Form.Item name="insurerIds" label="Insurers to approach">
          <Select
            mode="multiple"
            allowClear
            placeholder="Choose insurers"
            optionFilterProp="label"
            options={(insurers || []).map((i) => ({
              value: i.id,
              label: i.name,
            }))}
          />
        </Form.Item>
        <Form.Item
          name="note"
          label="Note for the placement team"
          rules={[
            { max: 2000, message: 'Keep the note under 2,000 characters' },
          ]}
        >
          <FieldTextarea
            minRows={3}
            placeholder="Anything placement should know: the client's expectations, current insurer, deadlines…"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
