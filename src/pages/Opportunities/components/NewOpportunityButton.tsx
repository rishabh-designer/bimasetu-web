import { PlusOutlined } from '@ant-design/icons';
import { Alert, Col, Form, Modal, Row, Select, Tabs } from 'antd';
import { useState, useEffect } from 'react';
import Button from '../../../components/Button';
import { ChoiceField } from '../../../components/ChoiceField';
import { Chip, ProvisionalChip } from '../../../components/Chips';
import { OnAccount, useNewOpportunity } from '../operations';
import {
  mobileInputProps,
  mobileRule,
  normalizeMobile,
} from '../../../utils/validation';
import { toTitleCase } from '../../../utils/format';
import { FieldInput, FieldSelect, FieldTextarea } from '../../../components/FieldInput';

// a detailed pair: each option says what it means (Netra's medical-cover question)
const BUSINESS_TYPES = [
  {
    label: 'Fresh',
    value: 'FRESH',
    note: 'Buying this cover for the first time',
  },
  {
    label: 'Market rollover',
    value: 'MARKET_ROLLOVER',
    note: 'Moving an existing policy from another broker or insurer',
  },
];

const YES_NO = [
  { label: 'Yes', value: true },
  { label: 'No', value: false },
];

/** Netra's label: the question, then a red star when it must be answered */
const requiredMark = (
  label: React.ReactNode,
  { required }: { required: boolean },
) => (
  <>
    {label}
    {required && <span className="text-side-error-ink">*</span>}
  </>
);

/**
 * New opportunity — one opportunity is one product (prototype v75). One global button that always
 * starts blank — two questions first (sole proprietor? has GST?), then the GSTIN or the Aadhaar number —
 * or, on Account 360, a short form for that account.
 */
export default function NewOpportunityButton({
  onCreated,
  onAccount,
  size = 'sm',
}: {
  onCreated?: () => void;
  onAccount?: OnAccount;
  size?: 'sm' | 'md';
}) {
  const op = useNewOpportunity(onCreated, onAccount);
  const [section, setSection] = useState<'required' | 'optional'>('required');
  // Reset to Required tab whenever the modal closes
  useEffect(() => { if (!op.visible) setSection('required'); }, [op.visible]);
  if (!op.canCreate) return null;
  return (
    <>
      {/* Peetal Small Fill: the BimaEndorse "Create Ticket" size; the plus trails the label */}
      <Button
        size={size}
        icon={<PlusOutlined />}
        iconPosition="right"
        onClick={op.open}
      >
        New opportunity
      </Button>
      <Modal
        maskClosable={false}
        title={
          <div>
            <div>New opportunity</div>
            <div className="text-xs text-neutral-500 font-normal mt-1">
              One opportunity is one product. For a second product, create a second opportunity.
            </div>
          </div>
        }
        open={op.visible}
        onCancel={op.close}
        width={onAccount ? 560 : 720}
        destroyOnHidden
        style={{ top: '24px' }}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary-neutral" onClick={op.close}>
              Cancel
            </Button>
            <Button loading={op.saving} onClick={() => op.form.submit()}>
              {onAccount
                ? `Create on ${toTitleCase(onAccount.legalName)}`
                : op.match
                  ? `Create on ${op.match.code}`
                  : 'Create opportunity'}
            </Button>
          </div>
        }
      >
        <Form
          form={op.form}
          layout="vertical"
          // Netra's checkout fields: underlined, 14px questions (styles/antd-overrides.css)
          className="netra-form"
          variant="underlined"
          requiredMark={requiredMark}
          onFinish={op.submit}
          initialValues={{ businessType: 'FRESH' }}
        >
          {onAccount ? (
            <>
              <div className="mb-4 flex items-center gap-2 text-sm">
                <span className="font-semibold text-neutral-900">
                  {toTitleCase(onAccount.legalName)}
                </span>
                {onAccount.isProvisional ? (
                  <ProvisionalChip />
                ) : (
                  <Chip tone="green">Verified</Chip>
                )}
              </div>
              <Form.Item
                label="Contact for this opportunity"
                name="contactId"
                extra="The RFQ and payment details go to this person."
                rules={[
                  {
                    required: true,
                    message:
                      'Pick a contact - add one on the account first if there is none',
                  },
                ]}
              >
                <Select
                  options={op.contactOptions}
                  placeholder={
                    op.contactOptions.length
                      ? 'Choose…'
                      : 'No active contacts on this account'
                  }
                />
              </Form.Item>
            </>
          ) : (
            <>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    label="Is the customer a sole proprietor?"
                    name="isSoleProprietor"
                    rules={[{ required: true, message: 'Answer this first' }]}
                  >
                    <ChoiceField
                      aria-label="Is the customer a sole proprietor?"
                      options={YES_NO}
                      onChange={() =>
                        op.form.setFieldsValue({ hasGst: undefined })
                      }
                    />
                  </Form.Item>
                </Col>
                {op.form.getFieldValue('isSoleProprietor') === true && (
                  <Col span={12}>
                    <Form.Item
                      label="Does the customer have GST?"
                      name="hasGst"
                      rules={[{ required: true, message: 'Answer this too' }]}
                    >
                      <ChoiceField
                        aria-label="Does the customer have GST?"
                        options={YES_NO}
                      />
                    </Form.Item>
                  </Col>
                )}
              </Row>
              {op.customerType && (
                <>
                  <Alert
                    className="mb-4"
                    type="info"
                    showIcon
                    message={
                      op.byAadhaar
                        ? 'A sole proprietor without GST is issued against PAN and Aadhaar. KYC collects the PAN card and Aadhaar.'
                        : 'A registered business is issued against its GSTIN. KYC collects the PAN card and the GST certificate.'
                    }
                  />
                </>
              )}
              {op.customerType && op.match && (
                <Alert
                  className="mb-4"
                  type="info"
                  showIcon
                  message={`Existing account · ${toTitleCase(op.match.legalName)} (${op.match.code})`}
                  description={`Owned by ${op.match.ownerName}. The opportunity is created on this account.`}
                />
              )}
              {op.customerType && (
                <Tabs
                  className="mb-2 mt-4"
                  activeKey={section}
                  onChange={(k) => setSection(k as 'required' | 'optional')}
                  items={[
                    {
                      key: 'required',
                      label: 'Required',
                      children: (
                        <>
                          <Row gutter={16}>
                            <Col span={24}>
                              <Form.Item
                                label="Company name (as per PAN)"
                                name="legalName"
                                rules={[
                                  {
                                    required: !op.match,
                                    message: 'Enter the registered name',
                                  },
                                ]}
                              >
                                <FieldInput
                                  disabled={!!op.match}
                                  placeholder="The registered name, not a brand name"
                                  info="Registered or trading name as it appears on the PAN card"
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                          {op.needsAddress && (
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  label="Communication address"
                                  name="commAddress"
                                  rules={[
                                    {
                                      required: true,
                                      message: 'Where letters and documents go',
                                    },
                                  ]}
                                >
                                  <FieldTextarea
                                    placeholder="Where letters and documents go"
                                    minRows={3}
                                    className="ant-input-underlined"
                                  />
                                </Form.Item>
                              </Col>
                            </Row>
                          )}
                          <Row gutter={16}>
                            <Col span={12}>
                              <Form.Item
                                label="POC name"
                                name={['contact', 'name']}
                                rules={[
                                  {
                                    required: true,
                                    message: 'Who are we speaking to?',
                                  },
                                ]}
                              >
                                <FieldInput
                                  placeholder="Full name"
                                  info="Full name of the person who handles insurance decisions"
                                />
                              </Form.Item>
                            </Col>
                            <Col span={12}>
                              <Form.Item
                                label="POC mobile"
                                name={['contact', 'mobile']}
                                normalize={normalizeMobile}
                                rules={[
                                  { required: true, message: 'Enter the number' },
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
                              <Form.Item
                                label="POC email"
                                name={['contact', 'email']}
                                rules={[
                                  {
                                    required: true,
                                    type: 'email',
                                    message: 'That is not an email address',
                                  },
                                ]}
                              >
                                <FieldInput
                                  type="email"
                                  inputMode="email"
                                  placeholder="name@company.in"
                                  info="Work email for proposals and follow-ups"
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                        </>
                      ),
                    },
                    {
                      key: 'optional',
                      label: 'Optional',
                      children: (
                        <>
                          {!op.byAadhaar && (
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  label="GST number"
                                  name="gstin"
                                  extra={
                                    <>
                                      {op.lookupHint}
                                      {op.noGstin && !op.match && (
                                        <div className="text-xs text-warning-700">
                                          A provisional account is created. It becomes verified when the PAN card and GST certificate are uploaded at KYC.
                                        </div>
                                      )}
                                    </>
                                  }
                                  validateStatus={op.lookupError ? 'error' : undefined}
                                  help={op.lookupError || undefined}
                                >
                                  <FieldInput
                                    placeholder="15 characters - leave empty if they have no GSTIN yet"
                                    maxLength={15}
                                    onBlur={op.lookup}
                                    info="15-character GSTIN - leave empty if the customer has no GSTIN yet"
                                  />
                                </Form.Item>
                              </Col>
                            </Row>
                          )}
                          {op.byAadhaar && (
                            <Form.Item
                              label="Aadhaar number"
                              name="aadhaar"
                              extra="Finds the account if it is already here, the way a GSTIN does. Only the last four digits are kept."
                              validateStatus={op.lookupError ? 'error' : undefined}
                              help={op.lookupError || undefined}
                            >
                              <FieldInput
                                placeholder="XXXX XXXX XXXX"
                                maxLength={14}
                                inputMode="numeric"
                                onBlur={op.lookup}
                                info="Finds the account if it already exists - only the last four digits are kept"
                              />
                            </Form.Item>
                          )}
                          {op.needsAddress && !op.byAadhaar && (
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  label="GST address"
                                  name="gstAddress"
                                  extra="Leave blank to read it from the GST certificate at KYC."
                                >
                                  <FieldTextarea
                                    placeholder="As on the GST certificate"
                                    minRows={3}
                                    className="ant-input-underlined"
                                  />
                                </Form.Item>
                              </Col>
                            </Row>
                          )}
                          <Row gutter={16}>
                            <Col span={24}>
                              <Form.Item
                                label="POC designation"
                                name={['contact', 'designation']}
                              >
                                <FieldInput
                                  placeholder="Director, CFO, HR head"
                                  info="Their role at the company - helps prioritise outreach"
                                />
                              </Form.Item>
                            </Col>
                          </Row>
                        </>
                      ),
                    },
                  ]}
                />
              )}
            </>
          )}
          {/* ALWAYS REQUIRED - appears for both sole proprietors and businesses */}
          <div className="mb-6">
            <Row gutter={16}>
              <Col span={onAccount ? 24 : 12}>
                <Form.Item
                  label="Product"
                  name="productId"
                  rules={[{ required: true, message: 'Pick a product' }]}
                >
                  <FieldSelect
                    showSearch
                    options={op.productOptions}
                    placeholder="Choose a product type"
                  />
                </Form.Item>
              </Col>
              <Col span={onAccount ? 24 : 12}>
                <Form.Item
                  label="Source"
                  name="source"
                  rules={[{ required: true, message: 'Pick a source' }]}
                >
                  <FieldSelect
                    options={op.sourceOptions}
                    placeholder="Choose a source"
                  />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item label="Business type" name="businessType">
              <ChoiceField aria-label="Business type" options={BUSINESS_TYPES} />
            </Form.Item>
          </div>
          <Form.Item noStyle shouldUpdate={(a, b) => a.source !== b.source}>
            {({ getFieldValue }) =>
              getFieldValue('source') === 'Website' && (
                <>
                  <Alert
                    className="mb-3"
                    type="info"
                    showIcon
                    message="An opportunity you create here is yours - it is not routed by Lead assignment. It opens at the stage the visitor reached."
                  />
                  <Row gutter={16}>
                    <Col span={24}>
                      <Form.Item
                        label="Where the visitor dropped off"
                        name="webDropStep"
                      >
                        <Select
                          allowClear
                          options={op.funnelOptions}
                          placeholder="Drop-off stage - blank opens at New Lead"
                        />
                      </Form.Item>
                    </Col>
                    {(op.dropOpensAt === 'KYC' ||
                      op.dropOpensAt === 'KYC_DOCS') && (
                      <>
                        <Col span={24}>
                          <div className="mb-2 text-xs text-neutral-500">
                            The visitor picked a quote on the website - it
                            becomes the confirmed quote.
                          </div>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            label="Insurer picked on the website"
                            name={['webQuote', 'insurerId']}
                            rules={[
                              { required: true, message: 'Pick the insurer' },
                            ]}
                          >
                            <Select
                              options={op.insurerOptions}
                              placeholder="Insurer"
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            label="Premium"
                            name={['webQuote', 'premium']}
                            rules={[
                              {
                                required: true,
                                message: 'The premium shown on the website',
                              },
                            ]}
                          >
                            <FieldInput prefix="₹" placeholder="68000" inputMode="numeric" />
                          </Form.Item>
                        </Col>
                      </>
                    )}
                    <Col span={12}>
                      <Form.Item
                        label="Sum insured / LOI - optional"
                        name="leadSi"
                      >
                        <FieldInput placeholder="e.g. 30 Cr or 50 lakh" />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item
                        label="Annual turnover - optional"
                        name="leadTurnover"
                      >
                        <FieldInput placeholder="e.g. 12 Cr" />
                      </Form.Item>
                    </Col>
                  </Row>
                </>
              )
            }
          </Form.Item>
          {op.error && (
            <Alert
              type="error"
              showIcon
              message={op.error}
              action={
                op.existing ? (
                  <Button
                    size="sm"
                    variant="secondary-neutral"
                    onClick={op.openExisting}
                  >
                    Open {op.existing.code}
                  </Button>
                ) : undefined
              }
            />
          )}
        </Form>
      </Modal>
    </>
  );
}
