import { App, Form, Input, Modal, Radio, Select } from 'antd';
import type { RcFile } from 'antd/es/upload';
import { useState } from 'react';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import placementService, { PlacementCaseDetail } from '../../services/placement';
import { errorMessage, fmtDateTime } from '../../utils/format';
import { QueryFile, QueryFileLinks, QueryFilesPicker, openQueryFile } from '../../components/QueryFiles';
import { Panel } from './common';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

const TIERS = [
  { value: 'PREFERRED', label: 'Preferred' },
  { value: 'NON_PREFERRED', label: 'Non-preferred' },
];
const URGENCIES = [
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

/**
 * RFQ review on the case page (phase 2): take the case, set the risk tier and urgency, ask the RM, validate for
 * insurer selection, or close. Every action sends the case's version so two people cannot both act.
 */
/** part: rfq = the review and the questions to the RM; manage = take the case, close it, why it closed. Neither: all. */
export default function ReviewPanel({
  c,
  onChange,
  part,
}: {
  c: PlacementCaseDetail;
  onChange: (d: PlacementCaseDetail) => void;
  part?: 'rfq' | 'manage';
}) {
  const rfq = part !== 'manage';
  const manage = part !== 'rfq';
  const { message } = App.useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [askFiles, setAskFiles] = useState<RcFile[]>([]);
  const [closing, setClosing] = useState(false);
  const p = c.permissions;

  const act = async (key: string, work: () => Promise<PlacementCaseDetail>, ok: string) => {
    setBusy(key);
    try {
      onChange(await work());
      toast.success(ok);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const waiting = c.rmQueries.filter((q) => q.waiting).length;
  const openFile = (f: QueryFile) =>
    openQueryFile(placementService.queryFileUrl(c.id, f.id), f).catch((e) => toast.error(errorMessage(e)));

  return (
    <>
      {manage && p.take && (
        <Panel title="Unassigned">
          <div className="mb-3 text-sm text-neutral-600">No one on the desk has this case yet.</div>
          <Button size="sm" loading={busy === 'take'} onClick={() => act('take', () => placementService.take(c.id, c.version), 'The case is yours')}>
            Take this case
          </Button>
        </Panel>
      )}

      {rfq && (p.review || c.riskTier || c.reviewNote) && (
        <Panel title="RFQ Review">
          <Form
            key={`${c.version}`}
            layout="vertical"
            disabled={!p.review}
            initialValues={{ riskTier: c.riskTier, urgency: c.urgency, note: c.reviewNote }}
            onFinish={(v) => act('review', () => placementService.review(c.id, { ...v, version: c.version }), 'Review saved')}
          >
            <div className="grid grid-cols-2 gap-3">
              <Form.Item name="riskTier" label="Risk tier" tooltip="Picks the quote-collection target">
                <Radio.Group optionType="button" options={TIERS} />
              </Form.Item>
              <Form.Item name="urgency" label="Urgency">
                <Select allowClear placeholder="Not set" options={URGENCIES} />
              </Form.Item>
            </div>
            <Form.Item name="note" label="Review note">
              <FieldTextarea minRows={2} maxLength={2000} placeholder="What you checked, what is missing" />
            </Form.Item>
            {p.review && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary-neutral" type="submit" loading={busy === 'review'}>
                  Save review
                </Button>
                {p.askRm && (
                  <Button size="sm" variant="secondary-neutral" onClick={() => setAsking(true)}>
                    Ask the RM
                  </Button>
                )}
                {p.validate && (
                  <Button
                    size="sm"
                    loading={busy === 'validate'}
                    disabled={!c.riskTier}
                    title={c.riskTier ? undefined : 'Save the risk tier first'}
                    onClick={() => act('validate', () => placementService.validate(c.id, c.version), 'On to insurer selection')}
                  >
                    RFQ complete: select insurers
                  </Button>
                )}
              </div>
            )}
          </Form>
        </Panel>
      )}

      {rfq && c.rmQueries.length > 0 && (
        <Panel title={waiting ? `Questions to the RM · ${waiting} waiting` : 'Questions to the RM'}>
          {c.rmQueries.map((q) => (
            <div key={q.id} className="border-0 border-t border-solid border-neutral-100 py-2 text-sm first:border-t-0">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{q.question}</span>
                {q.waiting ? <Chip tone="amber">Waiting</Chip> : <Chip tone="green">Answered</Chip>}
              </div>
              <div className="text-xs text-neutral-400">
                {q.askedBy} · {fmtDateTime(q.askedAt)}
              </div>
              <QueryFileLinks files={q.files || []} onOpen={openFile} label="Sent:" />
              {q.reply && (
                <div className="mt-1 rounded bg-neutral-50 px-2 py-1">
                  {q.reply}
                  <QueryFileLinks files={q.replyFiles || []} onOpen={openFile} label="The RM's files:" />
                  <div className="text-xs text-neutral-400">
                    {q.repliedBy} · {fmtDateTime(q.repliedAt)}
                  </div>
                </div>
              )}
            </div>
          ))}
        </Panel>
      )}

      {manage && p.close && (
        <div className="text-right">
          <Button
            size="sm"
            variant="secondary-neutral"
            className="!border-[0.5px] !border-[#CF0000] !text-[#CF0000] hover:!bg-[#CF0000]/5"
            onClick={() => setClosing(true)}
          >
            Close Ticket
          </Button>
        </div>
      )}
      {manage && c.closeReason && (
        <Panel title="Closed">
          <div className="text-sm">
            {c.outcomeLabel}: {c.closeReason}
          </div>
        </Panel>
      )}

      <Modal
        open={asking}
        title="Ask the RM"
        onCancel={() => {
          setAsking(false);
          setAskFiles([]);
        }} footer={null} destroyOnHidden>
        <div className="mb-3 text-sm text-neutral-600">
          One question per line. {c.rmName} answers in the opportunity's Queries tab; when every question is answered the case
          comes back to RFQ review.
        </div>
        <Form
          layout="vertical"
          onFinish={async (v) => {
            const questions = String(v.questions || '')
              .split('\n')
              .map((s: string) => s.trim())
              .filter(Boolean);
            if (await act('ask', () => placementService.askRm(c.id, questions, c.version, askFiles), 'Sent to the RM')) {
              setAsking(false);
              setAskFiles([]);
            }
          }}
        >
          <Form.Item name="questions" rules={[{ required: true, message: 'Write at least one question' }]}>
            <FieldTextarea minRows={5} placeholder={'Sum insured for stock?\nClaims in the last 3 years?'} />
          </Form.Item>
          <Form.Item label="Files for the RM (optional)" extra="Sent with every question above, e.g. a proposal form to fill">
            <QueryFilesPicker files={askFiles} onChange={setAskFiles} />
          </Form.Item>
          <Button type="submit" loading={busy === 'ask'}>
            Send to the RM
          </Button>
        </Form>
      </Modal>

      <Modal open={closing} title={`Close ${c.code}?`} onCancel={() => setClosing(false)} footer={null} destroyOnHidden>
        <Form
          layout="vertical"
          initialValues={{ outcome: 'NO_APPETITE' }}
          onFinish={async (v) => {
            if (await act('close', () => placementService.close(c.id, v.outcome, v.reason, c.version), 'Case closed')) setClosing(false);
          }}
        >
          <Form.Item name="outcome" label="Outcome">
            <Radio.Group
              options={[
                { value: 'NO_APPETITE', label: 'No appetite' },
                { value: 'WITHDRAWN', label: 'Withdrawn' },
              ]}
            />
          </Form.Item>
          <Form.Item name="reason" label="Why" rules={[{ required: true, message: 'Say why the case is closing' }]}>
            <FieldTextarea minRows={3} maxLength={500} />
          </Form.Item>
          <div className="mb-3 text-xs text-neutral-500">
            The opportunity goes back to {c.rmName} with the reason and a to-do. The RFQ is unlocked: if {c.rmName} sends it again, this
            case reopens at RFQ review as the next version.
          </div>
          <Button type="submit" loading={busy === 'close'}>
            Close the case
          </Button>
        </Form>
      </Modal>
    </>
  );
}
