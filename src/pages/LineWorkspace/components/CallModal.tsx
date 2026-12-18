import { PhoneOutlined } from '@ant-design/icons';
import { Alert, DatePicker, Form, Input, Modal, Radio, Select } from 'antd';
import tickValid from '../../../assets/field/tick-valid.svg';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import Button from '../../../components/Button';
import { useMasters } from '../../../context/AuthContext';
import { useWorkCalendar } from '../../../hooks/useWorkCalendar';
import { LogCallPayload } from '../../../services/lines';
import { LineWorkspace } from '../../../services/types';
import {
  mobileInputProps,
  mobileRule,
  normalizeMobile,
} from '../../../utils/validation';

type SwitchResult = 'CONNECTED' | 'NO_ANSWER' | 'BUSY' | 'UNREACHABLE';

const SWITCH: { code: SwitchResult; label: string; connected: boolean }[] = [
  { code: 'CONNECTED', label: 'Connected', connected: true },
  { code: 'NO_ANSWER', label: 'No answer', connected: false },
  { code: 'BUSY', label: 'Busy', connected: false },
  {
    code: 'UNREACHABLE',
    label: 'Switched off / unreachable',
    connected: false,
  },
];

/** The six outcomes, the same at every call stage after First contact (prototype §4). */
const OUTCOMES: {
  code: NonNullable<LogCallPayload['outcome']>;
  label: string;
  desc: string;
}[] = [
  {
    code: 'DECIDED',
    label: 'Customer decided - update stage',
    desc: 'You move the stage with the stage actions. No new call task.',
  },
  {
    code: 'CALLBACK',
    label: 'Call back later',
    desc: 'Date and time · a call task on that date',
  },
  {
    code: 'CUSTOMER_ACT',
    label: 'Customer to act',
    desc: 'Date and time, and a note · a call task on that date',
  },
  {
    code: 'NEW_POC',
    label: 'New POC',
    desc: 'Name, number, designation · the contact is updated · a call task to the new contact',
  },
  {
    code: 'NOT_INTERESTED',
    label: 'Not interested',
    desc: 'Lost reason · the status goes to Lost from the call',
  },
  {
    code: 'DEFERRED',
    label: 'Deferred',
    desc: 'Revisit date · Time Pending from the call, and a call task on that date',
  },
];

/**
 * Click-to-call and manual logging (PRD §5.1, prototype §4 · feedback #7). A call can be made at every stage.
 * At New Lead it is First contact (the v73 dispositions). After that: Not connected — the call task closes and
 * the next is created — or a connected call and one of six outcomes. A placed call must be logged: once the
 * switch reports back the pop-up cannot be dismissed until an outcome is logged. Dates offer working time only.
 */
export default function CallModal({
  line,
  open,
  mode,
  taskId,
  busy,
  onClose,
  onSubmit,
}: {
  line: LineWorkspace;
  open: boolean;
  mode: 'CLICK_TO_CALL' | 'MANUAL';
  taskId?: number | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (p: LogCallPayload) => Promise<boolean>;
}) {
  const masters = useMasters();
  const wc = useWorkCalendar();
  const [form] = Form.useForm();
  const [switchResult, setSwitchResult] = useState<SwitchResult | null>(null);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const pick = Form.useWatch('pick', form);
  const firstContact = line.stage === 1;

  useEffect(() => {
    if (open) {
      form.resetFields();
      setSwitchResult(null);
      setStartedAt(Date.now());
    }
  }, [open, form]);

  const placed = mode === 'CLICK_TO_CALL' && !!switchResult;
  const connected = SWITCH.find((s) => s.code === switchResult)?.connected;
  const task =
    line.tasks.find((t) => t.id === taskId) ||
    line.tasks.find((t) => t.isCall && !t.doneAt);

  /** First contact: the dispositions; later: Not connected and the six outcomes. A placed call follows the switch. */
  const options = useMemo(() => {
    const follow = (c: boolean) =>
      mode !== 'CLICK_TO_CALL' || !switchResult || c === connected;
    if (firstContact)
      return masters.dispositions
        .filter((d) => follow(d.connected))
        .map((d) => ({
          code: d.code,
          label: d.label,
          desc: `${d.connected ? 'connected' : 'no connect'}`,
        }));
    return [
      ...(follow(false)
        ? [
            {
              code: 'NOT_CONNECTED',
              label: 'Not connected',
              desc: 'The call task closes and the next one is created',
            },
          ]
        : []),
      ...(follow(true) ? OUTCOMES : []),
    ];
  }, [masters, mode, switchResult, connected, firstContact]);

  const finish = async (v: any) => {
    const payload: LogCallPayload = {
      mode,
      switchResult: mode === 'CLICK_TO_CALL' ? switchResult! : undefined,
      taskId: task?.id,
      durationSec:
        mode === 'CLICK_TO_CALL'
          ? Math.round((Date.now() - startedAt) / 1000)
          : undefined,
      version: line.version,
    };
    if (firstContact) payload.disposition = v.pick;
    else payload.outcome = v.pick;
    if (v.callbackAt) payload.callbackAt = v.callbackAt.toISOString();
    if (v.note) payload.note = v.note;
    if (v.lostReason) payload.lostReason = v.lostReason;
    if (v.revisitOn) payload.revisitOn = v.revisitOn.format('YYYY-MM-DD');
    if (v.pocName)
      payload.poc = {
        name: v.pocName,
        mobile: v.pocMobile,
        email: v.pocEmail,
        designation: v.pocDesignation,
      };
    if (await onSubmit(payload)) onClose();
  };

  const futureWorking = {
    validator: (_: unknown, v: dayjs.Dayjs) =>
      !v || v.isAfter(dayjs())
        ? Promise.resolve()
        : Promise.reject(new Error('Pick a time in the future')),
  };
  const timePicker = (name: string, label: string, extra: string) => (
    <Form.Item
      name={name}
      label={label}
      extra={`${extra}${wc.hint ? ` · ${wc.hint}` : ''}`}
      rules={[
        { required: true, message: 'Pick a date and time' },
        futureWorking,
      ]}
    >
      <DatePicker
        showTime={{ format: 'HH:mm', minuteStep: 15 }}
        format="D MMM YYYY HH:mm"
        className="w-full"
        showNow={false}
        disabledDate={(d) => wc.disabledDate(d)}
        disabledTime={(d) => wc.disabledTime(d)}
      />
    </Form.Item>
  );

  const waitingForSwitch = mode === 'CLICK_TO_CALL' && !switchResult;
  const pocNeedsEmail = firstContact;
  return (
    <Modal
      maskClosable={false}
      open={open}
      width={620}
      title={
        firstContact
          ? 'First contact'
          : mode === 'CLICK_TO_CALL'
            ? 'Call'
            : 'Log a call'
      }
      // QA 13 (decided 10 Dec): every popup has a close button, the call screens included
      onCancel={onClose}
      destroyOnHidden
      footer={
        waitingForSwitch ? null : (
          <div className="flex justify-end gap-2">
            {!placed && (
              <Button variant="secondary-neutral" onClick={onClose}>
                Cancel
              </Button>
            )}
            <Button
              loading={busy}
              disabled={!pick}
              onClick={() => form.submit()}
            >
              Log the outcome
            </Button>
          </div>
        )
      }
    >
      <div className="mb-4 flex items-center gap-3 rounded-lg bg-neutral-50 p-3">
        <PhoneOutlined className="text-lg text-primary-400" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-neutral-900">
            {line.contact?.name || 'No contact on this opportunity'}
          </div>
          <div className="text-xs text-neutral-500">
            {line.contact?.mobile || 'no number'} · {line.stageName}
            {task ? ` · task ${task.code} “${task.title}”` : ''}
          </div>
        </div>
      </div>

      {waitingForSwitch ? (
        <>
          <div className="mb-3 text-sm text-neutral-700">
            Click-to-call rings {line.contact?.mobile || 'the number on file'}{' '}
            from your number. Record what the switch reported when it ends.
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SWITCH.map((s) => (
              <Button
                key={s.code}
                variant={s.connected ? 'primary' : 'secondary-neutral'}
                onClick={() => setSwitchResult(s.code)}
              >
                {s.label}
              </Button>
            ))}
          </div>
          <Button variant="link-neutral" className="mt-3" onClick={onClose}>
            Cancel - the call was not placed
          </Button>
        </>
      ) : (
        <Form
          form={form}
          layout="vertical"
          onFinish={finish}
        >
          {placed && (
            <Alert
              className="mb-3"
              type="info"
              showIcon
              message={
                connected
                  ? 'The call connected and is on the record. Pick what happened - this cannot be skipped.'
                  : 'The call did not connect. Log it - the next call task is created.'
              }
            />
          )}
          <Form.Item
            name="pick"
            label="Outcome"
            rules={[{ required: true, message: 'Pick what happened' }]}
          >
            <Radio.Group className="flex flex-col gap-2">
              {options.map((d) => (
                <Radio key={d.code} value={d.code}>
                  <span className="font-medium">{d.label}</span>{' '}
                  <span className="text-xs text-neutral-500">{d.desc}</span>
                </Radio>
              ))}
            </Radio.Group>
          </Form.Item>

          {(pick === 'POC' || pick === 'NEW_POC') && (
            <div className="rounded-lg border border-neutral-200 p-3">
              <div className="mb-2 text-xs text-neutral-500">
                They become a contact on the account and the contact on this
                opportunity.
              </div>
              <div className="grid gap-x-3 md:grid-cols-2">
                <Form.Item
                  name="pocName"
                  label="Name"
                  rules={[
                    {
                      required: true,
                      message: 'Who should we be speaking to?',
                    },
                  ]}
                >
                  <Input />
                </Form.Item>
                <Form.Item
                  name="pocMobile"
                  label="Number"
                  normalize={normalizeMobile}
                  rules={[
                    { required: true, message: 'Enter the number' },
                    mobileRule,
                  ]}
                >
                  <Input {...mobileInputProps} />
                </Form.Item>
                <Form.Item
                  name="pocDesignation"
                  label="Designation"
                  rules={[
                    { required: !pocNeedsEmail, message: 'Their designation' },
                  ]}
                >
                  <Input />
                </Form.Item>
                <Form.Item
                  name="pocEmail"
                  label={pocNeedsEmail ? 'Email' : 'Email - optional'}
                  rules={[
                    {
                      required: pocNeedsEmail,
                      type: 'email',
                      message: 'An email is needed',
                    },
                  ]}
                >
                  <Input />
                </Form.Item>
              </div>
            </div>
          )}
          {pick === 'CALLBACK' &&
            timePicker(
              'callbackAt',
              'Call back on',
              'The call task is due exactly then',
            )}
          {pick === 'CUSTOMER_ACT' && (
            <>
              {timePicker(
                'callbackAt',
                'Next call on',
                'The call task is due exactly then',
              )}
              <Form.Item
                name="note"
                label="What the customer has to do"
                rules={[
                  { required: true, message: 'Say what they have to do' },
                ]}
              >
                <Input placeholder="Send the signed proposal form · pay by Friday · share the KYC documents" />
              </Form.Item>
            </>
          )}
          {pick === 'NOT_INTERESTED' && (
            <Form.Item
              name="lostReason"
              label="Lost reason"
              extra="The status goes to Lost from the call. The stage is kept."
              rules={[{ required: true, message: 'Pick a reason' }]}
            >
              <Select
                placeholder="Choose a reason"
                options={masters.reasons.lost.map((r) => ({
                  value: r,
                  label: r,
                }))}
              />
            </Form.Item>
          )}
          {pick === 'DEFERRED' && (
            <Form.Item
              name="revisitOn"
              label="Revisit on"
              extra={`Time Pending until then, with a call task that morning${wc.hint ? ` · ${wc.hint}` : ''}`}
              rules={[{ required: true, message: 'Pick a revisit date' }]}
            >
              <DatePicker
                className="w-full"
                format="D MMM YYYY"
                disabledDate={(d) => wc.disabledDate(d, { from: 'tomorrow' })}
              />
            </Form.Item>
          )}
          {pick === 'DISCOVERY' && (
            <div className="flex items-center gap-2 rounded-2xl bg-side-success-subtle px-3 py-2 text-sm text-neutral-800">
              <img src={tickValid} alt="" className="size-4 shrink-0" />
              The requirement questions open next.
            </div>
          )}
          {pick === 'DECIDED' && (
            <Alert
              type="info"
              showIcon
              message="No new call task at this stage. Move the stage with the stage actions - the new stage’s tasks start then."
            />
          )}
        </Form>
      )}
    </Modal>
  );
}
