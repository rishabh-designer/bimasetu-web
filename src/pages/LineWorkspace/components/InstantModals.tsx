import { CopyOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Checkbox,
  DatePicker,
  Form,
  Input,
  Modal,
  Radio,
  Select,
} from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import Button from '../../../components/Button';
import { Stepper } from '../../../components/Stepper';
import { LineWorkspace } from '../../../services/types';
import { fmtDateTime, inr } from '../../../utils/format';
import { copyText } from '../../../utils/clipboard';
import BkBuyOnlineModal from './BkBuyOnlineModal';
import { toast } from '../../../components/Toast';
import {
  PaymentRequestFields,
  paymentRequestBody,
  useRequestForm,
} from './PaymentRequestModals';

type Run = (
  step: 'details' | 'link' | 'send' | 'switch',
  body: Record<string, any>,
) => Promise<any>;

/**
 * Instant purchase (prototype §3 · feedback #10). An insurer with API issuance on the insurer master
 * (Cholamandalam) issues on its own payment link — no payment ticket, no post-purchase ticket.
 */
export function InstantDetailsModal({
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
  /** reload the workspace (BK priced the quote again, so its premium and version changed) */
  onLineChanged?: () => void;
}) {
  const [form] = Form.useForm();
  const [step, setStep] = useState(0);
  const inst = line.instant!;
  const risk = Form.useWatch('riskLocation', form);
  const steps = ['Details', 'Risk', 'Company', 'KYC'];
  const fields = [
    ['customerType'],
    [
      'workerType',
      'riskLocation',
      'riskAddress',
      'riskPincode',
      'riskState',
      'riskCity',
    ],
    [
      'address',
      'placeOfIncorporation',
      'pincode',
      'areaCode',
      'incorporationDate',
    ],
    [],
  ];
  const next = async () => {
    await form.validateFields(fields[step]);
    if (step < 3) return setStep(step + 1);
    const v = form.getFieldsValue(true);
    const res = await run('details', {
      ...v,
      incorporationDate: v.incorporationDate
        ? v.incorporationDate.format('YYYY-MM-DD')
        : null,
      version: line.version,
    });
    if (res) {
      setStep(0);
      onClose();
    }
  };
  const typeLabel =
    line.accountCustomerType === 'SOLE_NOGST'
      ? 'Sole proprietor · no GST - issued against PAN and Aadhaar'
      : line.accountCustomerType === 'SOLE_GST'
        ? 'Sole proprietor · has GST - issued against the GSTIN'
        : 'Registered business - issued against the GSTIN';
  return (
    <Modal
      open={open}
      width={640}
      title={`${inst.insurerName} real-time issuance`}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-between">
          <div>
            {step > 0 && (
              <Button variant="link-neutral" onClick={() => setStep(step - 1)}>
                ← Back
              </Button>
            )}
          </div>
          <Button loading={busy} onClick={next}>
            {step < 3 ? 'Continue' : 'Save the details'}
          </Button>
        </div>
      }
    >
      <div className="mb-4">
        <Stepper
          label="Issuance steps"
          steps={steps.map((s, i) => ({
            key: s,
            label: s,
            state: i < step ? 'done' : i === step ? 'current' : 'upcoming',
          }))}
        />
      </div>
      <Form
        form={form}
        layout="vertical"
        preserve
        initialValues={{
          riskLocation: 'ALL_INDIA',
          address: line.instant?.details?.address || '',
          placeOfIncorporation: '',
          incorporationDate: undefined,
        }}
      >
        {step === 0 && (
          <Alert
            type="info"
            showIcon
            message="Customer type"
            description={`${typeLabel}. Set on the account; change it there while the account is provisional.`}
          />
        )}
        <div className={step === 1 ? '' : 'hidden'}>
          <Form.Item
            name="workerType"
            label="Type of worker"
            rules={[{ required: true, message: 'Pick the type of worker' }]}
          >
            <Select
              placeholder="Choose…"
              options={inst.workerTypes.map((w) => ({ value: w, label: w }))}
            />
          </Form.Item>
          <Form.Item
            name="riskLocation"
            label="Risk location to be covered"
            extra="These details affect the policy premium."
          >
            <Radio.Group
              optionType="button"
              options={[
                { value: 'ALL_INDIA', label: 'All India Coverage' },
                { value: 'SPECIFIC', label: 'Specific Location' },
              ]}
            />
          </Form.Item>
          {risk === 'SPECIFIC' && (
            <div className="grid gap-x-3 md:grid-cols-2">
              <Form.Item
                name="riskAddress"
                label="Risk address"
                rules={[{ required: step === 1, message: 'Required' }]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="riskPincode"
                label="Pincode"
                rules={[
                  {
                    required: step === 1,
                    pattern: /^\d{6}$/,
                    message: 'Six digits',
                  },
                ]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="riskState"
                label="Risk state"
                rules={[{ required: step === 1, message: 'Required' }]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="riskCity"
                label="Risk city"
                rules={[{ required: step === 1, message: 'Required' }]}
              >
                <Input />
              </Form.Item>
            </div>
          )}
        </div>
        <div className={step === 2 ? '' : 'hidden'}>
          <Form.Item
            name="address"
            label="Address"
            extra="Shown on the policy document."
            rules={[{ required: step === 2, message: 'Required' }]}
          >
            <Input />
          </Form.Item>
          <div className="grid gap-x-3 md:grid-cols-2">
            <Form.Item
              name="placeOfIncorporation"
              label="Place of incorporation"
              rules={[{ required: step === 2, message: 'Required' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="pincode"
              label="Pincode"
              rules={[
                {
                  required: step === 2,
                  pattern: /^\d{6}$/,
                  message: 'Six digits',
                },
              ]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="areaCode"
              label="Area code"
              rules={[{ required: step === 2, message: 'Required' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="incorporationDate"
              label="Incorporation date"
              rules={[{ required: step === 2, message: 'Required' }]}
            >
              <DatePicker
                className="w-full"
                format="D MMM YYYY"
                disabledDate={(d) => d.isAfter(dayjs(), 'day')}
              />
            </Form.Item>
          </div>
        </div>
        {step === 3 && (
          <Alert
            type="success"
            showIcon
            message="PAN and GST already on file"
            description={`This is a verified account, so the PAN and GST you hold are reused - no upload. ${inst.insurerName}’s API runs KYC against the numbers on file when you generate the link.`}
          />
        )}
      </Form>
    </Modal>
  );
}

export function InstantLinkModal({
  line,
  open,
  busy,
  onClose,
  run,
  onLineChanged,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  run: Run;
  /** reload the workspace (BK priced the quote again, so its premium and version changed) */
  onLineChanged?: () => void;
}) {
  const inst = line.instant!;
  const [fail, setFail] = useState(false);
  if (inst.viaBk) {
    return (
      <BkBuyOnlineModal
        line={line}
        open={open}
        busy={busy}
        onClose={onClose}
        generate={() => run('link', { version: line.version, reviewed: true })}
        onLineChanged={onLineChanged}
      />
    );
  }
  return (
    <Modal
      open={open}
      title="Generate the Payment Link"
      onCancel={onClose}
      okText="Generate link"
      confirmLoading={busy}
      onOk={async () => {
        const res = await run('link', {
          simulateFailure: fail,
          version: line.version,
        });
        if (res) onClose();
      }}
    >
      <div className="mb-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <div className="text-xs text-neutral-500">Insurer</div>
          {inst.insurerName}
        </div>
        <div>
          <div className="text-xs text-neutral-500">Amount</div>
          <b>{inr(line.confirmedPremium)}</b>
        </div>
        <div>
          <div className="text-xs text-neutral-500">Insurer KYC</div>CKYC on the
          verified PAN and GST
        </div>
        <div>
          <div className="text-xs text-neutral-500">Link valid</div>
          {inst.linkValidHours} hours · set per insurer
        </div>
      </div>
      <Alert
        type="info"
        showIcon
        message="Generating runs the insurer’s KYC, creates the proposal and returns the link. Nothing is sent yet - until it is sent the opportunity stays at Purchase Requested."
      />
      {inst.sandbox && (
        <div className="mt-3 rounded-lg border border-dashed border-warning-300 bg-warning-25 p-3 text-sm">
          <div className="mb-1 text-xs font-semibold uppercase text-warning-700">
            Insurer sandbox
          </div>
          The insurer’s API is the sandbox on this server.{' '}
          <Checkbox checked={fail} onChange={(e) => setFail(e.target.checked)}>
            Make the insurer reject the KYC
          </Checkbox>
        </div>
      )}
    </Modal>
  );
}

export function InstantSendModal({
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
  /** reload the workspace (BK priced the quote again, so its premium and version changed) */
  onLineChanged?: () => void;
}) {
  const { message } = App.useApp();
  const inst = line.instant!;
  const [channel, setChannel] = useState<'EMAIL' | 'WHATSAPP'>('EMAIL');
  const to =
    channel === 'WHATSAPP' ? line.contact?.mobile : line.contact?.email;
  // through BK: BimaSetu opens WhatsApp or the mail app with the link written in, and records the send
  const text = `Dear ${line.contact?.name || 'Sir / Madam'}, please complete the payment for your ${line.product || 'policy'} with ${inst.insurerName} (${inr(line.confirmedPremium)}) here: ${inst.link || ''}`;
  const openChannel = () => {
    if (!to || !inst.link) return;
    const href =
      channel === 'WHATSAPP'
        ? `https://wa.me/91${String(to).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(text)}`
        : `mailto:${to}?subject=${encodeURIComponent(`Payment link · ${inst.insurerName}`)}&body=${encodeURIComponent(text)}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  };
  return (
    <Modal
      open={open}
      title={inst.sentAt ? 'Payment link' : 'Send the payment link'}
      onCancel={onClose}
      okText={
        inst.viaBk
          ? `Open ${channel === 'WHATSAPP' ? 'WhatsApp' : 'email'} and mark sent`
          : inst.sentAt
            ? 'Resend link'
            : 'Send link'
      }
      okButtonProps={{ disabled: !to || inst.linkExpired }}
      confirmLoading={busy}
      onOk={async () => {
        if (inst.viaBk) openChannel();
        const res = await run('send', { channel, version: line.version });
        if (res) onClose();
      }}
    >
      <div className="mb-1 text-xs text-neutral-500">
        Payment link · generated {fmtDateTime(inst.linkAt)}
      </div>
      <div className="mb-3 flex gap-2">
        <Input readOnly value={inst.link || ''} className="font-mono" />
        <Button
          variant="secondary-neutral"
          onClick={async () =>
            (await copyText(inst.link || ''))
              ? toast.success('Link copied')
              : toast.error('Could not copy. Select the link and copy it.')
          }
        >
          <CopyOutlined /> Copy
        </Button>
      </div>
      <div className="mb-1 text-sm font-medium">Send by</div>
      <Radio.Group
        className="mb-2"
        optionType="button"
        value={channel}
        onChange={(e) => setChannel(e.target.value)}
        options={[
          { value: 'EMAIL', label: 'Email' },
          { value: 'WHATSAPP', label: 'WhatsApp' },
        ]}
      />
      <div className="mb-3 text-sm text-neutral-600">
        To {line.contact?.name || 'the contact'} ·{' '}
        {to || (
          <span className="text-error-600">
            no {channel === 'WHATSAPP' ? 'mobile' : 'email'} on file
          </span>
        )}
      </div>
      <Alert
        type={inst.sentAt ? 'success' : 'info'}
        showIcon
        message={
          inst.sentAt
            ? `Sent to ${inst.sentTo} on ${fmtDateTime(inst.sentAt)} · valid for ${inst.hoursLeft} more hours.`
            : `Valid for ${inst.hoursLeft} more hours. Sending moves the opportunity to Payment Details Shared. Payment is then detected from the insurer.`
        }
      />
    </Modal>
  );
}

export function InstantSwitchModal({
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
  /** reload the workspace (BK priced the quote again, so its premium and version changed) */
  onLineChanged?: () => void;
}) {
  const inst = line.instant!;
  const [reason, setReason] = useState<string>();
  const form = useRequestForm(line, open);
  // flow chart: a switched opportunity rejoins route 1 at Raise payment request — the request goes to the Payment desk
  // with the switch; a provisional account is verified first and the request raised after
  const withRequest = !line.accountProvisional && !!line.paymentDesk;
  return (
    <Modal
      open={open}
      title="Switch to Ops"
      onCancel={onClose}
      okText={withRequest ? 'Switch and send to Payment Ops' : 'Switch to Ops'}
      okButtonProps={{ disabled: !reason }}
      confirmLoading={busy}
      maskClosable={false}
      destroyOnHidden
      onOk={async () => {
        let payment;
        if (withRequest) {
          try {
            payment = paymentRequestBody(await form.validateFields());
          } catch {
            return;
          }
        }
        const res = await run('switch', { reason, payment, version: line.version });
        if (res) onClose();
      }}
    >
      {inst.lastError && (
        <Alert
          className="mb-3"
          type="error"
          showIcon
          message={`${inst.insurerName} returned an error`}
          description={inst.lastError}
        />
      )}
      <div className="mb-1 text-sm font-medium">Reason</div>
      <Select
        className="mb-3 w-full"
        placeholder="Choose…"
        value={reason}
        onChange={setReason}
        options={inst.switchReasons.map((r) => ({ value: r, label: r }))}
      />
      <Alert
        className="mb-3"
        type="info"
        showIcon
        message={
          withRequest
            ? 'Any link already sent is closed. The opportunity goes back to Purchase Requested and this payment request goes to Payment Ops.'
            : 'Any link already sent is closed. Get the account verified, then raise the payment request to Payment Ops.'
        }
      />
      {withRequest && (
        <Form form={form} layout="vertical">
          <PaymentRequestFields line={line} form={form} combine={false} />
        </Form>
      )}
    </Modal>
  );
}
