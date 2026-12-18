import { Alert, Form, Input, Modal, Radio, Select } from 'antd';
import { useEffect, useMemo } from 'react';
import Button from '../../../components/Button';
import {
  WorkDatePicker,
  WorkDateTimePicker,
} from '../../../components/WorkDatePicker';
import { useAuth, useMasters } from '../../../context/AuthContext';
import { LineWorkspace } from '../../../services/types';
import { inr } from '../../../utils/format';
import { FieldTextarea } from '../../../components/FieldInput';

function Footer({
  onClose,
  onOk,
  busy,
  label,
}: {
  onClose: () => void;
  onOk: () => void;
  busy: boolean;
  label: string;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="secondary-neutral" onClick={onClose}>
        Cancel
      </Button>
      <Button loading={busy} onClick={onOk}>
        {label}
      </Button>
    </div>
  );
}

/**
 * Change status (PRD §4.3). Status sits beside the stage: Time Pending keeps the position,
 * closing preserves how far it got. Lost only after a connected call; Withdrawn only before payment.
 */
export function StatusModal({
  line,
  open,
  busy,
  onClose,
  onSubmit,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (b: {
    status: string;
    reason?: string;
    revisitAt?: string;
    tried?: string;
  }) => Promise<boolean>;
}) {
  const masters = useMasters();
  // a renewal closed as not renewed: say what was tried; the owner's manager is told
  const renewal = line.businessType === 'RENEWAL';
  const renewalLoss = (s?: string) =>
    renewal && ['LOST', 'NO_APPETITE', 'WITHDRAWN'].includes(s || '');
  const [form] = Form.useForm();
  const status = Form.useWatch('status', form);
  useEffect(() => {
    if (open) form.resetFields();
  }, [open, form]);

  const options = [
    {
      value: 'TIME_PENDING',
      label: 'Time Pending',
      desc: 'Alive, deliberately parked. Keeps its stage. Needs a revisit date and a reason.',
    },
    {
      value: 'LOST',
      label: 'Lost',
      desc:
        line.everConnected || renewal
          ? 'The client did not buy from us.'
          : 'Available once a call has connected on this opportunity.',
      disabled: !line.everConnected && !renewal,
    },
    {
      value: 'NO_APPETITE',
      label: 'No Appetite',
      desc: 'No insurer would cover the risk - a supply problem, not a lost sale.',
    },
    {
      value: 'DISQUALIFIED',
      label: 'Disqualified',
      desc: 'Should never have been in the pipeline.',
    },
    ...(line.stage <= 11
      ? [
          {
            value: 'WITHDRAWN',
            label: 'Withdrawn',
            desc: 'The client pulled out before paying.',
          },
        ]
      : []),
  ];

  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      title="Change Status"
      destroyOnHidden
      footer={
        <Footer
          onClose={onClose}
          onOk={() => form.submit()}
          busy={busy}
          label="Change status"
        />
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async (v) => {
          const ok = await onSubmit({
            status: v.status,
            reason: v.reason,
            tried: renewalLoss(v.status) ? v.tried : undefined,
            revisitAt: v.revisitAt
              ? v.revisitAt.format('YYYY-MM-DD')
              : undefined,
          });
          if (ok) onClose();
        }}
      >
        <Form.Item
          name="status"
          rules={[{ required: true, message: 'Pick a status' }]}
        >
          <Radio.Group className="flex flex-col gap-2">
            {options.map((o) => (
              <Radio key={o.value} value={o.value} disabled={o.disabled}>
                <span className="font-medium">{o.label}</span>{' '}
                <span className="text-xs text-neutral-500">{o.desc}</span>
              </Radio>
            ))}
          </Radio.Group>
        </Form.Item>
        {status === 'TIME_PENDING' && (
          <>
            <Form.Item
              name="revisitAt"
              label="Revisit on"
              rules={[{ required: true, message: 'Pick a revisit date' }]}
            >
              <WorkDatePicker />
            </Form.Item>
            <Form.Item
              name="reason"
              label="Reason"
              rules={[{ required: true, message: 'Pick a reason' }]}
            >
              <Select
                options={masters.reasons.park.map((r) => ({
                  label: r,
                  value: r,
                }))}
              />
            </Form.Item>
          </>
        )}
        {status === 'LOST' && (
          <Form.Item
            name="reason"
            label="Loss reason"
            rules={[{ required: true, message: 'Pick a reason' }]}
          >
            <Select
              options={masters.reasons.lost.map((r) => ({
                label: r,
                value: r,
              }))}
            />
          </Form.Item>
        )}
        {status === 'DISQUALIFIED' && (
          <Form.Item
            name="reason"
            label="Disqualification reason"
            rules={[{ required: true, message: 'Pick a reason' }]}
          >
            <Select
              options={masters.reasons.disqualify.map((r) => ({
                label: r,
                value: r,
              }))}
            />
          </Form.Item>
        )}
        {status === 'WITHDRAWN' && (
          <Form.Item
            name="reason"
            label="Why did they withdraw?"
            rules={[{ required: true, message: 'In the client’s words' }]}
          >
            <Input placeholder="In the client’s words" />
          </Form.Item>
        )}
        {status === 'NO_APPETITE' && (
          <Form.Item
            name="reason"
            label="Why could it not be placed? - optional"
          >
            <Input />
          </Form.Item>
        )}
        {renewalLoss(status) && (
          <>
            <Form.Item
              name="tried"
              label="What did you try to keep it?"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: 'Say what you tried to keep this renewal',
                },
              ]}
            >
              <FieldTextarea minRows={2} maxLength={400} />
            </Form.Item>
            <Alert
              className="mb-3"
              type="error"
              showIcon
              message={`${line.renewal?.policy.premium ? `${inr(line.renewal.policy.premium)} of premium` : 'This premium'} leaves the book. Your manager is told.`}
            />
          </>
        )}
        {status && status !== 'TIME_PENDING' && (
          <Alert
            type="warning"
            showIcon
            message="A closed line is never reopened. If they come back, it is a new opportunity."
          />
        )}
      </Form>
    </Modal>
  );
}

/** Reassign (manager, own team), take ownership (manager), hand back (to the previous owner). */
export function OwnershipModal({
  kind,
  line,
  open,
  busy,
  onClose,
  onSubmit,
}: {
  kind: 'reassign' | 'takeOver' | 'handBack';
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (b: { toUserId?: number; reason: string }) => Promise<boolean>;
}) {
  const masters = useMasters();
  const { user } = useAuth();
  const [form] = Form.useForm();
  useEffect(() => {
    if (open)
      form.setFieldsValue({
        reason: kind === 'handBack' ? 'Back from leave' : '',
      });
  }, [open, kind, form]);
  const people = useMemo(
    () =>
      masters.users
        .filter((u) => u.canOwn && u.id !== line.ownerId)
        .filter((u) =>
          user?.role === 'ADMIN'
            ? !['ADMIN'].includes(u.role)
            : u.managerId === user?.id,
        )
        .map((u) => ({
          label: `${u.name} · ${u.title || u.roleName}`,
          value: u.id,
        })),
    [masters, line, user],
  );
  const title =
    kind === 'reassign'
      ? 'Reassign this opportunity'
      : kind === 'takeOver'
        ? 'Take ownership'
        : 'Hand back';
  const sub =
    kind === 'reassign'
      ? `Now owned by ${line.ownerName}. Open tasks move with it; the account owner stays.`
      : kind === 'takeOver'
        ? `You become the owner and every action from here is yours on the trail. Open tasks come with it. Hand it back when ${line.ownerName} is back.`
        : `Hand ${line.product} back to ${line.previousOwnerName}. Open tasks go back with it.`;
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      title={title}
      destroyOnHidden
      footer={
        <Footer
          onClose={onClose}
          onOk={() => form.submit()}
          busy={busy}
          label={title}
        />
      }
    >
      <div className="mb-4 text-sm text-neutral-600">{sub}</div>
      <Form
        form={form}
        layout="vertical"
        onFinish={async (v) => {
          if (await onSubmit(v)) onClose();
        }}
      >
        {kind === 'reassign' && (
          <Form.Item
            name="toUserId"
            label="Move it to"
            rules={[{ required: true, message: 'Pick a person' }]}
          >
            <Select
              options={people}
              placeholder={
                people.length ? 'Choose…' : 'Nobody else in your team'
              }
            />
          </Form.Item>
        )}
        <Form.Item
          name="reason"
          label="Reason"
          rules={[{ required: true, message: 'Give a reason' }]}
        >
          <Input
            placeholder={
              kind === 'takeOver'
                ? 'Owner on leave, client waiting'
                : 'Nikhil on leave until 10 Oct'
            }
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function AddTaskModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (title: string, dueAt: string) => Promise<boolean>;
}) {
  const [form] = Form.useForm();
  useEffect(() => {
    if (open) form.resetFields();
  }, [open, form]);
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      title="Add a Task"
      destroyOnHidden
      footer={
        <Footer
          onClose={onClose}
          onOk={() => form.submit()}
          busy={false}
          label="Add task"
        />
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async (v) => {
          if (await onSubmit(v.title, v.dueAt.toISOString())) onClose();
        }}
      >
        <Form.Item
          name="title"
          label="What needs doing"
          rules={[{ required: true, message: 'Give the task a title' }]}
        >
          <Input />
        </Form.Item>
        <Form.Item
          name="dueAt"
          label="Due"
          rules={[{ required: true, message: 'Pick a due date' }]}
        >
          <WorkDateTimePicker />
        </Form.Item>
        <div className="text-xs text-neutral-500">
          A manual task does not escalate.
        </div>
      </Form>
    </Modal>
  );
}
