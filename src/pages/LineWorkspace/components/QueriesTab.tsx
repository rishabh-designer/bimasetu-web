import { Alert, App, Input, Modal } from 'antd';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import EmptyState from '../../../components/EmptyState';
import lineService from '../../../services/lines';
import { CommandResult, LineQuery, LineWorkspace } from '../../../services/types';
import { PlacementMandate } from '../../../services/placement';
import type { RcFile } from 'antd/es/upload';
import {
  AttachFiles,
  filesPayload,
  openQueryFile,
  QueryFile,
  QueryFileLinks,
  QueryFileList,
  QueryFilesPicker,
} from '../../../components/QueryFiles';
import { errorMessage, fmtDateTime } from '../../../utils/format';
import { toast } from '../../../components/Toast';
import { FieldTextarea } from '../../../components/FieldInput';

type Run = (fn: () => Promise<CommandResult>, success: string) => Promise<CommandResult | undefined | null | void>;

/** Placement's exclusive mandate requests on the line's case, the open one first (a waiting item in Queries). */
export const lineMandates = (line: LineWorkspace) =>
  [...(line.placementCase?.mandates || [])].sort(
    (a, b) => Number(b.status === 'REQUESTED') - Number(a.status === 'REQUESTED') || b.requestedAt.localeCompare(a.requestedAt),
  );

/**
 * Questions Placement, Payment Ops and Post-payment Ops asked the owner, newest first with the waiting ones on top,
 * and placement's exclusive mandate requests (sign the mandate letter). The owner answers here; the answer goes back
 * to the desk that asked.
 */
export default function QueriesTab({
  line,
  onReply,
  onMandate,
}: {
  line: LineWorkspace;
  onReply: (q: LineQuery) => void;
  /** Record the client's answer to the open mandate request; absent when this user cannot act on the line. */
  onMandate?: () => void;
}) {
  const queries = line.queries || [];
  const mandates = lineMandates(line);
  const openMandates = mandates.filter((m) => m.status === 'REQUESTED').length;
  const waitingOnYou = queries.filter((q) => q.canReply).length + (onMandate ? openMandates : 0);
  const waiting = queries.filter((q) => q.waiting).length + openMandates;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <div className="text-base font-semibold text-neutral-800">Queries</div>
        <div className="text-xs text-neutral-500">
          {waitingOnYou
            ? `${waitingOnYou} ${waitingOnYou === 1 ? 'query' : 'queries'} waiting on you`
            : waiting
              ? `${waiting} waiting on ${line.ownerName}`
              : 'Nothing waiting'}
        </div>
      </div>
      <div className="mb-4 text-xs text-neutral-500">
        Questions from Placement, Payment Ops and Post-payment Ops, and placement's mandate requests. Answer them here; the
        reply goes back to the team that asked.
      </div>
      {!queries.length && !mandates.length ? (
        <EmptyState
          title="No queries"
          body="When Payment Ops or Post-payment Ops asks the owner something, it shows here."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {mandates.map((m) => (
            <MandateCard key={`m${m.id}`} m={m} caseCode={line.placementCase?.code} ownerName={line.ownerName} onAnswer={onMandate} />
          ))}
          {queries.map((q) => (
            <QueryCard key={q.id} lineId={line.id} q={q} ownerName={line.ownerName} onReply={() => onReply(q)} />
          ))}
        </div>
      )}
    </div>
  );
}

const MANDATE_STATUS: Record<PlacementMandate['status'], string> = {
  REQUESTED: 'Waiting',
  SIGNED: 'Signed',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
};

/** Placement asks the client to sign an exclusive placement mandate letter; the owner records the client's answer. */
function MandateCard({
  m,
  caseCode,
  ownerName,
  onAnswer,
}: {
  m: PlacementMandate;
  caseCode?: string;
  ownerName: string;
  onAnswer?: () => void;
}) {
  const open = m.status === 'REQUESTED';
  const asked = [m.requestedBy, 'Placement', caseCode, m.ref, fmtDateTime(m.requestedAt)].filter(Boolean).join(' · ');
  const answer = [
    m.reference ? `Signed · ref ${m.reference}` : null,
    m.declineReason ? `Declined · ${m.declineReason}` : null,
    m.rmAnswer === 'CONSIDERING' && open ? 'Client considering' : null,
    m.rmNote,
    m.withdrawnNote ? `Withdrawn by placement · ${m.withdrawnNote}` : null,
  ].filter(Boolean);
  return (
    <div className={`rounded-lg border border-solid p-4 ${open ? 'border-amber-300 bg-amber-50/40' : 'border-neutral-200'}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <Chip tone="violet">Mandate letter</Chip>
          {open ? (
            <Chip tone="amber" dot>
              {m.rmAnswer === 'CONSIDERING' ? 'Client considering' : `Waiting on ${ownerName}`}
            </Chip>
          ) : (
            <Chip tone={m.status === 'SIGNED' ? 'green' : m.status === 'DECLINED' ? 'red' : 'neutral'} dot>
              {MANDATE_STATUS[m.status]}
            </Chip>
          )}
          <span>{asked}</span>
        </div>
        {open && onAnswer && (
          <Button size="sm" onClick={onAnswer}>
            Record the client's answer
          </Button>
        )}
      </div>
      <div className="mt-3 text-sm text-neutral-800">
        <span className="font-semibold">Q: </span>
        Get the client to sign an exclusive placement mandate letter: {m.reason}
        {m.preferredInsurerName ? ` · preferred insurer ${m.preferredInsurerName}` : ''}
      </div>
      {m.message && <div className="mt-1 text-sm text-neutral-700">{m.message}</div>}
      {m.reminders > 0 && open && (
        <div className="mt-1 text-xs text-neutral-500">Reminded {m.reminders}× · last {m.remindedAt ? fmtDateTime(m.remindedAt) : ''}</div>
      )}
      {answer.length > 0 && (
        <div className="mt-2 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
          <span className="font-semibold">A: </span>
          {answer.join(' · ')}
          {m.answeredBy && (
            <div className="mt-1 text-xs text-neutral-500">
              {[m.answeredBy, m.answeredAt ? fmtDateTime(m.answeredAt) : null].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function QueryCard({ lineId, q, ownerName, onReply }: { lineId: number; q: LineQuery; ownerName: string; onReply: () => void }) {
  const { message } = App.useApp();
  const openFile = (f: QueryFile) => openQueryFile(lineService.queryFileUrl(lineId, f.id), f).catch((e) => toast.error(errorMessage(e)));
  const asked = [q.askedByName, q.teamLabel, q.ref, q.askedAt ? fmtDateTime(q.askedAt) : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="rounded-lg border border-solid border-neutral-200 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <Chip tone="violet">{q.teamLabel}</Chip>
          {q.waiting ? (
            <Chip tone="amber" dot>
              Waiting on {ownerName}
            </Chip>
          ) : (
            <Chip tone="green" dot>
              Answered
            </Chip>
          )}
          <span>{asked}</span>
        </div>
        {q.canReply && (
          <Button size="sm" onClick={onReply}>
            Reply
          </Button>
        )}
      </div>
      <div className="mt-3 text-sm text-neutral-800">
        <span className="font-semibold">Q: </span>
        {q.question}
        <QueryFileList lineId={lineId} query={q.id} side="question" files={q.questionFiles} />
      </div>
      <QueryFileLinks files={q.files || []} onOpen={openFile} label="Attached:" />
      {!q.waiting && (q.reply || q.answerFiles?.length || q.replyFiles?.length) && (
        <div className="mt-2 rounded-md bg-neutral-50 px-3 py-2 text-sm text-neutral-700">
          <span className="font-semibold">A: </span>
          {q.reply || <span className="text-neutral-500">Files attached</span>}
          <QueryFileList lineId={lineId} query={q.id} side="reply" files={q.answerFiles} />
          <QueryFileLinks files={q.replyFiles || []} onOpen={openFile} label="Your files:" />
          <div className="mt-1 text-xs text-neutral-500">
            {[q.repliedByName, q.repliedAt ? fmtDateTime(q.repliedAt) : null].filter(Boolean).join(' · ')}
          </div>
        </div>
      )}
    </div>
  );
}

/** The owner answers a desk's query (with files, for Placement); the answer goes back to the desk. */
export function ReplyQueryModal({
  line,
  query,
  busy,
  onClose,
  run,
}: {
  line: LineWorkspace;
  query: LineQuery | null;
  busy: boolean;
  onClose: () => void;
  run: Run;
}) {
  const [reply, setReply] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [uploads, setUploads] = useState<RcFile[]>([]);
  useEffect(() => {
    if (query) {
      setReply('');
      setFiles([]);
      setUploads([]);
    }
  }, [query]);
  // the client's question from their email: the answer goes back to them on the same thread, text only
  const client = query?.team === 'CUSTOMER';
  const submit = async () => {
    if (!query) return;
    const payload = client ? [] : await filesPayload(files);
    const res = await run(
      () =>
        lineService.replyQuery(
          line.id,
          { queryId: Number(query.id), reply: reply.trim(), files: payload, version: line.version },
          uploads,
        ),
      client ? 'Answer saved (the Activity tab says whether it was emailed)' : `Answer sent to ${query.teamLabel}`,
    );
    if (res) onClose();
  };
  return (
    <Modal
      open={!!query}
      maskClosable={false}
      onCancel={onClose}
      title={client ? 'Answer the client' : `Reply to ${query?.teamLabel || 'the desk'}`}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} disabled={client ? !reply.trim() : !reply.trim() && !files.length && !uploads.length} onClick={submit}>
            {client ? 'Email the answer' : 'Send reply'}
          </Button>
        </div>
      }
    >
      {query && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={query.question}
          description={
            <>
              {query.askedByName ? `Asked by ${query.askedByName}` : null}
              <QueryFileList lineId={line.id} query={query.id} side="question" files={query.questionFiles} />
            </>
          }
        />
      )}
      <FieldTextarea
        minRows={4}
        maxLength={1000}
        placeholder="Your answer"
        value={reply}
        onChange={(v) => setReply(v)}
      />
      {client ? (
        <div className="mt-2 text-xs text-neutral-500">
          Goes to the client as a reply on their mail thread, from your Gmail. If your Gmail is not connected it is only recorded here: reply to the client yourself.
        </div>
      ) : query?.canAttach ? (
        <div className="mt-3">
          <div className="mb-1 text-xs text-neutral-500">Files for {query.teamLabel} (optional)</div>
          <QueryFilesPicker files={uploads} onChange={setUploads} />
        </div>
      ) : (
        <AttachFiles files={files} onChange={setFiles} />
      )}
    </Modal>
  );
}
