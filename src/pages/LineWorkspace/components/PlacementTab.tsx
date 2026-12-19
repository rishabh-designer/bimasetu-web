import { Alert, App, Descriptions, Input, Modal, Radio, Select, Table } from 'antd';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import EmptyState from '../../../components/EmptyState';
import { useAuth } from '../../../context/AuthContext';
import lineService from '../../../services/lines';
import { LinePlacementQcr, PlacementMandate } from '../../../services/placement';
import { LineWorkspace } from '../../../services/types';
import { errorMessage, fmtDate, fmtDateTime, inr } from '../../../utils/format';
import { toast } from '../../../components/Toast';
import { FieldTextarea } from '../../../components/FieldInput';

const WAITING: Record<string, { tone: 'amber' | 'blue' | 'violet' | 'neutral'; label: string }> = {
  PLACEMENT: { tone: 'amber', label: 'On placement' },
  RM: { tone: 'blue', label: 'On you (the RM)' },
  INSURER: { tone: 'violet', label: 'On insurers' },
  NONE: { tone: 'neutral', label: 'Done' },
};

const MANDATE_TONE: Record<PlacementMandate['status'], 'amber' | 'green' | 'red' | 'neutral'> = {
  REQUESTED: 'amber',
  SIGNED: 'green',
  DECLINED: 'red',
  WITHDRAWN: 'neutral',
};

/** The open mandate request on the line's case, if any. */
export const openMandate = (line: LineWorkspace) =>
  line.placementCase?.mandates?.find((m) => m.status === 'REQUESTED') || null;

/** The line's Placement tab: the case placement works on this Non-DUA opportunity, opened by Send to Placement. */
export default function PlacementTab({ line }: { line: LineWorkspace }) {
  const { user } = useAuth();
  const c = line.placementCase;
  if (!c)
    return (
      <EmptyState
        title="Not with placement"
        body={
          line.route === 'NON_DUA'
            ? 'A placement case opens when the customer-approved RFQ is sent to placement (RFQ & quotes tab).'
            : 'Only Non-DUA opportunities go to placement.'
        }
      />
    );
  const w = WAITING[c.waitingOn || 'NONE'] || WAITING.NONE;
  const desk = !!user && ['ADMIN', 'PLACEMENT', 'PLACEMENT_HEAD'].includes(user.role);
  return (
    <>
      <Descriptions column={2} size="small">
        <Descriptions.Item label="Case">
          {desk ? (
            <Link to={`/placement/cases/${c.id}`} className="text-primary-400">
              {c.code}
            </Link>
          ) : (
            c.code
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Waiting on">
          <Chip tone={w.tone}>{w.label}</Chip>
        </Descriptions.Item>
        <Descriptions.Item label="Stage">
          {c.stageLabel} · {c.outcomeLabel || c.statusLabel}
        </Descriptions.Item>
        <Descriptions.Item label="With">{c.assigneeName || 'Waiting for the Placement Head to assign it'}</Descriptions.Item>
        <Descriptions.Item label="RFQ version">{c.rfqVersion ? `v${c.rfqVersion}` : 'Opened by the Placement desk from an RFQ sheet'}</Descriptions.Item>
        <Descriptions.Item label={c.closedAt ? 'Closed' : 'Opened'}>{fmtDateTime(c.closedAt || c.openedAt)}</Descriptions.Item>
      </Descriptions>
      {c.closedAt && (c.outcome === 'NO_APPETITE' || c.outcome === 'WITHDRAWN') && (
        <Alert
          className="mt-4"
          type={c.canResend ? 'warning' : 'info'}
          showIcon
          message={`Placement closed ${c.code}: ${c.outcomeLabel}`}
          description={
            <>
              {c.closeReason && <div className="mb-1">Reason: {c.closeReason}</div>}
              {c.canResend
                ? c.rfqVersion
                  ? 'The opportunity is back with you and the RFQ is unlocked. Send it to placement again (RFQ & quotes tab) to reopen this case, change it with the client first, or close the opportunity.'
                  : 'The opportunity is back with you. Create an RFQ with the client and send it to placement to reopen this case, or close the opportunity.'
                : 'The opportunity is closed.'}
            </>
          }
        />
      )}
      {!!c.mandates?.length && <MandateBlock mandates={c.mandates} />}
      <h3 className="mb-2 mt-6 text-sm-sb text-neutral-900">QCRs from Placement</h3>
      {c.qcrs?.length ? (
        c.qcrs.map((q) => <QcrBlock key={q.id} line={line} q={q} />)
      ) : (
        <EmptyState title="No QCR released yet" body="Placement releases the QCR here once enough insurers have quoted." />
      )}
      {!!c.revisions?.length && (
        <>
          <h3 className="mb-2 mt-6 text-sm-sb text-neutral-900">Revisions Asked For</h3>
          {c.revisions.map((v) => (
            <div key={v.id} className="border-b border-neutral-100 py-2 text-sm">
              Round {v.round} · <b>{v.askLabel}</b> · objected by {v.objectedBy === 'US' ? 'us' : 'the client'} · {v.reason}
              <span className="ml-1 text-xs text-neutral-500">
                {v.by} · {fmtDateTime(v.at)}
              </span>
            </div>
          ))}
        </>
      )}
    </>
  );
}

function MandateBlock({ mandates }: { mandates: PlacementMandate[] }) {
  return (
    <>
      <h3 className="mb-2 mt-6 text-sm-sb text-neutral-900">Exclusive Mandate</h3>
      {mandates.map((m) => (
        <div key={m.id} className="border-b border-neutral-100 py-2 text-sm">
          <span className="font-medium">{m.ref}</span> <Chip tone={MANDATE_TONE[m.status]}>{m.status === 'REQUESTED' && m.rmAnswer === 'CONSIDERING' ? 'Client considering' : m.status.charAt(0) + m.status.slice(1).toLowerCase()}</Chip>{' '}
          {m.reason}
          {m.preferredInsurerName ? ` · prefers ${m.preferredInsurerName}` : ''}
          <div className="text-xs text-neutral-500">
            Asked by {m.requestedBy} · {fmtDateTime(m.requestedAt)}
            {m.reminders ? ` · reminded ${m.reminders}×` : ''}
            {m.reference ? ` · ref ${m.reference}` : ''}
            {m.declineReason ? ` · ${m.declineReason}` : ''}
            {m.rmNote ? ` · ${m.rmNote}` : ''}
            {m.withdrawnNote ? ` · withdrawn: ${m.withdrawnNote}` : ''}
          </div>
          {m.message && <div className="mt-1 text-neutral-700">{m.message}</div>}
        </div>
      ))}
    </>
  );
}

function QcrBlock({ line, q }: { line: LineWorkspace; q: LinePlacementQcr }) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const res: any = await lineService.placementQcrFile(line.id, q.id);
      window.open(res.url, '_blank', 'noopener');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-4 rounded border border-neutral-200 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-sm">
          <b>QCR v{q.version}</b> · round {q.round} ·{' '}
          {q.status === 'SUPERSEDED' ? <Chip>Superseded</Chip> : <Chip tone="green">Released</Chip>}{' '}
          <span className="text-xs text-neutral-500">
            {q.releasedBy} · {fmtDateTime(q.releasedAt)}
          </span>
        </div>
        <Button variant="secondary-neutral" size="sm" loading={busy} onClick={open}>
          Open {q.source === 'SINGLE_QUOTE' ? 'the quote' : 'the QCR'}
        </Button>
      </div>
      {q.earlyReleaseReason && (
        <Alert
          className="mb-2"
          type="warning"
          showIcon
          message={`Released with fewer quotes than usual: ${q.earlyReleaseReason}`}
        />
      )}
      <Table
        className="line-table-wrap"
        size="small"
        rowKey={(r) => `${r.insurerName}-${r.quoteId}-${r.premium}`}
        pagination={false}
        dataSource={q.rows}
        columns={[
          { title: 'Insurer', dataIndex: 'insurerName' },
          { title: 'Premium (excl. GST)', render: (_, r) => inr(r.premium) },
          { title: 'Sum insured', render: (_, r) => r.sumInsured || '-' },
          { title: 'Valid until', render: (_, r) => fmtDate(r.validUntil) },
          { title: 'Terms', render: (_, r) => r.terms || '-' },
        ]}
      />
      {q.note && <div className="mt-2 text-sm text-neutral-600">{q.note}</div>}
    </div>
  );
}

/** The RM asks placement for more: a re-rate, other insurers, a cover change or other terms (round N+1). */
export function PlacementRevisionModal({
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
  onSubmit: (b: { objectedBy: 'US' | 'CLIENT'; ask: string; reason: string }) => Promise<boolean>;
}) {
  const [objectedBy, setObjectedBy] = useState<'US' | 'CLIENT'>('CLIENT');
  const [ask, setAsk] = useState<string | undefined>();
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) {
      setObjectedBy('CLIENT');
      setAsk(undefined);
      setReason('');
    }
  }, [open]);
  const asks = line.placementCase?.asks || [];
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      title="Ask placement for a revision"
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={!ask || !reason.trim()}
            onClick={async () => ask && (await onSubmit({ objectedBy, ask, reason: reason.trim() })) && onClose()}
          >
            Ask for a revision
          </Button>
        </div>
      }
    >
      <div className="mb-3 text-sm text-neutral-600">
        This round’s placement quotes are set aside, the opportunity goes back to Quote Requested (round{' '}
        {line.quoteRound + 1}) and placement goes back to the insurers.
      </div>
      <div className="mb-1 text-sm font-medium">Who objected</div>
      <Radio.Group className="mb-3" value={objectedBy} onChange={(v) => setObjectedBy(v)}>
        <Radio value="CLIENT">The client</Radio>
        <Radio value="US">Us</Radio>
      </Radio.Group>
      <div className="mb-1 text-sm font-medium">What is asked for</div>
      <Select
        className="mb-3 w-full"
        placeholder="Choose"
        value={ask}
        onChange={setAsk}
        options={asks.map((a) => ({ label: a.label, value: a.code }))}
      />
      {ask === 'COVER' && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message="A cover change also needs the RFQ changed and sent to placement again (RFQ & quotes tab)."
        />
      )}
      <div className="mb-1 text-sm font-medium">Why</div>
      <FieldTextarea minRows={3} maxLength={1000} value={reason} onChange={(v) => setReason(v)} />
    </Modal>
  );
}

/** The client's answer to placement's exclusive mandate request. */
export function PlacementMandateModal({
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
    answer: 'CONSIDERING' | 'SIGNED' | 'DECLINED';
    note?: string;
    reference?: string;
    declineReason?: string;
  }) => Promise<boolean>;
}) {
  const m = openMandate(line);
  const [answer, setAnswer] = useState<'CONSIDERING' | 'SIGNED' | 'DECLINED'>('SIGNED');
  const [note, setNote] = useState('');
  const [reference, setReference] = useState('');
  const [declineReason, setDeclineReason] = useState<string | undefined>();
  useEffect(() => {
    if (open) {
      setAnswer('SIGNED');
      setNote('');
      setReference('');
      setDeclineReason(undefined);
    }
  }, [open]);
  const ready =
    answer === 'SIGNED' ? !!reference.trim() : answer === 'DECLINED' ? !!declineReason : !!note.trim();
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      title={`Exclusive mandate ${m?.ref || ''}`}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={!ready}
            onClick={async () =>
              (await onSubmit({
                answer,
                note: note.trim() || undefined,
                reference: answer === 'SIGNED' ? reference.trim() : undefined,
                declineReason: answer === 'DECLINED' ? declineReason : undefined,
              })) && onClose()
            }
          >
            Record the answer
          </Button>
        </div>
      }
    >
      {m && (
        <div className="mb-3 text-sm text-neutral-600">
          Placement asks the client to sign an exclusive placement mandate: <b>{m.reason}</b>
          {m.preferredInsurerName ? ` · prefers ${m.preferredInsurerName}` : ''}
          {m.message ? <div className="mt-1 text-neutral-700">{m.message}</div> : null}
        </div>
      )}
      <div className="mb-1 text-sm font-medium">The client’s answer</div>
      <Radio.Group className="mb-3" value={answer} onChange={(v) => setAnswer(v)}>
        <Radio value="SIGNED">Signed</Radio>
        <Radio value="CONSIDERING">Considering</Radio>
        <Radio value="DECLINED">Declined</Radio>
      </Radio.Group>
      {answer === 'SIGNED' && (
        <>
          <div className="mb-1 text-sm font-medium">Mandate reference</div>
          <Input className="mb-3" maxLength={120} value={reference} onChange={(v) => setReference(v)} />
        </>
      )}
      {answer === 'DECLINED' && (
        <>
          <div className="mb-1 text-sm font-medium">Why the client declined</div>
          <Select
            className="mb-3 w-full"
            placeholder="Choose"
            value={declineReason}
            onChange={setDeclineReason}
            options={(line.placementCase?.declineReasons || []).map((r) => ({ label: r, value: r }))}
          />
        </>
      )}
      <div className="mb-1 text-sm font-medium">Note{answer === 'CONSIDERING' ? '' : ' - optional'}</div>
      <FieldTextarea minRows={3} maxLength={1000} value={note} onChange={(v) => setNote(v)} />
    </Modal>
  );
}
