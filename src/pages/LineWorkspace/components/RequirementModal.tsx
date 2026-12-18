import {
  Alert,
  DatePicker,
  Form,
  Input,
  Modal,
  Progress,
  Radio,
  Select,
} from 'antd';
import dayjs from 'dayjs';
import { useEffect, useMemo } from 'react';
import Button from '../../../components/Button';
import CountsInput from '../../../components/CountsInput';
import PincodeSelect from '../../../components/PincodeSelect';
import EmptyState from '../../../components/EmptyState';
import { LineWorkspace, Question } from '../../../services/types';
import {
  indianNumber,
  normalizeNumber,
  numberRule,
} from '../../../utils/validation';
import { applicableQuestions } from '../../../utils/requirement';
import { FieldTextarea } from '../../../components/FieldInput';

/**
 * Capture requirement (PRD §5.1): the product's question set — the same the website asks.
 * Every applicable question is required; save part of it now and finish on the next call.
 * Completing it moves the line to Details Captured and the system classifies DUA / Non-DUA.
 */
export default function RequirementModal({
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
  onSubmit: (
    answers: Record<string, any>,
    targetPremium?: string | null,
  ) => Promise<boolean>;
}) {
  const [form] = Form.useForm();
  const { questions, answers } = line.requirement;
  const values = Form.useWatch([], form) || {};

  useEffect(() => {
    if (open) {
      const init: Record<string, any> = {
        targetPremium: line.targetPremium ?? '',
      };
      questions.forEach((q) => {
        const v = answers[q.key];
        init[q.key] = q.kind === 'DATE' && v ? dayjs(v) : (v ?? undefined);
      });
      form.setFieldsValue(init);
    }
  }, [open, line, questions, answers, form]);

  const visible = useMemo(
    () => applicableQuestions(questions, (k) => values[k] ?? answers[k]),
    [questions, values, answers],
  );
  const filled = (q: Question) => {
    const v = values[q.key];
    return v !== undefined && v !== null && String(v).trim() !== '';
  };
  // Optional questions never hold the requirement up, so only required ones are counted.
  const required = visible.filter((q) => !q.optional);
  const answered = required.filter(filled).length;

  const finish = async (v: any) => {
    const out: Record<string, any> = {};
    questions.forEach((q) => {
      const val = v[q.key];
      out[q.key] =
        val === undefined || val === null || val === ''
          ? null
          : q.kind === 'DATE'
            ? dayjs(val).format('YYYY-MM-DD')
            : String(val);
    });
    if (await onSubmit(out, v.targetPremium === '' ? null : v.targetPremium))
      onClose();
  };

  const control = (q: Question) => {
    switch (q.kind) {
      case 'PICK':
        return (
          <Select
            placeholder="Choose…"
            showSearch
            allowClear={q.optional}
            options={(q.options || []).map((o) => ({ label: o, value: o }))}
          />
        );
      case 'YN':
        // A radio group starts with nothing picked (Segmented always shows its first option as
        // picked, so "Yes" looked chosen and a click on it did nothing).
        return (
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            options={[
              { label: 'Yes', value: 'Y' },
              { label: 'No', value: 'N' },
            ]}
          />
        );
      case 'DATE':
        return <DatePicker className="w-full" format="D MMM YYYY" />;
      case 'NUM':
        return (
          <Input inputMode="decimal" placeholder="Digits only, e.g. 12000000" />
        );
      case 'COUNTS':
        return <CountsInput options={q.options || []} />;
      case 'PINCODE':
        return (
          <PincodeSelect
            district={
              q.filterBy
                ? String(values[q.filterBy] ?? answers[q.filterBy] ?? '')
                : null
            }
          />
        );
      default:
        return q.multiline ? (
          <FieldTextarea
            minRows={3} maxRows={10}
            maxLength={4000}
          />
        ) : (
          <Input maxLength={500} />
        );
    }
  };

  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      width={760}
      title={`Capture Requirement · ${line.product}`}
      destroyOnHidden
      footer={
        questions.length ? (
          <div className="flex items-center justify-between">
            <span className="text-sm text-neutral-600">
              {answered} of {required.length} required answered
            </span>
            <div className="flex gap-2">
              <Button variant="secondary-neutral" onClick={onClose}>
                Cancel
              </Button>
              <Button loading={busy} onClick={() => form.submit()}>
                {answered === required.length
                  ? 'Save - requirement complete'
                  : 'Save progress'}
              </Button>
            </div>
          </div>
        ) : null
      }
    >
      {!questions.length ? (
        <EmptyState
          title="This product has no L1 questions"
          body={`${line.product} skips L1: it goes straight to the RFQ. Use “Skip L1 and create the RFQ”.`}
        />
      ) : (
        <>
          <Progress
            percent={
              required.length
                ? Math.round((answered / required.length) * 100)
                : 100
            }
            showInfo={false}
            className="mb-4"
          />
          <Form
            form={form}
            layout="vertical"
            onFinish={finish}
          >
            <div className="grid gap-x-4 md:grid-cols-2">
              {visible.map((q) => (
                <Form.Item
                  key={q.key}
                  name={q.key}
                  // the bigger answers take the whole row
                  className={
                    q.multiline || q.kind === 'COUNTS'
                      ? 'md:col-span-2'
                      : undefined
                  }
                  label={q.optional ? `${q.label} - optional` : q.label}
                  normalize={q.kind === 'NUM' ? normalizeNumber : undefined}
                  rules={q.kind === 'NUM' ? [numberRule] : undefined}
                  extra={
                    q.kind === 'NUM' && indianNumber(values[q.key])
                      ? `₹${indianNumber(values[q.key])}`
                      : undefined
                  }
                >
                  {control(q)}
                </Form.Item>
              ))}
            </div>
            <Form.Item
              name="targetPremium"
              label="Target premium - optional"
              extra="Feeds the expected premium. Never holds anything up."
              normalize={normalizeNumber}
              rules={[numberRule]}
            >
              <Input
                inputMode="decimal"
                placeholder="Digits only, e.g. 340000"
              />
            </Form.Item>
          </Form>
          {line.stage === 2 && (
            <Alert
              type="info"
              showIcon
              message="When every question is answered the opportunity moves to Details Captured and the system decides DUA or Non-DUA."
            />
          )}
        </>
      )}
    </Modal>
  );
}
