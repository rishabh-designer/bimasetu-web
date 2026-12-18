import { Phone, PhoneCall, XCircle } from 'lucide-react';
import { CheckRoundel } from '../../../components/ChoiceField/Roundels';
import { ChoiceField } from '../../../components/ChoiceField';
import {
  Alert,
  Checkbox,
  DatePicker,
  Form,
  Input,
  Modal,
  Select,
  Tabs,
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import {
  FieldWorkDatePicker,
  FieldWorkDateTimePicker,
  WorkDatePicker,
} from '../../../components/WorkDatePicker';
import { FieldDatePicker, FieldInput, FieldMultiSelect, FieldSelect, FieldTextarea} from '../../../components/FieldInput';
import { UploadField } from '../../../components/UploadField/UploadField';
import { useMasters } from '../../../context/AuthContext';
import { ProspectCommand } from '../../../services/prospects';
import { ProspectDetail, ProspectMeta } from '../../../services/types';
import { fmtDate, fmtDateTime, toTitleCase } from '../../../utils/format';
import { OpenForm } from '../operations';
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

type Run = (
  name: ProspectCommand,
  body: Record<string, unknown>,
  getToastText?: (r: any) => string | null,
) => Promise<any>;

const day = (d?: Dayjs | null) => (d ? d.format('YYYY-MM-DD') : undefined);

function Footer({
  onClose,
  onOk,
  busy,
  label,
  locked,
  note,
}: {
  onClose: () => void;
  onOk: () => void;
  busy: boolean;
  label: string;
  locked?: boolean;
  note?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      {note && (
        <span className="mr-auto text-left text-[12px] text-neutral-500">{note}</span>
      )}
      {!locked && (
        <Button variant="secondary-neutral" onClick={onClose}>
          Cancel
        </Button>
      )}
      <Button loading={busy} onClick={onOk}>
        {label}
      </Button>
    </div>
  );
}

function Shell({
  title,
  sub,
  open,
  busy,
  label,
  locked,
  wide,
  note,
  onClose,
  onOk,
  children,
}: {
  title: string;
  sub?: React.ReactNode;
  open: boolean;
  busy: boolean;
  label: string;
  locked?: boolean;
  wide?: boolean;
  note?: React.ReactNode;
  onClose: () => void;
  onOk: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal
      open={open}
      maskClosable={false}
      // QA 13 (decided 10 Dec): every popup has a close button, Call outcome included
      width={wide ? 720 : 520}
      title={
        <div>
          <div>{title}</div>
          {sub && (
            <div className="text-xs font-normal text-neutral-500">{sub}</div>
          )}
        </div>
      }
      onCancel={onClose}
      footer={
        <Footer
          onClose={onClose}
          onOk={onOk}
          busy={busy}
          label={label}
          locked={locked}
          note={note}
        />
      }
      destroyOnHidden
    >
      {children}
    </Modal>
  );
}

const Note = ({
  name = 'note',
  label = 'Notes - optional',
}: {
  name?: string;
  label?: string;
}) => (
  <Form.Item name={name} label={label}>
    <FieldTextarea
      placeholder="What was said"
      minRows={3} maxRows={10}
    />
  </Form.Item>
);

function MeetingFields({
  meta,
  label = 'Date and time of the consultation call',
}: {
  meta: ProspectMeta;
  label?: string;
}) {
  const form = Form.useFormInstance();
  const mode = Form.useWatch('mode', form);
  return (
    <>
      <Form.Item
        name="meetingAt"
        label={label}
        rules={[
          { required: true, message: 'Pick a date and time in the future' },
        ]}
      >
        <FieldWorkDateTimePicker />
      </Form.Item>
      <Form.Item name="mode" label="Mode" initialValue="Virtual">
        <ChoiceField
          options={meta.modes.map((m) =>
            typeof m === 'string' ? { value: m, label: m } : m,
          )}
          cols={meta.modes.length <= 2 ? 2 : 3}
        />
      </Form.Item>
      <Form.Item
        name="where"
        label={
          mode === 'In-person'
            ? 'Location'
            : mode === 'Call'
              ? 'Number to call'
              : 'Meeting link or platform'
        }
      >
        <FieldInput
          placeholder={
            mode === 'In-person'
              ? 'Office address'
              : mode === 'Call'
                ? 'Mobile number'
                : 'Google Meet, Zoom, Teams'
          }
        />
      </Form.Item>
    </>
  );
}

function PocCloseIcon() {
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
          <PocCloseIcon />
        </span>
      )}
    </span>
  );
}

function PocFields({
  prefix,
  required,
}: {
  prefix: string;
  required?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-3">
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
      <Form.Item name={[prefix, 'designation']} label="Designation">
        <FieldInput
          placeholder="Director, CFO, HR head"
          info="Their role at the company"
        />
      </Form.Item>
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
    </div>
  );
}

function PrimaryRadioGroup({
  value,
  onChange,
  options,
}: {
  value?: string;
  onChange?: (v: string) => void;
  options: { value: string; label: string; hint?: string }[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange?.(opt.value)}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-100 ${
            value === opt.value
              ? 'bg-primary-25'
              : 'bg-transparent hover:bg-primary-25/40'
          }`}
        >
          <span
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all duration-100"
            style={{
              border: value === opt.value ? 'none' : '1.5px solid #4100CF',
              backgroundColor: value === opt.value ? '#4100CF' : 'white',
              boxShadow: value === opt.value ? '0 0 0 2px #E8E2FF' : 'none',
            }}
          >
            {value === opt.value && (
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
            )}
          </span>
          <span className="text-sm font-semibold text-neutral-900">
            {opt.label}
          </span>
          {opt.hint && (
            <span className="ml-auto text-xs text-neutral-500">{opt.hint}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Every form on the prospect page. Which one is open comes from the page's `form` state. */
export default function ProspectModals({
  p,
  meta,
  form: openForm,
  busy,
  run,
  onClose,
  onOpen,
}: {
  p: ProspectDetail;
  meta: ProspectMeta;
  form: OpenForm | null;
  busy: boolean;
  run: Run;
  onClose: () => void;
  onOpen: (f: OpenForm) => void;
}) {
  const a = openForm?.action;
  const props = { p, meta, openForm: openForm!, busy, run, onClose, onOpen };
  return (
    <>
      {a === 'CALL' && <CallModal {...props} />}
      {a === 'OUTREACH' && <OutreachModal {...props} />}
      {a === 'ATTEMPT' && <AttemptModal {...props} />}
      {(a === 'BOOK' || a === 'RESCHEDULE') && <BookModal {...props} />}
      {a === 'CALL_OUTCOME' && <CallOutcomeModal {...props} />}
      {(a === 'TP_NOW' || a === 'REOPEN') && <ConfirmModal {...props} />}
      {a === 'TP_EDIT' && <TpEditModal {...props} />}
      {a === 'CLOSE' && <CloseModal {...props} />}
      {(a === 'NEW_POC' || a === 'CONTACTS') && <ContactsModal {...props} />}
      {a === 'REASSIGN' && <ReassignModal {...props} />}
      {a === 'HANDOFF' && <HandoffModal {...props} />}
    </>
  );
}

interface FormProps {
  p: ProspectDetail;
  meta: ProspectMeta;
  openForm: OpenForm;
  busy: boolean;
  run: Run;
  onClose: () => void;
  onOpen: (f: OpenForm) => void;
}

/**
 * Click-to-call. Until Ozonetel is wired the client's side is simulated here: pick up or not.
 * A placed call must be dispositioned, so the outcome form that follows has no way out.
 */
function CallModal({ p, busy, run, onClose, onOpen }: FormProps) {
  const [live, setLive] = useState(false);
  const finish = async (picked: boolean) => {
    const r = await run('call', {
      picked,
      duration: picked ? '01:42' : undefined,
    });
    if (!r) return;
    if (r.next)
      onOpen({ action: r.next, via: 'call', picked, outcomes: r.outcomes });
    else onClose();
  };
  return (
    <Modal
      open
      maskClosable={false}
      closable={!live}
      onCancel={onClose}
      footer={null}
      title="Call"
      width={440}
    >
      <style>{`
        @keyframes phone-ring {
          0%, 50%, 100% { transform: rotate(0deg); }
          10%, 30% { transform: rotate(-14deg); }
          20%, 40% { transform: rotate(14deg); }
        }
        @keyframes ring-pulse {
          0% { transform: scale(1); opacity: 0.5; }
          100% { transform: scale(2); opacity: 0; }
        }
        @keyframes beam-spin {
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
      `}</style>
      {live ? (
        <div className="relative isolate overflow-hidden rounded-2xl">
          {/* rotating gradient clipped to border hairline */}
          <div
            style={{
              position: 'absolute', inset: 0, zIndex: 2,
              padding: '0.5px',
              borderRadius: 24,
              WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
              WebkitMaskComposite: 'xor',
              mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute', top: '50%', left: '50%',
                width: 1400, height: 1400,
                background: 'conic-gradient(transparent 0% 62%, #ecfbea 72%, #a9eaa2 82%, #22c55e 90%, transparent 97% 100%)',
                transform: 'translate(-50%, -50%)',
                animation: 'beam-spin 14s linear infinite',
              }}
            />
          </div>
          {/* soft outer glow */}
          <div
            style={{
              position: 'absolute', inset: -2, zIndex: 0,
              borderRadius: 26,
              background: 'conic-gradient(transparent 0% 62%, #ecfbea 72%, #a9eaa2 82%, #22c55e 90%, transparent 97% 100%)',
              filter: 'blur(10px)',
              opacity: 0.55,
              animation: 'beam-spin 14s linear infinite',
            }}
          />
          <div className="relative z-10 flex flex-col items-center gap-3 py-4 text-center">
            <div className="relative flex h-12 w-12 items-center justify-center">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-success-25 text-success-600">
                <Phone size={20} />
              </div>
            </div>
            <div>
              <div className="text-md-sb text-neutral-900">{p.poc1.name || 'POC name not given'}</div>
              <div className="text-sm text-neutral-600">
                {p.poc1.mobile}
                {p.poc1.designation ? ` · ${p.poc1.designation}` : ''}
              </div>
            </div>
            <div className="text-sm font-medium text-success-700">
              Connected · 01:42
            </div>
            <Button variant="stroke" intent="caution" loading={busy} onClick={() => finish(true)}>
              End call
            </Button>
            <div className="text-xs text-neutral-500">
              When you end the call, record what was said.
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <div className="relative flex h-12 w-12 items-center justify-center">
            <div
              className="absolute inset-0 rounded-full bg-primary-200"
              style={{ animation: 'ring-pulse 1.4s ease-out infinite' }}
            />
            <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-primary-25 text-primary-500">
              <PhoneCall
                size={20}
                style={{ animation: 'phone-ring 1.4s ease-in-out infinite' }}
              />
            </div>
          </div>
          <div>
            <div className="text-md-sb text-neutral-900">{p.poc1.name || 'POC name not given'}</div>
            <div className="text-sm text-neutral-600">
              {p.poc1.mobile}
              {p.poc1.designation ? ` · ${p.poc1.designation}` : ''}
            </div>
          </div>
          <div className="text-sm font-medium text-warning-700">
            Ringing · placed through Ozonetel
          </div>
          <div className="text-xs text-neutral-500">
            Your phone rings first, then the client's. The call is recorded
            against this prospect.
          </div>
          <div className="mt-2 w-full rounded-lg border border-dashed border-neutral-300 p-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Simulate the client
            </div>
            <div className="flex justify-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setLive(true)}
              >
                Client picks up
              </Button>
              <Button
                size="sm"
                variant="secondary-neutral"
                loading={busy}
                onClick={() => finish(false)}
              >
                Does not pick up (DNP)
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function OutreachModal({ p, meta, openForm, busy, run, onClose }: FormProps) {
  const [form] = Form.useForm();
  const outcome = Form.useWatch('outcome', form);
  const disposition = Form.useWatch('disposition', form);
  const st = p.stage === 'MQL' ? 'mql' : 'prospect';
  const viaCall = openForm.via === 'call';
  let outcomes: [string, string][] = [
    ['contacted', 'Contacted'],
    ['not', 'Not contacted'],
  ];
  if (st === 'prospect') outcomes.push(['ni', 'Not interested']);
  if (openForm.outcomes)
    outcomes = outcomes.filter((o) => openForm.outcomes!.includes(o[0]));
  const single = outcomes.length === 1 ? outcomes[0][0] : undefined;
  const list: [string, string, string][] =
    outcome === 'ni'
      ? meta.closeReasons.map((r) => [r, r, ''] as [string, string, string])
      : outcome
        ? meta.dispositions[st][outcome] || []
        : [];
  const dnpNext = p.dnp + 1;

  const submit = async () => {
    const v = await form.validateFields();
    const r = await run(
      'outreach',
      {
        via: viaCall ? 'call' : v.via,
        outcome: v.outcome,
        disposition: v.disposition,
        reason: v.reason,
        followUpDate: day(v.followUpDate),
        renewalDate: day(v.renewalDate),
        meetingAt: v.meetingAt ? v.meetingAt.toISOString() : undefined,
        mode: v.mode,
        where: v.where,
        note: v.note,
      },
      (x) =>
        ({
          CLOSED: 'Prospect closed. You can reopen it from its page.',
          CLOSED_DNP:
            'Fourth unanswered attempt (DNP 4) - moved to Not Interested.',
          NOT_CONNECTED: `Not Connected · DNP ${x.dnp}. Try again later from the Not Connected list.`,
          REPROSPECT:
            'Marked To re-prospect. Add the new contact details once you have them.',
          MQL: `Moved to MQL - ${toTitleCase(p.company)} is contacted and qualified.`,
          TIME_PENDING: 'Moved to Time Pending until the follow-up date.',
          MEETING_SETUP: 'Call booked - moved to Meeting Set-up.',
        })[x.result as string] || 'Outreach logged',
    );
    if (r) onClose();
  };

  return (
    <Shell
      open
      wide
      locked={viaCall}
      title={viaCall ? 'Call outcome' : 'Log outreach'}
      sub={`${toTitleCase(p.company)} · ${p.poc1.name || 'POC name not given'} · ${p.stageName}`}
      busy={busy}
      label={
        outcome === 'ni'
          ? 'Close prospect'
          : disposition === 'mql'
            ? 'Move to MQL'
            : disposition === 'sched'
              ? 'Book the call'
              : 'Save'
      }
      onClose={onClose}
      onOk={submit}
    >
      {viaCall && (
        <div
          className={`mb-4 flex items-start gap-3 rounded-xl border p-4 ${openForm.picked ? 'border-success-200' : 'border-neutral-200'}`}
          style={{
            backgroundImage: openForm.picked
              ? 'linear-gradient(163deg, #FFFFFF 0%, #eef9e8 100%)'
              : 'linear-gradient(163deg, #FFFFFF 0%, #f6f7f9 100%)',
          }}
        >
          {openForm.picked ? (
            <CheckRoundel />
          ) : (
            <XCircle size={16} className="mt-0.5 shrink-0 text-neutral-400" />
          )}
          <div>
            <div className="text-[16px] font-semibold text-neutral-900">
              {openForm.picked
                ? 'Call Ended. (Picked up. Call lasted 01:42 Mins.)'
                : 'Call Ended. (Did Not Pick Up)'}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              {p.poc1.name || 'POC name not given'} · {p.poc1.mobile} · placed through Ozonetel. A placed call must be dispositioned.
            </div>
          </div>
        </div>
      )}
      <Form
        form={form}
        layout="vertical"
        className="netra-form"
        requiredMark={requiredMark}
        initialValues={{ via: 'linkedin', outcome: single }}
      >
        {!viaCall && (
          <Form.Item
            name="via"
            label="Mode"
            extra="Calls are logged from the Call button. Recorded on every attempt, so outreach by channel can be reported."
          >
            <ChoiceField
              options={meta.channels
                .filter((c) => c.code !== 'call')
                .map((c) => ({ value: c.code, label: c.name }))}
              cols={3}
            />
          </Form.Item>
        )}
        {outcomes.length > 1 && (
          <Form.Item
            name="outcome"
            label="What happened"
            rules={[{ required: true, message: 'Pick what happened' }]}
          >
            <ChoiceField
              options={outcomes.map(([value, label]) => ({ value, label }))}
              onChange={() => form.setFieldValue('disposition', undefined)}
              cols={outcomes.length <= 2 ? 2 : 3}
            />
          </Form.Item>
        )}
        {outcome && (
          <Form.Item
            name="disposition"
            label={outcome === 'ni' ? 'Close reason' : 'Disposition'}
            rules={[{ required: true, message: 'Pick one' }]}
          >
            <PrimaryRadioGroup
              options={list.map(([code, label, hint]) => ({
                value: code,
                label,
                hint: hint || undefined,
              }))}
            />
          </Form.Item>
        )}
        {disposition === 'later' && (
          <Form.Item
            name="followUpDate"
            label="Follow-up date"
            extra="It sits in Time Pending until then, shown under that month."
            rules={[{ required: true, message: 'Pick a future date' }]}
          >
            <FieldWorkDatePicker from="tomorrow" />
          </Form.Item>
        )}
        {disposition === 'future' && (
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item
              name="renewalDate"
              label="Renewal date of their current policy"
              initialValue={p.renewalDate ? dayjs(p.renewalDate) : undefined}
              rules={[{ required: true, message: 'Pick the renewal date' }]}
            >
              <FieldDatePicker />
            </Form.Item>
            <Form.Item
              name="followUpDate"
              label="Follow-up date"
              rules={[{ required: true, message: 'Pick a future date' }]}
            >
              <FieldWorkDatePicker from="tomorrow" />
            </Form.Item>
          </div>
        )}
        {disposition === 'sched' && <MeetingFields meta={meta} />}
        {disposition === 'torp' && outcome === 'contacted' && (
          <Form.Item
            name="reason"
            label="Reason"
            rules={[{ required: true, message: 'Pick the reason' }]}
          >
            <PrimaryRadioGroup
              options={meta.reprospectReasons.map((r) => ({ value: r, label: r }))}
            />
          </Form.Item>
        )}
        {(disposition === 'unreach' || disposition === 'dna') && (
          <Alert
            className="mb-4"
            showIcon
            type={dnpNext >= meta.dnpLimit ? 'error' : 'info'}
            message={
              dnpNext >= meta.dnpLimit
                ? `This is the fourth unanswered attempt (DNP ${meta.dnpLimit}). The prospect moves to Not Interested.`
                : `This adds DNP ${dnpNext} and moves the prospect to Not Connected.`
            }
          />
        )}
        {(disposition === 'torp' || disposition === 'invalid') && (
          <Alert
            className="mb-4"
            showIcon
            type="warning"
            message="The prospect is marked To re-prospect. Until you add the new contact details, that is the only action on it; it then comes back as a new prospect."
          />
        )}
        <Note />
      </Form>
    </Shell>
  );
}

function AttemptModal({ p, meta, busy, run, onClose, onOpen }: FormProps) {
  const [form] = Form.useForm();
  const d = Form.useWatch('disposition', form);
  const next =
    p.dnp + 1 >= meta.dnpLimit
      ? `DNP ${meta.dnpLimit} · moves to Not Interested`
      : `Adds DNP ${p.dnp + 1}`;
  const back =
    meta.stages.find((s) => s.code === p.bucketFrom)?.name || 'Prospect';
  const submit = async () => {
    const v = await form.validateFields();
    const r = await run('attempt', v, (x) =>
      x.result === 'CONNECTED'
        ? 'Connected - now log what was said.'
        : x.result === 'CLOSED_DNP'
          ? 'Fourth unanswered attempt - moved to Not Interested.'
          : `DNP ${x.dnp} logged.`,
    );
    if (!r) return;
    if (r.result === 'CONNECTED' && r.next) {
      onOpen({
        action: r.next,
        outcomes:
          r.next === 'OUTREACH'
            ? r.prospect.stage === 'PROSPECT'
              ? ['contacted', 'ni']
              : ['contacted']
            : undefined,
      });
    } else onClose();
  };
  return (
    <Shell
      open
      title="Log Another Attempt"
      sub={`${toTitleCase(p.company)} · ${p.poc1.name || 'POC name not given'} · DNP ${p.dnp}`}
      busy={busy}
      label={d === 'conn' ? 'Mark connected' : 'Save attempt'}
      onClose={onClose}
      onOk={submit}
    >
      <Form
        form={form}
        layout="vertical"
        className="netra-form"
        requiredMark={requiredMark}
        initialValues={{ via: 'call' }}
      >
        <Form.Item name="via" label="How you reached out">
          <ChoiceField
            options={meta.channels.map((c) => ({ value: c.code, label: c.name }))}
            cols={meta.channels.length <= 2 ? 2 : meta.channels.length === 3 ? 3 : 4}
          />
        </Form.Item>
        <Form.Item
          name="disposition"
          label="What happened"
          rules={[{ required: true, message: 'Pick what happened' }]}
        >
          <PrimaryRadioGroup
            options={[
              { value: 'dna', label: 'Did not answer call', hint: next },
              { value: 'unreach', label: 'Currently unreachable', hint: next },
              { value: 'conn', label: 'Connected', hint: `Back to ${back}, then log what was said` },
            ]}
          />
        </Form.Item>
        <Note />
      </Form>
    </Shell>
  );
}

function BookModal({ p, meta, openForm, busy, run, onClose }: FormProps) {
  const [form] = Form.useForm();
  const resched = openForm.action === 'RESCHEDULE';
  const submit = async () => {
    const v = await form.validateFields();
    const body = {
      meetingAt: v.meetingAt.toISOString(),
      mode: v.mode,
      where: v.where,
      note: v.note,
      why: v.why,
    };
    const r = await run(resched ? 'reschedule' : 'book', body, () =>
      resched
        ? `Rescheduled to ${fmtDateTime(body.meetingAt)}`
        : p.stage === 'MQL'
          ? 'Consultation booked - moved to Meeting Set-up.'
          : `Call booked · ${fmtDateTime(body.meetingAt)}`,
    );
    if (r) onClose();
  };
  return (
    <Shell
      open
      locked={openForm.via === 'call' && !resched}
      title={resched ? 'Reschedule the call' : 'Schedule the consultation'}
      sub={
        resched && p.meetingAt
          ? `Booked for ${fmtDateTime(p.meetingAt)} · ${p.meetingMode}`
          : `${toTitleCase(p.company)} · ${p.poc1.name || 'POC name not given'}`
      }
      busy={busy}
      label={resched ? 'Reschedule' : 'Book the call'}
      onClose={onClose}
      onOk={submit}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={
          resched
            ? { mode: p.meetingMode || 'Virtual', where: p.meetingWhere }
            : { mode: 'Virtual', where: undefined }
        }
      >
        <MeetingFields
          meta={meta}
          label={resched ? 'New date and time' : 'Date and time'}
        />
        {resched ? (
          <>
            <Form.Item name="why" label="Why - optional">
              <Input placeholder="Client travelling" />
            </Form.Item>
            <div className="text-xs text-neutral-500">
              No limit on reschedules. Every change is kept in the reschedule
              history.
            </div>
          </>
        ) : (
          <Note />
        )}
      </Form>
    </Shell>
  );
}

function CallOutcomeModal({
  p,
  meta,
  openForm,
  busy,
  run,
  onClose,
}: FormProps) {
  const [form] = Form.useForm();
  const d = Form.useWatch('disposition', form);
  const submit = async () => {
    const v = await form.validateFields();
    const r = await run(
      'call-outcome',
      {
        disposition: v.disposition,
        mom: v.mom,
        meetingAt: v.meetingAt ? v.meetingAt.toISOString() : undefined,
        closeReason: v.closeReason,
        note: v.note,
      },
      (x) =>
        ({
          MEETING_DONE:
            'Moved to Meeting Completed - hand it off when you are ready.',
          RESCHEDULED: 'Rescheduled.',
          CLOSED: 'Prospect closed. You can reopen it.',
        })[x.result as string] || 'Follow-up logged',
    );
    if (r) onClose();
  };
  return (
    <Shell
      open
      wide
      locked={openForm.via === 'call'}
      title="Record the Call Outcome"
      sub={
        p.meetingAt
          ? `${toTitleCase(p.company)} · ${fmtDateTime(p.meetingAt)} · ${p.meetingMode}`
          : p.company
      }
      busy={busy}
      label={
        (
          {
            done: 'Move to Meeting Completed',
            resch: 'Reschedule',
            noshow: 'Reschedule',
            cancel: 'Close as not interested',
          } as Record<string, string>
        )[d] || 'Save'
      }
      onClose={onClose}
      onOk={submit}
    >
      <Form form={form} layout="vertical" className="netra-form" requiredMark={requiredMark}>
        <Form.Item
          name="disposition"
          label="Disposition"
          rules={[{ required: true, message: 'Pick the outcome' }]}
        >
          <PrimaryRadioGroup
            options={meta.callOutcomes.map(([code, label, hint]) => ({ value: code, label, hint }))}
          />
        </Form.Item>
        {d === 'done' && (
          <Form.Item
            name="mom"
            label="Meeting notes (minutes of meeting)"
            extra="Shared with Sales or the RM at handoff."
            rules={[
              {
                required: true,
                whitespace: true,
                message: 'Add the meeting notes',
              },
            ]}
          >
            <FieldTextarea
              minRows={5} maxRows={10}
              placeholder="Products they need, sums insured, current insurer, timelines"
            />
          </Form.Item>
        )}
        {(d === 'resch' || d === 'noshow') && (
          <Form.Item
            name="meetingAt"
            label="New date and time"
            extra={
              d === 'noshow'
                ? 'The meeting is rescheduled to this time; the no-show is kept in the reschedule history.'
                : undefined
            }
            rules={[
              { required: true, message: 'Pick a date and time in the future' },
            ]}
          >
            <FieldWorkDateTimePicker />
          </Form.Item>
        )}
        {d === 'cancel' && (
          <Form.Item
            name="closeReason"
            label="Close reason"
            rules={[{ required: true, message: 'Pick a reason' }]}
          >
            <PrimaryRadioGroup
              options={meta.closeReasons.map((r) => ({ value: r, label: r }))}
            />
          </Form.Item>
        )}
        {d !== 'done' && <Note />}
      </Form>
    </Shell>
  );
}

function ConfirmModal({ p, meta, openForm, busy, run, onClose }: FormProps) {
  const tpNow = openForm.action === 'TP_NOW';
  const back =
    meta.stages.find((s) => s.code === p.bucketFrom)?.name || 'Prospect';
  const submit = async () => {
    const r = await run(tpNow ? 'tp-now' : 'reopen', {}, () =>
      tpNow
        ? 'Moved to Meeting Set-up - book the consultation call next.'
        : `Reopened - back in ${back}.`,
    );
    if (r) onClose();
  };
  return (
    <Shell
      open
      title={tpNow ? 'Move to Meeting Set-up now' : 'Reopen this prospect'}
      sub={
        tpNow
          ? `Parked until ${fmtDate(p.tpAt)}`
          : `Closed ${fmtDate(p.closedAt)} · ${p.closeReason}`
      }
      busy={busy}
      label={tpNow ? 'Move to Meeting Set-up' : 'Reopen'}
      onClose={onClose}
      onOk={submit}
    >
      <div className="text-sm text-neutral-700">
        {tpNow
          ? 'It leaves Time Pending and lands in Meeting Set-up with no call booked. Book the call from there.'
          : `It goes back to ${back}, where it was when it was closed.`}
      </div>
    </Shell>
  );
}

function TpEditModal({ p, busy, run, onClose }: FormProps) {
  const [form] = Form.useForm();
  const submit = async () => {
    const v = await form.validateFields();
    const r = await run(
      'tp-edit',
      { followUpDate: day(v.followUpDate), note: v.note },
      () => `Follow up ${fmtDate(day(v.followUpDate))}`,
    );
    if (r) onClose();
  };
  return (
    <Shell
      open
      title="Change the Follow-Up Date"
      sub={`Now ${fmtDate(p.tpAt)}`}
      busy={busy}
      label="Save date"
      onClose={onClose}
      onOk={submit}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="followUpDate"
          label="New follow-up date"
          rules={[{ required: true, message: 'Pick a future date' }]}
        >
          <WorkDatePicker from="tomorrow" />
        </Form.Item>
        <Note />
      </Form>
    </Shell>
  );
}

function CloseModal({ p, meta, busy, run, onClose }: FormProps) {
  const [form] = Form.useForm();
  const submit = async () => {
    const v = await form.validateFields();
    const r = await run('close', v, () => 'Prospect closed');
    if (r) onClose();
  };
  return (
    <Shell
      open
      title="Close as Not Interested"
      sub={toTitleCase(p.company)}
      busy={busy}
      label="Close prospect"
      onClose={onClose}
      onOk={submit}
    >
      <Form form={form} layout="vertical" className="netra-form" requiredMark={requiredMark}>
        <Form.Item
          name="closeReason"
          label="Close reason"
          rules={[{ required: true, message: 'Pick a reason' }]}
        >
          <PrimaryRadioGroup
            options={meta.closeReasons.map((r) => ({ value: r, label: r }))}
          />
        </Form.Item>
        <Note />
      </Form>
    </Shell>
  );
}

const ADD_POC_TAB = '__add__';

function ContactsModal({ p, openForm, busy, run, onClose }: FormProps) {
  const [form] = Form.useForm();
  const repro = openForm.action === 'NEW_POC';

  const initialKeys: ['a'] | ['a', 'b'] = p.poc2?.name ? ['a', 'b'] : ['a'];
  const [pocKeys, setPocKeys] = useState<('a' | 'b')[]>(initialKeys);
  const [activeKey, setActiveKey] = useState<string>('a');
  const [removePending, setRemovePending] = useState(false);

  const handleTabChange = (key: string) => {
    if (key === ADD_POC_TAB) {
      setPocKeys(['a', 'b']);
      setActiveKey('b');
    } else {
      setActiveKey(key);
    }
  };

  const removePoc = () => {
    setPocKeys(['a']);
    setActiveKey('a');
    form.resetFields([['b', 'name'], ['b', 'mobile'], ['b', 'designation'], ['b', 'email']]);
  };

  const hasFilledB = () => {
    const v = form.getFieldValue('b') ?? {};
    return !!(v.name || v.mobile || v.designation || v.email);
  };

  const tryRemovePoc = () => {
    if (hasFilledB()) {
      setRemovePending(true);
    } else {
      removePoc();
    }
  };

  const tabItems = [
    {
      key: 'a',
      label: <PocTabLabel label="Primary POC" removable={false} onRemove={() => {}} />,
      children: <PocFields prefix="a" required />,
      closable: false,
    },
    ...(pocKeys.includes('b')
      ? [{
          key: 'b',
          label: <PocTabLabel label="POC 2" removable onRemove={tryRemovePoc} />,
          children: <PocFields prefix="b" />,
          closable: false,
        }]
      : [{
          key: ADD_POC_TAB,
          label: '+ Add POC',
          children: null,
          closable: false,
        }]),
  ];

  const submit = async () => {
    const v = await form.validateFields();
    const r = repro
      ? await run(
          'new-poc',
          v.a,
          () => `Re-prospected - back as a new prospect with ${v.a.name}.`,
        )
      : await run(
          'contacts',
          {
            poc1: v.a,
            poc2: pocKeys.includes('b') && v.b?.name ? v.b : null,
          },
          () => 'Contacts saved',
        );
    if (r) onClose();
  };

  return (
    <>
      <Modal
        open={removePending}
        width={380}
        maskClosable={false}
        closable={false}
        style={{ top: '30vh' }}
        title="Remove this contact?"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary-neutral" onClick={() => setRemovePending(false)}>
              Keep
            </Button>
            <Button onClick={() => { setRemovePending(false); removePoc(); }}>
              Remove
            </Button>
          </div>
        }
      >
        <p className="text-sm text-side-ink mb-2">
          POC 2 has information entered. Removing it will discard all details for this contact.
        </p>
      </Modal>

      <Shell
        open
        wide
        title={repro ? 'Add contact details' : 'Contacts'}
        sub={repro ? `${toTitleCase(p.company)} · ${p.reprospect}` : toTitleCase(p.company)}
        busy={busy}
        label={repro ? 'Re-prospect' : 'Save contacts'}
        onClose={onClose}
        onOk={submit}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={repro ? {} : { a: p.poc1, b: p.poc2 || {} }}
        >
          {repro && (
            <Alert
              className="mb-4"
              type="info"
              message={`The old contact, ${p.poc1.name || 'POC name not given'}, stays in the activity trail. The prospect is marked Re-prospected and starts again at Prospect.`}
            />
          )}
          {repro ? (
            <PocFields prefix="a" required />
          ) : (
            <Tabs
              className="mb-2"
              activeKey={activeKey}
              onChange={handleTabChange}
              items={tabItems}
            />
          )}
        </Form>
      </Shell>
    </>
  );
}

function ReassignModal({ p, busy, run, onClose }: FormProps) {
  const [form] = Form.useForm();
  // the API lists only executives in this manager's team
  const abms = p.reassignTo || [];
  const submit = async () => {
    const v = await form.validateFields();
    const r = await run(
      'reassign',
      v,
      () => `Reassigned to ${abms.find((u) => u.id === v.ownerId)?.name}`,
    );
    if (r) onClose();
  };
  return (
    <Shell
      open
      title="Reassign Prospect"
      sub={`${toTitleCase(p.company)} · owned by ${p.ownerName}`}
      busy={busy}
      label="Reassign"
      onClose={onClose}
      onOk={submit}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="ownerId"
          label="New owner"
          rules={[{ required: true, message: 'Pick an ABM user' }]}
        >
          <Select
            placeholder="Pick an ABM user"
            options={abms.map((u) => ({ value: u.id, label: u.name }))}
          />
        </Form.Item>
        <div className="text-xs text-neutral-500">
          The prospect keeps its stage, bucket and history. Only the owner
          changes.
        </div>
      </Form>
    </Shell>
  );
}

/** Hand-off: one opportunity per product, each with its own owner (Sales or an RM), at New Lead. */
function HandoffModal({ p, busy, run, onClose }: FormProps) {
  const masters = useMasters();
  const [form] = Form.useForm();
  const productIds: number[] = Form.useWatch('productIds', form) || [];
  const customer = p.customer && p.customer.isCustomer ? p.customer : null;
  const sellers = masters.users.filter(
    (u) => u.canOwn && (u.role === 'EXEC' || u.role === 'RM'),
  );
  const ownerOptions = [
    {
      label: 'Sales',
      options: sellers
        .filter((u) => u.role === 'EXEC')
        .map((u) => ({ value: u.id, label: u.name })),
    },
    {
      label: 'Relationship managers',
      options: sellers
        .filter((u) => u.role === 'RM')
        .map((u) => ({ value: u.id, label: u.name })),
    },
  ];
  const productName = (id: number) =>
    masters.products.find((x) => x.id === id)?.name || '';

  useEffect(() => {
    if (p.productId && p.renewalDate)
      form.setFieldValue(
        ['items', p.productId, 'renewalDate'],
        dayjs(p.renewalDate),
      );
  }, [p.productId, p.renewalDate, form]);

  const submit = async () => {
    let v: Awaited<ReturnType<typeof form.validateFields>>;
    try { v = await form.validateFields(); } catch { return; }
    const products = (v.productIds as number[]).map((id) => {
      const it = (v.items || {})[id] || {};
      return {
        productId: id,
        ownerId: customer ? customer.ownerId : it.ownerId,
        renewalDate: day(it.renewalDate),
        policyDoc: it.policyDoc,
      };
    });
    const r = await run(
      'handoff',
      {
        pocName: v.pocName,
        pocMobile: v.pocMobile,
        pocEmail: v.pocEmail,
        includePoc2: !!v.includePoc2,
        mom: v.mom,
        products,
      },
      (x) =>
        `${x.opportunities.length} ${x.opportunities.length === 1 ? 'opportunity' : 'opportunities'} created in BimaSetu - each at New Lead, marked “Sourced by ABM: ${p.ownerName}”.`,
    );
    if (r) onClose();
  };

  return (
    <Shell
      open
      wide
      title="Hand Off to Sales or RM"
      sub={`${toTitleCase(p.company)} · one opportunity is created for each product`}
      busy={busy}
      label={
        productIds.length > 1
          ? `Create ${productIds.length} opportunities`
          : 'Hand off'
      }
      note={`The company is matched against existing accounts in BimaSetu. Each opportunity starts at New Lead with its owner and stores "Sourced by ABM: ${p.ownerName}". An opportunity given to an RM stays with the RM through payment.`}
      onClose={onClose}
      onOk={submit}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          pocName: p.poc1.name || '',
          pocMobile: p.poc1.mobile,
          pocEmail: p.poc1.email,
          mom: p.mom,
          productIds: p.productId ? [p.productId] : [],
          includePoc2: !!p.poc2,
        }}
      >
        <div className="mb-2 text-sm font-semibold text-neutral-900">
          Point of contact on the opportunities
        </div>
        <div className="grid grid-cols-3 gap-x-3">
          <Form.Item
            name="pocName"
            label="POC name"
            rules={[{ required: true, message: 'Enter the name' }]}
          >
            <FieldInput
              placeholder="Full name"
              info="Name of the contact on the opportunity"
            />
          </Form.Item>
          <Form.Item
            name="pocMobile"
            label="POC contact number"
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
              info="10-digit Indian mobile number"
            />
          </Form.Item>
          <Form.Item
            name="pocEmail"
            label="POC email ID"
            rules={[
              { required: true, message: 'Mandatory at handoff' },
              emailRule,
            ]}
          >
            <FieldInput
              type="email"
              inputMode="email"
              placeholder="name@company.com"
              info="Work email sent to the opportunity owner"
            />
          </Form.Item>
        </div>
        {p.poc2 && (
          <Form.Item name="includePoc2" valuePropName="checked">
            <Checkbox>
              Also add <b>{p.poc2.name}</b> (secondary POC) as a second contact
            </Checkbox>
          </Form.Item>
        )}
        <Form.Item
          name="productIds"
          label="Products the customer wants"
          extra={
            productIds.length > 1
              ? `${productIds.length} opportunities will be created on ${toTitleCase(p.company)}, each with its own owner.`
              : 'Pick one or more. Each becomes its own opportunity.'
          }
          rules={[{ required: true, message: 'Pick at least one product' }]}
          getValueProps={(v: number[] | undefined) => ({ value: v?.map(String) })}
          normalize={(v: string[]) => v?.map(Number)}
        >
          <FieldMultiSelect
            placeholder="Pick products"
            options={masters.products.map((x) => ({
              value: String(x.id),
              label: x.name,
            }))}
            info="Each selected product creates its own opportunity"
          />
        </Form.Item>
        {customer && (
          <Alert
            className="mb-4"
            type="info"
            message="Existing customer"
            description={`${toTitleCase(p.company)} is already a customer. Every opportunity goes to its RM, ${customer.ownerName}, with ${customer.abmName} as ABM.`}
          />
        )}
        {productIds.map((id) => (
          <div
            key={id}
            className="mb-3 rounded-lg border border-neutral-200 p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900">
                {productName(id)}
              </span>
              <span className="text-xs text-neutral-500">New Lead</span>
            </div>
            <div className="grid grid-cols-2 gap-x-3">
              {customer ? (
                <Form.Item label="Owner">
                  <div className="text-sm">
                    {customer.ownerName}{' '}
                    <span className="text-neutral-500">
                      · RM of this customer
                    </span>
                  </div>
                </Form.Item>
              ) : (
                <Form.Item
                  name={['items', id, 'ownerId']}
                  label="Owner"
                  rules={[{ required: true, message: 'Pick an owner' }]}
                  getValueProps={(v: number | undefined) => ({ value: v != null ? String(v) : undefined })}
                  normalize={(v: string | undefined) => v != null ? Number(v) : undefined}
                >
                  <FieldSelect
                    placeholder="Pick an owner"
                    showSearch
                    searchPlaceholder="Search owners…"
                    options={sellers.map((u) => ({ value: String(u.id), label: u.name }))}
                  />
                </Form.Item>
              )}
              <Form.Item
                name={['items', id, 'renewalDate']}
                label="Renewal date of the existing policy"
              >
                <FieldDatePicker />
              </Form.Item>
            </div>
            <Form.Item
              name={['items', id, 'policyDoc']}
              label="Existing policy document"
              className="mb-0"
            >
              <PolicyFile />
            </Form.Item>
          </div>
        ))}
        <Form.Item name="mom" label="Meeting notes shared with the owners">
          <FieldTextarea minRows={3} maxRows={10} />
        </Form.Item>
      </Form>
    </Shell>
  );
}

function PolicyFile({
  value,
  onChange,
}: {
  value?: string;
  onChange?: (v?: string) => void;
}) {
  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2">
        <span className="min-w-0 flex-1 truncate text-sm text-neutral-700">
          {value}
        </span>
        <button
          type="button"
          className="shrink-0 text-xs font-semibold text-neutral-500 hover:text-red-500"
          onClick={() => onChange?.(undefined)}
        >
          Remove
        </button>
      </div>
    );
  }
  return (
    <UploadField
      title="Choose a policy document"
      hint="PDF, JPG, or PNG · up to 10 MB"
      accept=".pdf,.jpg,.jpeg,.png"
      validate={() => null}
      onFile={(f) => onChange?.(f.name)}
    />
  );
}
