import { ThunderboltOutlined } from '@ant-design/icons';
import { Alert, App, Checkbox, Collapse, Form, Input, Modal, Select, Skeleton, Timeline, Tooltip, Upload } from 'antd';
import type { RcFile } from 'antd/es/upload';
import { useCallback, useEffect, useState } from 'react';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import placementService, {
  MarketEntity,
  MarketThread,
  PlacementCaseDetail,
  PlacementMarket,
  RmContextItem,
  RmInclude,
  ThreadStatus,
} from '../../services/placement';
import { errorMessage, fmtDateTime, fromNow, plural, workingDuration } from '../../utils/format';
import { QueryFile, QueryFileLinks, QueryFilesPicker, openQueryFile } from '../../components/QueryFiles';
import { APPETITE_LABEL, Panel } from './common';
import Mailbox, { REPLY_OK } from './Mailbox';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

const THREAD_TONE: Record<ThreadStatus, 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet'> = {
  RFQ_SENT: 'neutral',
  ACKNOWLEDGED: 'blue',
  INSURER_CLARIFICATION: 'amber',
  AWAITING_RM: 'blue',
  QUOTE_RECEIVED: 'green',
  QUOTE_USABLE: 'green',
  QUOTE_CLARIFICATION: 'amber',
  QUOTE_EXCLUDED: 'neutral',
  DECLINED: 'red',
};
const FOLLOW_UP_OK: ThreadStatus[] = ['RFQ_SENT', 'ACKNOWLEDGED', 'INSURER_CLARIFICATION', 'QUOTE_CLARIFICATION'];

async function openLink(get: () => Promise<{ url: string }>, onError: (m: string) => void) {
  try {
    const { url } = await get();
    window.open(url, '_blank', 'noopener');
  } catch (e) {
    onError(errorMessage(e));
  }
}

/**
 * The market on the case page (phase 3): pick insurer + branch entities and send the RFQ to market from your own
 * Gmail; then each insurer's thread with its clock, follow-ups, questions and quotes, and the mail trail.
 */
/** part: threads = insurer selection, then the threads; mail = the mailbox. Neither: both. empty shows when there is nothing yet. */
export default function MarketPanel({
  c,
  onChange,
  part,
  empty,
}: {
  c: PlacementCaseDetail;
  onChange: (d: PlacementCaseDetail) => void;
  part?: 'threads' | 'mail';
  empty?: React.ReactNode;
}) {
  const { message } = App.useApp();
  const [m, setM] = useState<PlacementMarket | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [floating, setFloating] = useState(false);
  const [adding, setAdding] = useState(false);
  // the RM's answers and files ticked to go with the RFQ mail; reset to all each time a dialog opens
  const [include, setInclude] = useState<RmInclude>({ queryIds: [], fileIds: [] });
  const tickAll = () =>
    setInclude({
      queryIds: (m?.rmContext || []).map((q) => q.id),
      fileIds: (m?.rmContext || []).flatMap((q) => q.files.map((f) => f.id)),
    });
  const [asking, setAsking] = useState<MarketThread | null>(null);
  const [replying, setReplying] = useState<MarketThread | null>(null);
  const [replyForm] = Form.useForm<{ text: string }>();
  const [drafting, setDrafting] = useState(false);
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const [uploading, setUploading] = useState<MarketThread | null>(null);
  const [quoteFile, setQuoteFile] = useState<File | null>(null);
  const [askFiles, setAskFiles] = useState<RcFile[]>([]);
  const p = c.permissions;
  const show = c.stage === 'INSURER_SELECTION' || c.panelLocked;

  const load = useCallback(() => {
    if (!show) return;
    placementService.market(c.id).then(setM).catch((e) => toast.error(errorMessage(e)));
  }, [c.id, show, message]);
  useEffect(load, [load, c.version]);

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

  /** Asks the AI for a reply to the insurer's latest mail and puts it in the Reply box for the desk to edit. */
  const draftReply = async (t: MarketThread, extra?: string) => {
    setDrafting(true);
    setDraftNote(null);
    try {
      const d = await placementService.aiDraft(c.id, t.id, extra || undefined);
      replyForm.setFieldsValue({ text: d.text });
      setDraftNote(d.notes || 'Drafted by AI: read it and fill any [placeholders] before sending.');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDrafting(false);
    }
  };
  const openReply = (t: MarketThread, draft: boolean) => {
    setDraftNote(null);
    setInstruction('');
    setReplying(t);
    if (draft) draftReply(t);
  };

  if (!show) return <>{empty ?? null}</>;
  if (!m) return <Skeleton active />;
  const mailEmpty = !m.trail.length && !m.threads.length;

  const picked = m.entities.filter((e) => e.selected);
  const mb = m.mailbox;
  const mailboxAlert =
    mb && mb.state !== 'CONNECTED' ? (
      <Alert
        className="mb-3"
        showIcon
        type={mb.state === 'NOT_CONFIGURED' ? 'info' : 'warning'}
        message={
          mb.state === 'NOT_CONFIGURED'
            ? 'Gmail is not set up on this server: insurer mail is recorded on the trail, not sent.'
            : mb.state === 'UNKNOWN'
              ? 'Gmail is not answering: mail waits and is retried.'
              : mb.state === 'NO_SEND'
                ? `Your Gmail (${mb.email}) is connected without send permission: reconnect it with Connect Gmail on the Mail trail below.`
                : `Your Gmail (${mb.email}) is not connected for placement: connect it with Connect Gmail on the Mail trail below.`
        }
      />
    ) : null;

  return (
    <>
      {part !== 'mail' && (!m.panelLocked ? (
        <Panel title={`Insurer selection · RFQ V${m.rfqVersionNo}${m.productGroup ? ` · ${m.productGroup} contacts` : ''}`}>
          {mailboxAlert}
          {!m.entities.length ? (
            <div className="text-sm text-neutral-500">
              No insurer has a contact for {m.productGroup ? `the ${m.productGroup} group` : "this product's group"}. Add contacts in
              Placement masters.
            </div>
          ) : (
            <>
              {m.entities.some((e) => e.autoSelected) && (
                <div className="mb-2 text-sm text-neutral-600">
                  The insurers in appetite for this product are ticked. Untick any to leave it out, or tick more to add them.
                </div>
              )}
              <EntityTable
                entities={m.entities}
                disabled={!p.select}
                busy={busy}
                onToggle={(e, selected) =>
                  act(`sel-${e.insurerId}-${e.branchId}`, () =>
                    placementService.select(c.id, { insurerId: e.insurerId, branchId: e.branchId, selected, version: c.version }),
                  )
                }
              />
            </>
          )}
          {p.float && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-sm text-neutral-600">{plural(picked.length, 'insurer')} picked</span>
              <Button
                size="sm"
                disabled={!picked.length}
                onClick={() => {
                  tickAll();
                  setFloating(true);
                }}
              >
                Send RFQ to market
              </Button>
            </div>
          )}
        </Panel>
      ) : (
        <Panel title={`Insurer Threads · ${plural(m.threads.length, 'thread')}`}>
          {mailboxAlert}
          <ThreadList
            threads={m.threads}
            canWork={p.threads}
            busy={busy}
            onFollowUp={(t) =>
              act(`fu-${t.id}`, () => placementService.followUp(c.id, t.id, c.version), `Follow-up queued on ${t.ref}`)
            }
            onAsk={(t) => {
              setAskFiles([]);
              setAsking(t);
            }}
            onReply={(t) => openReply(t, false)}
            onUpload={(t) => {
              setQuoteFile(null);
              setUploading(t);
            }}
            onOpenQuote={(docId) => openLink(() => placementService.quoteFile(c.id, docId), (t) => toast.error(t))}
            onOpenQueryFile={(f) => openQueryFile(placementService.queryFileUrl(c.id, f.id), f).catch((e) => toast.error(errorMessage(e)))}
          />
          {p.addInsurer && (
            <div className="mt-3 text-right">
              <Button
                size="sm"
                variant="secondary-neutral"
                onClick={() => {
                  tickAll();
                  setAdding(true);
                }}
              >
                Approach another insurer
              </Button>
            </div>
          )}
        </Panel>
      ))}

      {part === 'mail' && mailEmpty && empty}
      {part !== 'threads' && !mailEmpty && (
        <Mailbox
          c={c}
          m={m}
          canWork={p.threads}
          onReply={openReply}
          resending={busy?.startsWith('resend-') ? Number(busy.slice(7)) : null}
          onResend={(mail) => act(`resend-${mail.id}`, () => placementService.resendMail(c.id, mail.id, c.version), 'Mail queued to send')}
        />
      )}

      <Modal open={floating} title={`Send RFQ V${m.rfqVersionNo} to Market`} onCancel={() => setFloating(false)} footer={null} destroyOnHidden>
        <div className="mb-3 text-sm text-neutral-600">
          Each insurer gets its own mail and thread, from your Gmail:{' '}
          <span className="font-medium">{picked.map((e) => e.label).join(', ')}</span>. The RFQ's answers go in the mail and its
          files are attached.
        </div>
        <Form
          layout="vertical"
          onFinish={async (v) => {
            if (await act('float', () => placementService.float(c.id, v.note, c.version, include), 'RFQ sent to market')) setFloating(false);
          }}
        >
          <RmContextPicker
            items={m.rmContext || []}
            value={include}
            onChange={setInclude}
            onOpenFile={(f) => openQueryFile(placementService.queryFileUrl(c.id, f.id), f).catch((e) => toast.error(errorMessage(e)))}
          />
          <Form.Item name="note" label="Note to the insurers (optional)">
            <FieldTextarea minRows={3} maxLength={2000} placeholder="Anything the underwriter should know" />
          </Form.Item>
          <Button type="submit" loading={busy === 'float'}>
            Send to {plural(picked.length, 'insurer')}
          </Button>
        </Form>
      </Modal>

      <Modal open={adding} title="Approach Another Insurer" onCancel={() => setAdding(false)} footer={null} destroyOnHidden>
        <Form
          layout="vertical"
          onFinish={async (v) => {
            const [insurerId, branchId] = String(v.entity).split(':').map(Number);
            if (
              await act(
                'add',
                () => placementService.addInsurer(c.id, { insurerId, branchId: branchId || null, note: v.note, version: c.version, include }),
                'RFQ sent',
              )
            )
              setAdding(false);
          }}
        >
          <Form.Item name="entity" label="Insurer and branch" rules={[{ required: true, message: 'Choose one' }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={m.entities
                .filter((e) => !e.threaded)
                .map((e) => ({ value: `${e.insurerId}:${e.branchId || 0}`, label: e.lock ? `${e.label} (${e.lock})` : e.label, disabled: !!e.lock }))}
            />
          </Form.Item>
          <RmContextPicker
            items={m.rmContext || []}
            value={include}
            onChange={setInclude}
            onOpenFile={(f) => openQueryFile(placementService.queryFileUrl(c.id, f.id), f).catch((e) => toast.error(errorMessage(e)))}
          />
          <Form.Item name="note" label="Note (optional)">
            <FieldTextarea minRows={2} maxLength={2000} />
          </Form.Item>
          <Button type="submit" loading={busy === 'add'}>
            Send the RFQ
          </Button>
        </Form>
      </Modal>

      <Modal open={!!uploading} title={`Upload a Quote for ${uploading?.label}`} onCancel={() => setUploading(null)} footer={null} destroyOnHidden>
        <div className="mb-3 text-sm text-neutral-600">
          For a quote the email parser did not pick up from {uploading?.ref}. It is recorded as the thread's next quote on RFQ V
          {uploading?.rfqVersionNo}, follow-ups to this insurer stop, and it waits for your decision under Quotes.
        </div>
        <Form
          layout="vertical"
          onFinish={async (v) => {
            if (!uploading || !quoteFile) return;
            if (
              await act(
                'upload',
                () => placementService.uploadQuote(c.id, uploading.id, quoteFile, { note: v.note, version: c.version }),
                `Quote uploaded on ${uploading.ref}`,
              )
            )
              setUploading(null);
          }}
        >
          <Form.Item label="Quote file" required>
            <Upload
              accept=".pdf,.jpg,.jpeg,.png"
              maxCount={1}
              beforeUpload={(f) => {
                setQuoteFile(f);
                return false;
              }}
              onRemove={() => setQuoteFile(null)}
              fileList={quoteFile ? [{ uid: '1', name: quoteFile.name, status: 'done' }] : []}
            >
              <Button size="sm" variant="secondary-neutral">
                Choose the quote (PDF, JPG or PNG, 10 MB)
              </Button>
            </Upload>
          </Form.Item>
          <Form.Item name="note" label="Note (optional)">
            <FieldTextarea minRows={2} maxLength={1000} placeholder="Where it came from, e.g. sent on WhatsApp by the underwriter" />
          </Form.Item>
          <Button type="submit" disabled={!quoteFile} loading={busy === 'upload'}>
            Upload quote
          </Button>
        </Form>
      </Modal>

      <Modal open={!!asking} title={`Ask the RM for ${asking?.ref}`} onCancel={() => setAsking(null)} footer={null} destroyOnHidden>
        {asking?.question && <div className="mb-3 rounded bg-neutral-50 px-3 py-2 text-sm">{asking.question.question}</div>}
        <div className="mb-3 text-sm text-neutral-600">
          {c.rmName} answers in the opportunity's Queries tab. The insurer's clock holds until you reply to the insurer.
        </div>
        <Form
          layout="vertical"
          initialValues={{ question: asking?.question?.question }}
          onFinish={async (v) => {
            if (
              asking &&
              (await act('ask', () => placementService.threadAskRm(c.id, asking.id, v.question, c.version, askFiles), 'Sent to the RM'))
            )
              setAsking(null);
          }}
        >
          <Form.Item name="question" rules={[{ required: true, message: 'Write what the RM should get from the client' }]}>
            <FieldTextarea minRows={4} maxLength={2000} />
          </Form.Item>
          <Form.Item label="Files for the RM (optional)" extra="e.g. the insurer's form for the client to fill">
            <QueryFilesPicker files={askFiles} onChange={setAskFiles} />
          </Form.Item>
          <Button type="submit" loading={busy === 'ask'}>
            Send to the RM
          </Button>
        </Form>
      </Modal>

      <Modal open={!!replying} title={`Reply to ${replying?.label}`} onCancel={() => setReplying(null)} footer={null} destroyOnHidden>
        {replying?.question && (
          <div className="mb-3 rounded bg-neutral-50 px-3 py-2 text-sm">
            <div className="text-xs text-neutral-500">The insurer asked</div>
            {replying.question.question}
            {replying.question.rmAnswer && (
              <>
                <div className="mt-2 text-xs text-neutral-500">The RM said</div>
                {replying.question.rmAnswer}
                <QueryFileLinks
                  files={replying.question.rmReplyFiles || []}
                  onOpen={(f) => openQueryFile(placementService.queryFileUrl(c.id, f.id), f).catch((e) => toast.error(errorMessage(e)))}
                  label="The RM's files:"
                />
              </>
            )}
          </div>
        )}
        <Form
          form={replyForm}
          preserve={false}
          layout="vertical"
          initialValues={{ text: replying?.question?.rmAnswer || '' }}
          onFinish={async (v) => {
            if (replying && (await act('reply', () => placementService.threadReply(c.id, replying.id, v.text, c.version), 'Reply queued')))
              setReplying(null);
          }}
        >
          <div className="mb-2 flex items-center gap-2">
            <Input
              size="small"
              value={instruction}
              maxLength={1000}
              onChange={(v) => setInstruction(v)}
              placeholder="Optional: tell the AI what to say, e.g. claims are nil for 3 years"
            />
            <Button
              size="sm"
              variant="secondary"
              type="button"
              loading={drafting}
              icon={<ThunderboltOutlined />}
              onClick={() => replying && draftReply(replying, instruction)}
            >
              Draft with AI
            </Button>
          </div>
          {draftNote && <div className="mb-2 rounded bg-primary-25 px-2 py-1 text-xs text-primary-600">{draftNote}</div>}
          <Form.Item name="text" rules={[{ required: true, message: 'Write the reply' }]}>
            <FieldTextarea minRows={8} maxLength={4000} disabled={drafting} placeholder={drafting ? 'Drafting…' : undefined} />
          </Form.Item>
          <div className="mb-3 text-xs text-neutral-500">Goes from your Gmail in the insurer's thread; the insurer's clock resumes.</div>
          <Button type="submit" loading={busy === 'reply'}>
            Send reply
          </Button>
        </Form>
      </Modal>
    </>
  );
}

/** What the RM told the desk at RFQ review, which goes to every insurer with the RFQ. */
/**
 * What the RM told placement, to send with the RFQ mail: each answer (from RFQ review or an insurer's question) and
 * the files the RM sent with it, all ticked to start. Ticked answers go in the mail as clarifications from the client;
 * ticked files are attached.
 */
function RmContextPicker({
  items,
  value,
  onChange,
  onOpenFile,
}: {
  items: RmContextItem[];
  value: RmInclude;
  onChange: (v: RmInclude) => void;
  onOpenFile: (f: QueryFile) => void;
}) {
  if (!items.length) return null;
  const allFiles = items.flatMap((q) => q.files.map((f) => f.id));
  const all = value.queryIds.length === items.length && value.fileIds.length === allFiles.length;
  const none = !value.queryIds.length && !value.fileIds.length;
  const toggle = (key: 'queryIds' | 'fileIds', id: number, on: boolean) =>
    onChange({ ...value, [key]: on ? [...value[key], id] : value[key].filter((x) => x !== id) });
  const sizeOf = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  return (
    <div className="mb-4">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium">From the RM, to send with the RFQ</span>
        <Checkbox
          checked={all}
          indeterminate={!all && !none}
          onChange={(e) =>
            onChange(e.target.checked ? { queryIds: items.map((q) => q.id), fileIds: allFiles } : { queryIds: [], fileIds: [] })
          }
        >
          All
        </Checkbox>
      </div>
      <div className="max-h-64 overflow-y-auto rounded border border-solid border-neutral-200">
        {items.map((q) => (
          <div key={q.id} className="border-0 border-b border-solid border-neutral-100 px-3 py-2 text-sm last:border-b-0">
            <Checkbox checked={value.queryIds.includes(q.id)} onChange={(e) => toggle('queryIds', q.id, e.target.checked)}>
              <span className="text-neutral-500">Q:</span> {q.question}
              <div>
                <span className="text-neutral-500">A:</span> {q.reply}
              </div>
              {q.threadRef && (
                <div className="text-xs text-neutral-500">
                  Asked for {q.threadRef}
                  {q.insurerName ? ` (${q.insurerName})` : ''}
                </div>
              )}
            </Checkbox>
            {q.files.map((f) => (
              <div key={f.id} className="ml-6 mt-1">
                <Checkbox checked={value.fileIds.includes(f.id)} onChange={(e) => toggle('fileIds', f.id, e.target.checked)}>
                  Attach{' '}
                  <a
                    className="text-primary-400"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenFile({ id: f.id, name: f.name, size: f.size });
                    }}
                  >
                    {f.name}
                  </a>{' '}
                  <span className="text-xs text-neutral-500">{sizeOf(f.size)}</span>
                </Checkbox>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-1 text-xs text-neutral-500">
        Ticked answers go in the mail as clarifications from the client; ticked files are attached (18 MB in all with the RFQ's files).
      </div>
    </div>
  );
}

function EntityTable({
  entities,
  disabled,
  busy,
  onToggle,
}: {
  entities: MarketEntity[];
  disabled: boolean;
  busy: string | null;
  onToggle: (e: MarketEntity, selected: boolean) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs font-medium text-neutral-500">
            <th className="w-8 px-2 py-2" />
            <th className="px-2 py-2">Insurer · branch</th>
            <th className="px-2 py-2">To</th>
            <th className="px-2 py-2">Appetite</th>
            <th className="px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {entities.map((e) => (
            <tr key={`${e.insurerId}:${e.branchId || 0}`} className="border-0 border-t border-solid border-neutral-100 align-top">
              <td className="px-2 py-2">
                <Checkbox
                  checked={e.selected}
                  disabled={disabled || (!!e.lock && !e.selected) || busy === `sel-${e.insurerId}-${e.branchId}`}
                  onChange={(ev) => onToggle(e, ev.target.checked)}
                  aria-label={`Pick ${e.label}`}
                />
              </td>
              <td className="px-2 py-2 font-medium">
                {e.label}
                {e.selected && e.autoSelected && (
                  <Tooltip title="Ticked by the system: in appetite for this product. Untick it to leave it out.">
                    <span className="ml-2 text-xs font-normal text-neutral-500">auto</span>
                  </Tooltip>
                )}
              </td>
              <td className="px-2 py-2 text-xs text-neutral-600">
                {e.contacts.map((x) => x.name || x.email).join(', ') || '-'}
                {e.ccEmails.length > 0 && <div className="text-neutral-400">CC {e.ccEmails.join(', ')}</div>}
              </td>
              <td className="px-2 py-2">
                {e.appetite ? (
                  <Chip tone={e.appetite === 'YES' ? 'green' : e.appetite === 'NO' ? 'red' : 'amber'}>{APPETITE_LABEL[e.appetite]}</Chip>
                ) : (
                  <span className="text-neutral-400">-</span>
                )}
              </td>
              <td className="px-2 py-2 text-right">{e.lock && <Chip tone="neutral">{e.lock}</Chip>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ThreadClock({ t }: { t: MarketThread }) {
  if (t.held) return <Chip tone="blue">Held for the RM</Chip>;
  if (['DECLINED', 'QUOTE_EXCLUDED', 'QUOTE_USABLE', 'QUOTE_RECEIVED'].includes(t.status) || t.remainingMins === null)
    return <span className="text-neutral-400">-</span>;
  if (t.remainingMins < 0) return <Chip tone="neutral">{workingDuration(-t.remainingMins)} past target</Chip>;
  return <Chip tone="green">{workingDuration(t.remainingMins) || `${t.remainingMins} min`} left</Chip>;
}

function ThreadList({
  threads,
  canWork,
  busy,
  onFollowUp,
  onAsk,
  onReply,
  onUpload,
  onOpenQuote,
  onOpenQueryFile,
}: {
  threads: MarketThread[];
  canWork: boolean;
  busy: string | null;
  onFollowUp: (t: MarketThread) => void;
  onAsk: (t: MarketThread) => void;
  onReply: (t: MarketThread) => void;
  onUpload: (t: MarketThread) => void;
  onOpenQuote: (docId: number) => void;
  onOpenQueryFile: (f: QueryFile) => void;
}) {
  return (
    <Collapse
      items={threads.map((t) => ({
        key: String(t.id),
        label: (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{t.ref}</span>
            <span>{t.label}</span>
            <Chip tone={THREAD_TONE[t.status]}>{t.statusLabel}</Chip>
            <ThreadClock t={t} />
            {t.pendingReview > 0 && <Chip tone="amber">{plural(t.pendingReview, 'mail')} to review</Chip>}
            <span className="text-xs text-neutral-500">
              Follow-ups {t.followUpsSent}/3{!t.followUpsActive && t.followUpsSent < 3 ? ' · stopped' : ''}
            </span>
          </div>
        ),
        extra: canWork ? (
          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            {t.status === 'INSURER_CLARIFICATION' && (
              <Button size="sm" variant="secondary-neutral" onClick={() => onAsk(t)}>
                Ask the RM
              </Button>
            )}
            {REPLY_OK.includes(t.status) && (
              <Button size="sm" onClick={() => onReply(t)}>
                Reply
              </Button>
            )}
            {FOLLOW_UP_OK.includes(t.status) && (
              <Tooltip title={t.followUpsSent >= 3 ? 'The escalation mail again' : `Follow-up ${t.followUpsSent + 1}`}>
                <Button size="sm" variant="tertiary-neutral" loading={busy === `fu-${t.id}`} onClick={() => onFollowUp(t)}>
                  Follow up
                </Button>
              </Tooltip>
            )}
            <Tooltip title="When the email parser did not pick up the insurer's quote">
              <Button size="sm" variant="tertiary-neutral" onClick={() => onUpload(t)}>
                Upload quote
              </Button>
            </Tooltip>
          </div>
        ) : null,
        children: <ThreadDetail t={t} onOpenQuote={onOpenQuote} onOpenQueryFile={onOpenQueryFile} />,
      }))}
    />
  );
}

function ThreadDetail({
  t,
  onOpenQuote,
  onOpenQueryFile,
}: {
  t: MarketThread;
  onOpenQuote: (docId: number) => void;
  onOpenQueryFile: (f: QueryFile) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col gap-3 text-sm">
        <div>
          <div className="text-xs text-neutral-500">To</div>
          {t.contacts.map((x) => (x.name ? `${x.name} <${x.email}>` : x.email)).join(', ')}
          {t.ccEmails.length > 0 && <div className="text-xs text-neutral-500">CC {t.ccEmails.join(', ')}</div>}
          <div className="text-xs text-neutral-400">
            RFQ V{t.rfqVersionNo} sent {fmtDateTime(t.floatedAt)}
            {t.addedAfterFloat ? ' · added after the float' : ''}
            {t.heldMins ? ` · held ${workingDuration(t.heldMins)} in all` : ''}
          </div>
        </div>
        {t.question && (
          <div className="rounded border border-solid border-neutral-200 p-2">
            <div className="text-xs text-neutral-500">Insurer question · {fmtDateTime(t.question.askedAt)}</div>
            <div>{t.question.question}</div>
            {t.question.rmAskedAt && (
              <div className="mt-1 text-xs text-neutral-600">
                {t.question.rmAnswer ? `The RM said: ${t.question.rmAnswer}` : `Asked the RM ${fromNow(t.question.rmAskedAt)}`}
              </div>
            )}
            <QueryFileLinks files={t.question.rmFiles || []} onOpen={onOpenQueryFile} label="Sent to the RM:" />
            <QueryFileLinks files={t.question.rmReplyFiles || []} onOpen={onOpenQueryFile} label="The RM's files:" />
            {t.question.replyText && (
              <div className="mt-1 rounded bg-neutral-50 px-2 py-1 text-xs">
                Replied {fmtDateTime(t.question.repliedAt)}: {t.question.replyText}
              </div>
            )}
          </div>
        )}
        {t.declineReason && (
          <div className="rounded bg-error-50 px-2 py-1 text-xs text-error-600">Declined: {t.declineReason}</div>
        )}
        {t.quotes.length > 0 && (
          <div>
            <div className="text-xs text-neutral-500">Quote files</div>
            {t.quotes.map((q) => (
              <div key={q.id} className="flex items-center gap-2">
                <span>
                  V{q.version} · {q.fileName}
                </span>
                <span className="text-xs text-neutral-400">
                  {q.uploaded ? 'uploaded ' : ''}
                  {fmtDateTime(q.receivedAt)}
                </span>
                {q.hasFile && (
                  <Button size="sm" variant="link" onClick={() => onOpenQuote(q.id)}>
                    Open
                  </Button>
                )}
              </div>
            ))}
            <div className="mt-1 text-xs text-neutral-400">Decide each quote (usable, clarification, excluded) under Quotes.</div>
          </div>
        )}
      </div>
      <Timeline
        className="text-xs"
        items={t.events.map((e) => ({
          children: (
            <div>
              <div>{e.text}</div>
              <div className="text-neutral-400">
                {fmtDateTime(e.at)}
                {e.by ? ` · ${e.by}` : ''}
              </div>
            </div>
          ),
        }))}
      />
    </div>
  );
}
