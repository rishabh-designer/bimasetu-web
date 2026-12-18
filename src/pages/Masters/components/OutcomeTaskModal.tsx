import { Alert, Input, InputNumber, Modal, Radio, Select } from 'antd';
import { useState } from 'react';
import { useMasters } from '../../../context/AuthContext';
import taskConfigService, {
  OutcomeTask,
  Route,
  TasksMaster,
  TimeUnit,
} from '../../../services/taskConfig';
import { errorMessage } from '../../../utils/format';

const UNITS = [
  { value: 'M', label: 'Minutes' },
  { value: 'H', label: 'Hours' },
  { value: 'D', label: 'Days' },
];

/** Edit outcome task (prototype FLOWS.otForm): the due date comes from the owner on the outcome. */
export default function OutcomeTaskModal({
  outcome,
  onClose,
  onSaved,
}: {
  outcome: OutcomeTask;
  onClose: () => void;
  onSaved: (list: TasksMaster) => void;
}) {
  const m = useMasters();
  const [o, setO] = useState(outcome);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<OutcomeTask>) =>
    setO((x) => ({ ...x, ...patch }));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      onSaved(
        await taskConfigService.updateOutcome(o.outcome, {
          name: o.name || '',
          active: o.active,
          dueN: o.dueN,
          dueUnit: o.dueUnit,
          escN: o.escN,
          escUnit: o.escUnit,
          productIds: o.productIds,
          route: o.route,
        }),
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      open
      width={620}
      title={`Edit Outcome Task · ${o.label}`}
      okText="Save"
      confirmLoading={saving}
      okButtonProps={{ disabled: !(o.name || '').trim() }}
      onOk={save}
      onCancel={onClose}
    >
      {error && (
        <Alert type="error" showIcon message={error} className="mb-4" />
      )}
      <div className="mb-4 text-sm text-neutral-600">
        {o.desc}. If it is not answered, the stage’s own call-again setting
        takes over.
      </div>
      <div className="mb-1 text-sm font-medium">Task name</div>
      <Input
        value={o.name || ''}
        onChange={(e) => set({ name: e.target.value })}
        className="mb-4"
      />
      {o.outcome === 'NEW_POC' && (
        <>
          <div className="mb-1 text-sm font-medium">
            Due in (after the call that named the new contact)
          </div>
          <div className="mb-4 flex gap-2">
            <InputNumber
              min={1}
              value={o.dueN ?? 15}
              onChange={(v) => set({ dueN: Number(v) || 15 })}
            />
            <Select
              value={o.dueUnit || 'M'}
              onChange={(v: TimeUnit) => set({ dueUnit: v })}
              options={UNITS}
              className="w-32"
            />
          </div>
        </>
      )}
      <div className="mb-1 text-sm font-medium">Escalate after (0 = never)</div>
      <div className="mb-4 flex gap-2">
        <InputNumber
          min={0}
          value={o.escN}
          onChange={(v) => set({ escN: Number(v) || 0 })}
        />
        <Select
          value={o.escUnit}
          onChange={(v: TimeUnit) => set({ escUnit: v })}
          options={UNITS}
          className="w-32"
        />
      </div>
      <div className="mb-1 text-sm font-medium">Products</div>
      <Select
        mode="multiple"
        allowClear
        className="mb-4 w-full"
        placeholder="All products"
        value={o.productIds}
        onChange={(v) => set({ productIds: v })}
        options={m.products.map((p) => ({ value: p.id, label: p.name }))}
      />
      <div className="mb-1 text-sm font-medium">Route</div>
      <Radio.Group
        optionType="button"
        className="mb-4"
        value={o.route}
        onChange={(e) => set({ route: e.target.value as Route })}
        options={[
          { value: 'BOTH', label: 'DUA and Non-DUA' },
          { value: 'DUA', label: 'DUA' },
          { value: 'NON_DUA', label: 'Non-DUA' },
        ]}
      />
      <div className="mb-1 text-sm font-medium">Status</div>
      <Radio.Group
        optionType="button"
        value={o.active ? 'on' : 'off'}
        onChange={(e) => set({ active: e.target.value === 'on' })}
        options={[
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ]}
      />
    </Modal>
  );
}
