import { Alert, App, Checkbox, Form, Input, InputNumber, Modal, Segmented, Select, Skeleton, Tooltip, Upload } from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import placementService, {
  PlacementCaseDetail,
  PlacementMandate,
  PlacementQcr,
  PlacementQuoteDoc,
  PlacementQuotes,
  QuoteDecision,
} from '../../services/placement';
import { errorMessage, fmtDate, fmtDateTime, inr, plural } from '../../utils/format';
import { Panel } from './common';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

const DECISION: Record<QuoteDecision, { label: string; tone: 'green' | 'amber' | 'neutral' | 'red' }> = {
  USABLE: { label: 'Usable', tone: 'green' },
  CLARIFICATION: { label: 'Needs clarification', tone: 'amber' },
  EXCLUDED: { label: 'Excluded', tone: 'red' },
  SUPERSEDED: { label: 'Superseded', tone: 'neutral' },
};
const QCR_STATUS: Record<PlacementQcr['status'], { label: string; tone: 'neutral' | 'amber' | 'green' | 'blue' }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  IN_REVIEW: { label: 'With the Head for review', tone: 'amber' },
  RELEASED: { label: 'Released to the RM', tone: 'green' },
  SUPERSEDED: { label: 'Superseded', tone: 'neutral' },
};
const MANDATE_STATUS: Record<PlacementMandate['status'], { label: string; tone: 'neutral' | 'amber' | 'green' | 'red' }> = {
  REQUESTED: { label: 'Waiting on the RM', tone: 'amber' },
  SIGNED: { label: 'Signed', tone: 'green' },
  DECLINED: { label: 'Declined', tone: 'red' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral' },
};

async function openUrl(get: () => Promise<{ url: string }>, onError: (m: string) => void) {
  try {
    const { url } = await get();
    window.open(url, '_blank', 'noopener');
  } catch (e) {
    onError(errorMessage(e));
  }
}

function TargetChip({ flag }: { flag: PlacementQuoteDoc['targetFlag'] }) {
  if (flag === 'MET') return <Chip tone="green">Target met</Chip>;
  if (flag === 'ABOVE') return <Chip tone="amber">Above target</Chip>;
  return null;
}

/** The case's quotes data, reloaded whenever the case changes. */
export function useQuotes(c: PlacementCaseDetail, always?: boolean) {
  const { message } = App.useApp();
  const [q, setQ] = useState<PlacementQuotes | null>(null);
  const show = !!always || c.panelLocked;
  const load = useCallback(() => {
    if (!show) return;
    placementService.quotes(c.id).then(setQ).catch((e) => toast.error(errorMessage(e)));
  }, [c.id, show, message]);
  useEffect(load, [load, c.version]);
  return { q, load, show };
}

/**
 * Quotes and the QCR on the case page (phase 4): decide each quote; draft the QCR from the usable ones (upload it and
 * type its rows); release it to the RM (an early release goes to the Placement Head first); after the RM's revision
 * request, ask insurers to revise.
 */
/** empty shows when there are no quotes or QCRs yet. */
export default function QuotesPanel({
  c,
  onChange,
  empty,
}: {
  c: PlacementCaseDetail;
  onChange: (d: PlacementCaseDetail) => void;
  empty?: React.ReactNode;
}) {
  const { message } = App.useApp();
  const { q, load, show } = useQuotes(c);
  const [busy, setBusy] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<PlacementQuoteDoc | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [returning, setReturning] = useState<PlacementQcr | null>(null);
  const [restarting, setRestarting] = useState(false);
  const p = c.permissions;

  const act = async (key: string, work: () => Promise<PlacementCaseDetail>, ok?: string) => {
    setBusy(key);
    try {
      onChange(await work());
      if (ok) toast.success(ok);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      load();
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (!show) return <>{empty ?? null}</>;
  if (!q) return <Skeleton active />;
  const open = q.qcrs.find((x) => x.status === 'DRAFT' || x.status === 'IN_REVIEW') || null;
  const usable = q.quotes.filter((d) => d.decision === 'USABLE' && d.current);
  const revision = c.stage === 'REVISION_REQUESTED' ? q.revisions[0] : null;
  const threads = Array.from(new Map(q.quotes.filter((d) => d.current).map((d) => [d.threadId, d])).values());
  if (!q.quotes.length && !q.qcrs.length && !revision) return <>{empty ?? null}</>;

  return (
    <Panel
      title="Quotes and QCR"
      extra={
        <span className="flex items-center gap-2 text-sm">
          <Chip tone={q.usableInsurers >= q.threshold ? 'green' : 'neutral'}>
            {q.usableInsurers} of {q.threshold} usable insurers
          </Chip>
          {q.targetPremium ? <span className="text-neutral-500">Target {inr(q.targetPremium)}</span> : null}
        </span>
      }
    >
      {revision && (
        <Alert
          type="warning"
          showIcon
          className="mb-3"
          message={`The RM asked for a revision (round ${revision.round}): ${revision.askLabel}`}
          description={
            <div>
              <div>
                {revision.reason} · objected by {revision.objectedBy === 'CLIENT' ? 'the client' : 'us'} · {revision.by} ·{' '}
                {fmtDateTime(revision.at)}
              </div>
              <div className="mt-1 text-xs">
                {revision.ask === 'OTHER_INSURER'
                  ? 'Approach another insurer from the threads above.'
                  : revision.ask === 'COVER'
                    ? 'The RM changes the RFQ and sends it again; it comes back as a new RFQ version.'
                    : 'Ask the insurers to revise, or draft a new QCR from the quotes you have.'}
              </div>
              {p.restart && (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => setRestarting(true)}>
                    Ask insurers to revise…
                  </Button>
                </div>
              )}
            </div>
          }
        />
      )}
      {q.missing.length > 0 && (open || q.qcrs.some((x) => x.status === 'RELEASED')) && (
        <Alert
          type="info"
          showIcon
          className="mb-3"
          message={`Usable ${q.missing.length === 1 ? 'quote' : 'quotes'} not in ${open ? `the QCR V${open.version} draft` : 'the released QCR'}: ${q.missing.map((m) => `${m.threadRef} (${m.fileName})`).join(', ')}`}
          description={open ? 'Edit the draft to add them before it is released.' : 'Draft the next QCR version to send them to the RM.'}
        />
      )}

      {q.quotes.length > 0 && (
        <table className="mb-4 w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-neutral-500">
              <th className="py-1 pr-2 font-medium">Thread</th>
              <th className="py-1 pr-2 font-medium">Quote</th>
              <th className="py-1 pr-2 font-medium">Premium</th>
              <th className="py-1 pr-2 font-medium">Decision</th>
              <th className="py-1 font-medium" />
            </tr>
          </thead>
          <tbody>
            {q.quotes.map((d) => (
              <tr key={d.id} className={`border-0 border-t border-solid border-neutral-100 align-top ${d.decision === 'SUPERSEDED' || !d.current ? 'text-neutral-400' : ''}`}>
                <td className="py-2 pr-2">
                  <div className="font-semibold">{d.threadRef}</div>
                  <div className="text-xs">{d.label}</div>
                </td>
                <td className="py-2 pr-2">
                  {d.hasFile ? (
                    <a className="text-primary-400" onClick={() => openUrl(() => placementService.quoteFile(c.id, d.id), toast.error)}>
                      {d.fileName}
                    </a>
                  ) : (
                    d.fileName
                  )}
                  <div className="text-xs text-neutral-500">
                    V{d.version} · {d.uploaded ? 'uploaded ' : ''}
                    {fmtDateTime(d.receivedAt)}
                    {!d.current && d.rfqVersionNo ? ` · answers RFQ V${d.rfqVersionNo}` : ''}
                  </div>
                </td>
                <td className="py-2 pr-2">
                  {d.premium !== null ? inr(d.premium) : '-'} <TargetChip flag={d.targetFlag} />
                </td>
                <td className="py-2 pr-2">
                  {d.decision ? <Chip tone={DECISION[d.decision].tone}>{DECISION[d.decision].label}</Chip> : <Chip tone="blue">To decide</Chip>}
                  {d.openQuestion && !d.decision && <div className="text-xs text-amber-700">Open insurer question</div>}
                  {d.decisionNote && <div className="text-xs text-neutral-600">{d.decisionNote}</div>}
                  {d.decidedBy && (
                    <div className="text-xs text-neutral-400">
                      {d.decidedBy} · {fmtDateTime(d.decidedAt)}
                    </div>
                  )}
                </td>
                <td className="py-2 text-right">
                  {p.decide && d.decision !== 'SUPERSEDED' && (
                    <Button size="sm" variant={d.decision ? 'tertiary-neutral' : 'primary'} onClick={() => setDeciding(d)}>
                      {d.decision ? 'Change' : 'Decide…'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="mb-2 flex items-center justify-between">
        <h4 className="m-0 text-sm font-semibold">QCR</h4>
        {p.qcr && !open && usable.length > 0 && (
          <Button size="sm" onClick={() => setDrafting(true)}>
            {q.qcrs.some((x) => x.status === 'RELEASED') ? 'Draft the next QCR version…' : 'Draft the QCR…'}
          </Button>
        )}
      </div>
      {!q.qcrs.length && (
        <div className="text-sm text-neutral-500">
          {usable.length
            ? `The QCR is drafted at ${q.threshold} usable insurers, or earlier with a reason.`
            : 'Mark quotes usable to draft the QCR.'}
        </div>
      )}
      {q.qcrs.map((x) => (
        <div key={x.id} className="mb-3 rounded-lg border border-solid border-neutral-100 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">QCR V{x.version}</span>
              <Chip tone={QCR_STATUS[x.status].tone}>{QCR_STATUS[x.status].label}</Chip>
              <span className="text-xs text-neutral-500">
                RFQ V{x.rfqVersionNo} · round {x.round} · {x.source === 'SINGLE_QUOTE' ? 'the single quote is the QCR' : 'uploaded'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {x.hasFile && (
                <Button size="sm" variant="tertiary-neutral" onClick={() => openUrl(() => placementService.qcrFile(c.id, x.id), toast.error)}>
                  {x.fileName || 'Open file'}
                </Button>
              )}
              {x.status === 'DRAFT' && p.qcr && (
                <>
                  <Button size="sm" variant="secondary-neutral" onClick={() => setDrafting(true)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="tertiary-neutral"
                    loading={busy === `discard-${x.id}`}
                    onClick={() =>
                      Modal.confirm({
                        closable: true,
                        title: `Discard the QCR V${x.version} draft?`,
                        content: 'The quotes stay decided.',
                        okText: 'Discard',
                        onOk: () => act(`discard-${x.id}`, () => placementService.discardQcr(c.id, x.id, c.version), 'Draft discarded'),
                      })
                    }
                  >
                    Discard
                  </Button>
                  <Button
                    size="sm"
                    loading={busy === `release-${x.id}`}
                    onClick={() => {
                      const early = x.usableInsurers < q.threshold && !p.reviewQcr;
                      Modal.confirm({
                        closable: true,
                        title: early ? `Send QCR V${x.version} to the Placement Head?` : `Release QCR V${x.version} to the RM?`,
                        content: early
                          ? `It has ${plural(x.usableInsurers, 'usable insurer')}, fewer than ${q.threshold}: the Head reviews an early release first.`
                          : `${plural(x.rows.length, 'quote')} go to the opportunity as quotes, and the RM gets a to-do to send the QCR. A released QCR never changes.`,
                        okText: early ? 'Send for review' : 'Release',
                        onOk: () =>
                          act(`release-${x.id}`, () => placementService.releaseQcr(c.id, x.id, c.version), early ? 'Sent to the Head' : 'Released to the RM'),
                      });
                    }}
                  >
                    {x.usableInsurers < q.threshold && !p.reviewQcr ? 'Send for review' : 'Release to the RM'}
                  </Button>
                </>
              )}
              {x.status === 'IN_REVIEW' && p.reviewQcr && (
                <>
                  <Button size="sm" variant="secondary-neutral" onClick={() => setReturning(x)}>
                    Return
                  </Button>
                  <Button
                    size="sm"
                    loading={busy === `approve-${x.id}`}
                    onClick={() => act(`approve-${x.id}`, () => placementService.reviewQcr(c.id, x.id, true, undefined, c.version), 'Approved and released')}
                  >
                    Approve and release
                  </Button>
                </>
              )}
            </div>
          </div>
          {x.earlyReleaseReason && <div className="mt-1 text-xs text-amber-700">Early release: {x.earlyReleaseReason}</div>}
          {x.reviewNote && (
            <div className="mt-1 text-xs text-neutral-600">
              Head's note: {x.reviewNote}
              {x.reviewedBy ? ` (${x.reviewedBy})` : ''}
            </div>
          )}
          {x.note && <div className="mt-1 text-xs text-neutral-600">Note: {x.note}</div>}
          <table className="mt-2 w-full border-collapse text-sm">
            <tbody>
              {x.rows.map((r) => (
                <tr key={r.id} className="border-0 border-t border-solid border-neutral-100 align-top">
                  <td className="py-1 pr-2">
                    {r.insurerName}
                    {r.threadRef ? <span className="text-xs text-neutral-500"> · {r.threadRef}</span> : null}
                  </td>
                  <td className="py-1 pr-2">{inr(r.premium)}</td>
                  <td className="py-1 pr-2 text-neutral-600">{r.sumInsured || '-'}</td>
                  <td className="py-1 pr-2 text-neutral-600">valid to {fmtDate(r.validUntil)}</td>
                  <td className="py-1 text-xs text-neutral-600">{r.terms}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-1 text-xs text-neutral-400">
            {x.releasedAt
              ? `Released ${fmtDateTime(x.releasedAt)}${x.releasedBy ? ` by ${x.releasedBy}` : ''}`
              : x.submittedAt
                ? `Sent for review ${fmtDateTime(x.submittedAt)}${x.submittedBy ? ` by ${x.submittedBy}` : ''}`
                : `Drafted by ${x.createdBy || '-'} · ${fmtDateTime(x.createdAt)}`}
          </div>
        </div>
      ))}

      {deciding && (
        <DecideModal
          doc={deciding}
          onClose={() => setDeciding(null)}
          onSubmit={(v) =>
            act('decide', () => placementService.decideQuote(c.id, deciding.id, { ...v, version: c.version }), 'Decision saved').then((ok) => {
              if (ok) setDeciding(null);
            })
          }
          busy={busy === 'decide'}
        />
      )}
      {drafting && (
        <QcrModal
          q={q}
          open={open}
          onClose={() => setDrafting(false)}
          busy={busy === 'qcr'}
          onSubmit={(data, file) =>
            act('qcr', () => placementService.saveQcr(c.id, { ...data, version: c.version }, file), 'QCR draft saved').then((ok) => {
              if (ok) setDrafting(false);
            })
          }
        />
      )}
      <Modal open={!!returning} title={`Return QCR V${returning?.version} to the Executive`} onCancel={() => setReturning(null)} footer={null} destroyOnHidden>
        <Form
          layout="vertical"
          onFinish={(v) =>
            returning &&
            act('return', () => placementService.reviewQcr(c.id, returning.id, false, v.note, c.version), 'Returned to draft').then((ok) => {
              if (ok) setReturning(null);
            })
          }
        >
          <Form.Item name="note" label="What should change" rules={[{ required: true, message: 'Say what should change' }]}>
            <FieldTextarea minRows={3} maxLength={1000} />
          </Form.Item>
          <Button type="submit" loading={busy === 'return'}>
            Return
          </Button>
        </Form>
      </Modal>
      <Modal open={restarting} title="Ask Insurers to Revise Their Quotes" onCancel={() => setRestarting(false)} footer={null} destroyOnHidden>
        <Form
          layout="vertical"
          initialValues={{ text: revision ? revision.reason : '' }}
          onFinish={(v) =>
            act('restart', () => placementService.restart(c.id, v.threadIds, v.text, c.version), 'Revised quote requests queued').then((ok) => {
              if (ok) setRestarting(false);
            })
          }
        >
          <Form.Item name="threadIds" label="Threads" rules={[{ required: true, message: 'Pick at least one thread' }]}>
            <Checkbox.Group options={threads.map((t) => ({ value: t.threadId, label: `${t.threadRef} · ${t.label}` }))} />
          </Form.Item>
          <Form.Item name="text" label="What to revisit" rules={[{ required: true, message: 'Write what the insurers should revisit' }]}
            extra="Sent from your Gmail in each insurer's thread (INS-T06); the threads go back to the market with a fresh clock.">
            <FieldTextarea minRows={4} maxLength={4000} />
          </Form.Item>
          <Button type="submit" loading={busy === 'restart'}>
            Send
          </Button>
        </Form>
      </Modal>
    </Panel>
  );
}

function DecideModal({
  doc,
  onClose,
  onSubmit,
  busy,
}: {
  doc: PlacementQuoteDoc;
  onClose: () => void;
  onSubmit: (v: { decision: string; note?: string; premium?: number | null }) => void;
  busy: boolean;
}) {
  const [decision, setDecision] = useState<string>(doc.decision && doc.decision !== 'SUPERSEDED' ? doc.decision : 'USABLE');
  const usableBlocked = doc.openQuestion ? 'The thread has an open insurer question: reply to it first.' : !doc.current ? 'This quote answers an older RFQ version.' : null;
  return (
    <Modal open title={`${doc.threadRef} · ${doc.fileName}`} onCancel={onClose} footer={null} destroyOnHidden>
      <Form
        layout="vertical"
        initialValues={{ premium: doc.premium, note: doc.decisionNote }}
        onFinish={(v) => onSubmit({ decision, note: v.note, premium: v.premium ?? null })}
      >
        <Form.Item label="Decision">
          <Segmented
            value={decision}
            onChange={(v) => setDecision(String(v))}
            options={[
              { value: 'USABLE', label: <Tooltip title={usableBlocked}>Usable</Tooltip>, disabled: !!usableBlocked },
              { value: 'CLARIFICATION', label: 'Needs clarification' },
              { value: 'EXCLUDED', label: 'Exclude from QCR' },
            ]}
          />
          {usableBlocked && <div className="mt-1 text-xs text-amber-700">{usableBlocked}</div>}
        </Form.Item>
        <Form.Item name="premium" label="Premium (optional)" extra="Only for the target flag; a premium over the target never excludes a quote.">
          <InputNumber className="w-full" min={0} prefix="₹" />
        </Form.Item>
        <Form.Item
          name="note"
          label={decision === 'EXCLUDED' ? 'Why it is excluded' : decision === 'CLARIFICATION' ? 'What needs clarifying' : 'Note (optional)'}
          rules={decision === 'EXCLUDED' ? [{ required: true, message: 'Say why the quote is excluded' }] : []}
        >
          <FieldTextarea minRows={2} maxLength={1000} />
        </Form.Item>
        {decision === 'CLARIFICATION' && (
          <Alert type="info" showIcon className="mb-3" message="Reply to the insurer from the thread to ask; a revised quote comes back as a new version." />
        )}
        <Button type="submit" loading={busy} disabled={decision === 'USABLE' && !!usableBlocked}>
          Save
        </Button>
      </Form>
    </Modal>
  );
}

interface RowState {
  include: boolean;
  premium: number | null;
  sumInsured: string;
  validUntil: string;
  terms: string;
}

function QcrModal({
  q,
  open,
  onClose,
  onSubmit,
  busy,
}: {
  q: PlacementQuotes;
  open: PlacementQcr | null;
  onClose: () => void;
  onSubmit: (data: { rows: { quoteDocId: number; premium: number | string; sumInsured?: string; validUntil: string; terms?: string }[]; earlyReleaseReason?: string; note?: string }, file: File | null) => void;
  busy: boolean;
}) {
  const usable = useMemo(() => q.quotes.filter((d) => d.decision === 'USABLE' && d.current), [q]);
  const defaultValid = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [rows, setRows] = useState<Record<number, RowState>>(() => {
    const out: Record<number, RowState> = {};
    usable.forEach((d) => {
      const prev = open?.rows.find((r) => r.quoteDocId === d.id);
      out[d.id] = {
        include: open ? !!prev : true,
        premium: prev?.premium ?? d.premium,
        sumInsured: prev?.sumInsured || '',
        validUntil: prev ? String(prev.validUntil).slice(0, 10) : defaultValid,
        terms: prev?.terms || '',
      };
    });
    return out;
  });
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState<string | undefined>(open?.earlyReleaseReason || undefined);
  const [note, setNote] = useState(open?.note || '');
  const picked = usable.filter((d) => rows[d.id]?.include);
  const insurers = new Set(picked.map((d) => d.insurerId)).size;
  const early = insurers < q.threshold;
  const single = picked.length === 1 && !file && !open?.hasFile;
  const set = (id: number, patch: Partial<RowState>) => setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }));
  const problems = [
    !picked.length ? 'Pick at least one usable quote' : null,
    picked.some((d) => !rows[d.id].premium) ? 'Enter every premium' : null,
    picked.some((d) => !rows[d.id].validUntil) ? 'Enter every valid-until date' : null,
    early && !reason ? 'Choose an early-release reason' : null,
    !single && !file && !(open && open.source === 'MANUAL' && open.hasFile) ? 'Upload the QCR file' : null,
  ].filter(Boolean) as string[];

  return (
    <Modal open width={900} title={open ? `Edit the QCR V${open.version} draft` : 'Draft the QCR'} onCancel={onClose} footer={null} destroyOnHidden>
      <p className="mt-0 text-sm text-neutral-600">
        Tick the usable quotes that go in, type each row as quoted, and upload the QCR. The QCR shows terms as quoted; it never ranks quotes or names a
        preferred market.
      </p>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs text-neutral-500">
            <th className="py-1 font-medium" />
            <th className="py-1 pr-2 font-medium">Quote</th>
            <th className="py-1 pr-2 font-medium">Premium</th>
            <th className="py-1 pr-2 font-medium">Sum insured</th>
            <th className="py-1 pr-2 font-medium">Valid until</th>
            <th className="py-1 font-medium">Terms</th>
          </tr>
        </thead>
        <tbody>
          {usable.map((d) => {
            const r = rows[d.id];
            return (
              <tr key={d.id} className="border-0 border-t border-solid border-neutral-100 align-top">
                <td className="py-2 pr-2">
                  <Checkbox checked={r.include} onChange={(e) => set(d.id, { include: e.target.checked })} />
                </td>
                <td className="py-2 pr-2">
                  <div className="font-semibold">{d.label}</div>
                  <div className="text-xs text-neutral-500">
                    {d.threadRef} · {d.fileName}
                  </div>
                </td>
                <td className="py-2 pr-2">
                  <InputNumber disabled={!r.include} min={1} prefix="₹" value={r.premium ?? undefined} onChange={(v) => set(d.id, { premium: v === null ? null : Number(v) })} />
                </td>
                <td className="py-2 pr-2">
                  <Input disabled={!r.include} maxLength={60} value={r.sumInsured} onChange={(v) => set(d.id, { sumInsured: v})} />
                </td>
                <td className="py-2 pr-2">
                  <Input disabled={!r.include} type="date" value={r.validUntil} onChange={(v) => set(d.id, { validUntil: v})} />
                </td>
                <td className="py-2">
                  <FieldTextarea disabled={!r.include} minRows={1} maxLength={2000} value={r.terms} onChange={(v) => set(d.id, { terms: v})} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <div className="mb-1 text-sm">
            QCR file{' '}
            {picked.length === 1 && !open?.hasFile ? (
              <span className="text-xs text-neutral-500">(optional with one quote: its own file is released as the QCR)</span>
            ) : open?.hasFile && open.source === 'MANUAL' ? (
              <span className="text-xs text-neutral-500">(keeps {open.fileName} unless you upload another)</span>
            ) : null}
          </div>
          <Upload
            accept=".pdf,.jpg,.jpeg,.png"
            maxCount={1}
            beforeUpload={(f) => {
              setFile(f);
              return false;
            }}
            onRemove={() => setFile(null)}
            fileList={file ? [{ uid: '1', name: file.name, status: 'done' }] : []}
          >
            <Button size="sm" variant="secondary-neutral">
              Choose the QCR (PDF, JPG or PNG, 10 MB)
            </Button>
          </Upload>
        </div>
        <div>
          {early && picked.length > 0 && (
            <>
              <div className="mb-1 text-sm">
                Early release: {plural(insurers, 'insurer')} of {q.threshold}
              </div>
              <Select className="w-full" placeholder="Why release early" value={reason} onChange={setReason}
                options={q.reasons.earlyRelease.map((r) => ({ value: r, label: r }))} />
              <div className="mt-1 text-xs text-neutral-500">The Placement Head reviews an early release; the RM sees the reason.</div>
            </>
          )}
        </div>
      </div>
      <FieldTextarea className="mt-3" minRows={2} maxLength={1000} placeholder="Note for the RM (optional)" value={note} onChange={(v) => setNote(v)} />
      {problems.length > 0 && <div className="mt-2 text-xs text-amber-700">{problems.join(' · ')}</div>}
      <div className="mt-3">
        <Button
          loading={busy}
          disabled={problems.length > 0}
          onClick={() =>
            onSubmit(
              {
                rows: picked.map((d) => ({
                  quoteDocId: d.id,
                  premium: rows[d.id].premium as number,
                  sumInsured: rows[d.id].sumInsured || undefined,
                  validUntil: rows[d.id].validUntil,
                  terms: rows[d.id].terms || undefined,
                })),
                earlyReleaseReason: early ? reason : undefined,
                note: note || undefined,
              },
              file,
            )
          }
        >
          Save the draft
        </Button>
      </div>
    </Modal>
  );
}

/** The exclusive placement mandate (display-only): request it of the RM, remind, withdraw; what the client answered. */
export function MandatePanel({ c, onChange }: { c: PlacementCaseDetail; onChange: (d: PlacementCaseDetail) => void }) {
  const { message } = App.useApp();
  const { q } = useQuotes(c, true);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<PlacementMandate | null>(null);
  if (!q || (c.stage === 'CLOSED' && !q.mandates.length)) return null;
  const current = q.mandates[0] || null;
  const canAsk = !!c.permissions.mandate && !q.mandates.some((m) => m.status === 'REQUESTED' || m.status === 'SIGNED');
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
  return (
    <Panel title="Exclusive Mandate">
      {!current && <div className="text-sm text-neutral-500">None asked for. It is display-only: it never changes the panel or the quote threshold.</div>}
      {current && (
        <div className="text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{current.ref}</span>
            <Chip tone={MANDATE_STATUS[current.status].tone}>{MANDATE_STATUS[current.status].label}</Chip>
          </div>
          <div className="text-xs text-neutral-600">
            {current.reason}
            {current.preferredInsurerName ? ` · preferred: ${current.preferredInsurerName}` : ''}
          </div>
          {current.rmAnswer === 'CONSIDERING' && current.status === 'REQUESTED' && (
            <div className="text-xs text-neutral-600">Client considering: {current.rmNote}</div>
          )}
          {current.reference && <div className="text-xs text-neutral-600">Reference {current.reference}</div>}
          {current.declineReason && <div className="text-xs text-neutral-600">Declined: {current.declineReason}</div>}
          {current.withdrawnNote && <div className="text-xs text-neutral-600">Withdrawn: {current.withdrawnNote}</div>}
          <div className="text-xs text-neutral-400">
            Asked {fmtDateTime(current.requestedAt)} by {current.requestedBy}
            {current.reminders ? ` · ${plural(current.reminders, 'reminder')}` : ''}
          </div>
          {current.status === 'REQUESTED' && c.permissions.mandate && (
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="secondary-neutral" loading={busy === 'remind'}
                onClick={() => act('remind', () => placementService.remindMandate(c.id, current.id, c.version), 'The RM is reminded')}>
                Remind
              </Button>
              <Button size="sm" variant="tertiary-neutral" onClick={() => setWithdrawing(current)}>
                Withdraw
              </Button>
            </div>
          )}
        </div>
      )}
      {canAsk && (
        <div className="mt-3">
          <Button size="sm" variant="secondary-neutral" onClick={() => setAsking(true)}>
            Ask the RM for a mandate…
          </Button>
        </div>
      )}
      <Modal open={asking} title="Ask the RM for an Exclusive Placement Mandate" onCancel={() => setAsking(false)} footer={null} destroyOnHidden>
        <Form
          layout="vertical"
          onFinish={(v) =>
            act('ask', () => placementService.requestMandate(c.id, { ...v, version: c.version }), 'Request sent to the RM').then((ok) => {
              if (ok) setAsking(false);
            })
          }
        >
          <Form.Item name="reason" label="Reason" rules={[{ required: true, message: 'Choose a reason' }]}>
            <Select options={q.reasons.mandateRequest.map((r) => ({ value: r, label: r }))} />
          </Form.Item>
          <Form.Item name="preferredInsurerId" label="Preferred insurer (optional)">
            <Select allowClear showSearch optionFilterProp="label" options={q.insurers.map((i) => ({ value: i.id, label: i.name }))} />
          </Form.Item>
          <Form.Item name="message" label="Message to the RM (optional)">
            <FieldTextarea minRows={3} maxLength={1000} />
          </Form.Item>
          <Button type="submit" loading={busy === 'ask'}>
            Send
          </Button>
        </Form>
      </Modal>
      <Modal open={!!withdrawing} title={`Withdraw ${withdrawing?.ref}`} onCancel={() => setWithdrawing(null)} footer={null} destroyOnHidden>
        <Form
          layout="vertical"
          onFinish={(v) =>
            withdrawing &&
            act('withdraw', () => placementService.withdrawMandate(c.id, withdrawing.id, v.note, c.version), 'Request withdrawn').then((ok) => {
              if (ok) setWithdrawing(null);
            })
          }
        >
          <Form.Item name="note" label="Why" rules={[{ required: true, message: 'Say why' }]}>
            <FieldTextarea minRows={2} maxLength={500} />
          </Form.Item>
          <Button type="submit" loading={busy === 'withdraw'}>
            Withdraw
          </Button>
        </Form>
      </Modal>
    </Panel>
  );
}
