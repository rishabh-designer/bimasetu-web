import { Col, Form, Modal, Row, Tabs } from 'antd';
import React, { useState, useEffect } from 'react';
import Button from '../../../components/Button';
import { FieldInput, FieldSelect, FieldDatePicker } from '../../../components/FieldInput';
import { useAuth, useMasters } from '../../../context/AuthContext';
import { ProspectMeta } from '../../../services/types';
import { useAddProspect } from '../operations';
import {
  emailRule,
  mobileInputProps,
  mobileRule,
  normalizeMobile,
} from '../../../utils/validation';

const requiredMark = (
  label: React.ReactNode,
  { required }: { required: boolean },
) => (
  <>
    {label}
    {required && <span className="text-side-error-ink">*</span>}
  </>
);

/** Keys for up to 5 POCs — fixed order so form field paths are stable */
const POC_KEYS = ['a', 'b', 'c', 'd', 'e'] as const;
type PocKey = (typeof POC_KEYS)[number];

const POC_LABELS: Record<PocKey, string> = {
  a: 'Primary POC',
  b: 'POC 2',
  c: 'POC 3',
  d: 'POC 4',
  e: 'POC 5',
};

const ADD_TAB_KEY = '__add__';

function CloseIcon() {
  return (
    <svg viewBox="0 0 12 12" width="10" height="10" fill="none" aria-hidden>
      <path d="m2 2 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function PocTabLabel({
  label,
  removable,
  onRemove,
}: {
  label: string;
  removable: boolean;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {label}
      {removable && (
        <span
          role="button"
          aria-label={`Remove ${label}`}
          className="inline-flex items-center justify-center w-4 h-4 rounded-full text-side-muted hover:text-side-ink hover:bg-neutral-100 transition-colors"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <CloseIcon />
        </span>
      )}
    </span>
  );
}

function Poc({ prefix, required }: { prefix: PocKey; required?: boolean }) {
  return (
    <Row gutter={16}>
      <Col span={12}>
        <Form.Item
          name={[prefix, 'name']}
          label="Name"
          rules={required ? [{ required: true, message: 'Enter the name' }] : []}
        >
          <FieldInput
            placeholder="Full name"
            info="Full name of the person who handles insurance decisions"
          />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item
          name={[prefix, 'mobile']}
          label="Contact number"
          normalize={normalizeMobile}
          rules={[
            ...(required
              ? [{ required: true, message: 'Enter the number' }]
              : []),
            mobileRule,
          ]}
        >
          <FieldInput
            inputMode={mobileInputProps.inputMode as 'numeric'}
            maxLength={mobileInputProps.maxLength}
            placeholder="10-digit mobile"
            prefix="+91"
            info="10-digit Indian mobile number starting with 6, 7, 8 or 9"
          />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item name={[prefix, 'designation']} label="Designation">
          <FieldInput
            placeholder="Director, CFO, HR head"
            info="Their role at the company - helps prioritise outreach"
          />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item
          name={[prefix, 'email']}
          label="Email"
          rules={[emailRule]}
        >
          <FieldInput
            type="email"
            inputMode="email"
            placeholder="name@company.com"
            info="Work email for proposals and follow-ups"
          />
        </Form.Item>
      </Col>
    </Row>
  );
}

/** Company, contact name and number are mandatory; everything else can be filled in later. */
export default function AddProspectModal({
  open,
  meta,
  onClose,
}: {
  open: boolean;
  meta: ProspectMeta;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const masters = useMasters();
  const [form] = Form.useForm();
  const op = useAddProspect(onClose);
  const manager = user?.role === 'ABM_MGR' || user?.role === 'ADMIN';

  // Dynamic POC tabs — start with Primary POC, allow up to 5
  const [pocKeys, setPocKeys] = useState<PocKey[]>(['a']);
  const [activeKey, setActiveKey] = useState<string>('a');

  // Confirmation dialog for removing a filled POC tab
  const [removePending, setRemovePending] = useState<PocKey | null>(null);
  const [dontShowChecked, setDontShowChecked] = useState(false);
  const DONT_SHOW_KEY = 'setu.addProspect.confirmRemovePoc';

  useEffect(() => {
    if (open) {
      form.resetFields();
      op.setError(null);
      setPocKeys(['a']);
      setActiveKey('a');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleTabChange = (key: string) => {
    if (key === ADD_TAB_KEY) {
      const nextKey = POC_KEYS[pocKeys.length];
      if (nextKey) {
        setPocKeys((prev) => [...prev, nextKey]);
        setActiveKey(nextKey);
      }
    } else {
      setActiveKey(key);
    }
  };

  const removePoc = (key: PocKey) => {
    const idx = pocKeys.indexOf(key);
    const newKeys = pocKeys.filter((k) => k !== key);
    setPocKeys(newKeys);
    if (activeKey === key) {
      setActiveKey(newKeys[Math.max(0, idx - 1)]);
    }
    form.resetFields([
      [key, 'name'],
      [key, 'mobile'],
      [key, 'designation'],
      [key, 'email'],
    ]);
  };

  const hasFilledField = (key: PocKey) => {
    const v = form.getFieldValue(key) ?? {};
    return !!(v.name || v.mobile || v.designation || v.email);
  };

  const tryRemovePoc = (key: PocKey) => {
    if (hasFilledField(key) && localStorage.getItem(DONT_SHOW_KEY) !== 'true') {
      setDontShowChecked(false);
      setRemovePending(key);
    } else {
      removePoc(key);
    }
  };

  const confirmRemove = () => {
    if (dontShowChecked) localStorage.setItem(DONT_SHOW_KEY, 'true');
    if (removePending) removePoc(removePending);
    setRemovePending(null);
  };

  const tabItems = [
    ...pocKeys.map((key, i) => ({
      key,
      label: (
        <PocTabLabel
          label={POC_LABELS[key]}
          removable={i > 0}
          onRemove={() => tryRemovePoc(key)}
        />
      ),
      children: <Poc prefix={key} required={i === 0} />,
      closable: false,
    })),
    ...(pocKeys.length < 5
      ? [
          {
            key: ADD_TAB_KEY,
            label: '+ Add POC',
            children: null,
            closable: false,
          },
        ]
      : []),
  ];

  const submit = async () => {
    const v = await form.validateFields();
    const pocPayload = (key: PocKey) =>
      pocKeys.includes(key) && v[key]?.name ? v[key] : undefined;

    op.add({
      company: v.company,
      poc1: v.a,
      poc2: pocPayload('b'),
      poc3: pocPayload('c'),
      poc4: pocPayload('d'),
      poc5: pocPayload('e'),
      dataSource: v.dataSource,
      industry: v.industry,
      productId: v.productId,
      renewalDate: v.renewalDate ? v.renewalDate.format('YYYY-MM-DD') : undefined,
      ownerId: v.ownerId,
    });
  };

  return (
    <>
    <Modal
      open={!!removePending}
      width={380}
      maskClosable={false}
      closable={false}
      style={{ top: '30vh' }}
      title="Remove this contact?"
      footer={
        <div className="flex gap-2 justify-end">
          <Button variant="secondary-neutral" onClick={() => setRemovePending(null)}>
            Keep
          </Button>
          <Button onClick={confirmRemove}>
            Remove
          </Button>
        </div>
      }
    >
      <p className="text-sm text-side-ink mb-4">
        {removePending ? POC_LABELS[removePending] : 'This tab'} has information entered. Removing it will discard all details for this contact.
      </p>
      <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-side-muted">
        <input
          type="checkbox"
          className="accent-side-cta"
          checked={dontShowChecked}
          onChange={(e) => setDontShowChecked(e.target.checked)}
        />
        Don't show me this again
      </label>
    </Modal>

    <Modal
      open={open}
      width={720}
      maskClosable={false}
      onCancel={onClose}
      destroyOnHidden
      style={{ top: '24px' }}
      title={
        <div>
          <div>Add prospect</div>
          <div className="text-xs font-normal text-neutral-500">
            Company, contact name and number are mandatory. Everything else can
            be filled in later.
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          {!manager && (
            <span className="text-[12px] font-medium text-side-muted">
              You will own this prospect. It lands in the{' '}
              <a href="/prospects" className="text-side-muted underline">
                Prospects
              </a>{' '}
              tab.
            </span>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="secondary-neutral" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={op.busy} onClick={submit}>
              Add prospect
            </Button>
          </div>
        </div>
      }
    >
      {op.error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-sm font-medium text-side-alert">
          {op.error}
        </div>
      )}
      <Form
        form={form}
        layout="vertical"
        className="netra-form"
        requiredMark={requiredMark}
      >
        <Form.Item
          name="company"
          label="Company name"
          rules={[
            {
              required: true,
              whitespace: true,
              message: 'Enter the company name',
            },
          ]}
        >
          <FieldInput
            placeholder="Registered or trading name"
            info="Registered or trading name of the client company"
          />
        </Form.Item>

        <Tabs
          className="mb-2"
          activeKey={activeKey}
          onChange={handleTabChange}
          items={tabItems}
        />

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="dataSource"
              label="Data source"
              extra="Placeholder list until the ABM team confirms it."
            >
              <FieldSelect
                allowClear
                placeholder="Not known"
                options={meta.sources.map((s) => ({ value: s, label: s }))}
                info="Where this lead originated - direct, referral, event, campaign, etc."
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="industry"
              label="Industry"
              extra="Placeholder list until the ABM team confirms it."
            >
              <FieldSelect
                allowClear
                placeholder="Not known"
                options={meta.industries.map((s) => ({ value: s, label: s }))}
                info="Company's primary sector for segmentation and targeting"
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="productId"
              label="Product of interest"
              extra="Pre-fills the handoff."
            >
              <FieldSelect
                allowClear
                showSearch
                searchPlaceholder="Search products…"
                placeholder="Not known"
                options={masters.products.map((x) => ({
                  value: x.id,
                  label: x.name,
                }))}
                info="Pre-fills the product field when this prospect is handed off to sales"
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="renewalDate"
              label="Renewal date of current policy"
              extra="Pre-fills the handoff."
            >
              <FieldDatePicker
                info="When the company's current policy comes up for renewal"
              />
            </Form.Item>
          </Col>
        </Row>

        {manager && (
          <Form.Item
            name="ownerId"
            label="Owner"
            rules={[{ required: true, message: 'Pick an ABM user' }]}
          >
            <FieldSelect
              placeholder="Pick an ABM user"
              options={masters.users
                .filter((u) => u.role === 'ABM' && u.canOwn)
                .map((u) => ({ value: u.id, label: u.name }))}
              info="ABM user responsible for working this prospect"
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
    </>
  );
}
