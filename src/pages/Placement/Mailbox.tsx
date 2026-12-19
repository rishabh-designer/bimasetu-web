import { GoogleOutlined, ReloadOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Alert, App, Empty, Select, Skeleton, Table, Tooltip } from 'antd';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import { SearchField } from '../../components/SearchField';
import placementService, {
  Mailbox as GmailState,
  MailIntent,
  MarketThread,
  PlacementAi,
  PlacementCaseDetail,
  PlacementMarket,
  ThreadStatus,
  TrailMail,
} from '../../services/placement';
import { errorMessage, fmtDateTime, fromNow, plural } from '../../utils/format';
import { downloadAuthenticatedFile, openAuthenticatedFile } from '../../utils/getRestClient';
import HomeTabs, { PillSwitch } from '../Home/HomeTabs';
import { Panel } from './common';
import { toast } from '../../components/Toast';

/** Thread statuses where the desk can reply to the insurer (the thread's Reply). */
export const REPLY_OK: ThreadStatus[] = ['INSURER_CLARIFICATION', 'AWAITING_RM', 'QUOTE_CLARIFICATION'];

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

const INTENT: Record<
  MailIntent,
  {
    label: string;
    tone: 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet';
  }
> = {
  rfq: { label: 'RFQ', tone: 'blue' },
  acknowledgement: { label: 'Acknowledgement', tone: 'neutral' },
  query: { label: 'Query', tone: 'amber' },
  quote: { label: 'Quote', tone: 'green' },
  revised_quote: { label: 'Revised quote', tone: 'green' },
  decline: { label: 'Decline', tone: 'red' },
  follow_up: { label: 'Follow-up', tone: 'neutral' },
  reply: { label: 'Reply', tone: 'violet' },
  other: { label: 'Other', tone: 'neutral' },
};

/** Where Connect Gmail sends the browser back to after Google (read on /placement, which Google returns to). */
export const GMAIL_RETURN_KEY = 'placement.gmailReturn';

/** How a received mail was applied (the inbound classifier, or a person in Manual Review). */
const READ_AS: Record<string, string> = {
  QUOTE_RECEIVED: 'Quote received',
  CLARIFICATION_REQUIRED: 'Clarification required',
  DECLINED: 'Declined',
  ACKNOWLEDGED: 'Acknowledged',
  NOT_APPLICABLE: 'Not applicable',
  STAFF_REPLY: 'Colleague reply',
};

/** Splits a mail into what was written now and the quoted earlier mail below it (folded, as in the old Mail Trail). */
export function splitQuoted(body: string): { main: string; quoted: string } {
  const lines = body.split('\n');
  const at = lines.findIndex(
    (l, i) =>
      /^On .+wrote:\s*$/.test(l.trim()) ||
      /^-{2,}\s*(Original Message|Forwarded message)\s*-{2,}/i.test(l.trim()) ||
      (i > 1 && /^From:\s.+/.test(l.trim()) && /^(Sent|Date|To):\s/.test((lines[i + 1] || '').trim())) ||
      /^>/.test(l),
  );
  if (at <= 0) return { main: body, quoted: '' };
  return { main: lines.slice(0, at).join('\n').trimEnd(), quoted: lines.slice(at).join('\n').trim() };
}

const ALL = 'all';
const NO_THREAD = 'none';

/** A link that opens a file in a new tab (signed URLs from the API). */
async function openUrl(get: () => Promise<{ url: string }>) {
  const { url } = await get();
  window.open(url, '_blank', 'noopener');
}

function AiMark({ className }: { className?: string }) {
  return <ThunderboltOutlined className={clsx('text-primary-400', className)} aria-label="AI" />;
}

/**
 * The case mailbox (the old Placement app's Mail Trail, Insurance Contact and Documents tabs, on BimaSetu's own mail
 * records), with the AI help: a case summary and next actions, per thread where the insurer stands, per mail a gist.
 * AI output is a suggestion: it never changes a thread or a mail. Replies still go through the thread's Reply.
 */
export default function Mailbox({
  c,
  m,
  canWork,
  onReply,
  onResend,
  resending,
}: {
  c: PlacementCaseDetail;
  m: PlacementMarket;
  canWork: boolean;
  /** opens the thread's Reply; draft: ask the AI for a draft first */
  onReply: (t: MarketThread, draft: boolean) => void;
  /** sends again one of our mails that did not go out */
  onResend: (mail: TrailMail) => void;
  resending: number | null;
}) {
  const { message } = App.useApp();
  const [tab, setTab] = useState('mail');
  const [seen, setSeen] = useState<string[]>(['mail']);
  const pickTab = (k: string) => {
    setTab(k);
    setSeen((s) => (s.includes(k) ? s : [...s, k]));
  };
  const [filter, setFilter] = useState<string>(ALL);
  const [ai, setAi] = useState<PlacementAi | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const loadAi = useCallback(
    (refresh = false) => {
      setAiBusy(true);
      setAiError(null);
      (refresh ? placementService.aiRefresh(c.id) : placementService.ai(c.id))
        .then(setAi)
        .catch((e) => setAiError(errorMessage(e)))
        .finally(() => setAiBusy(false));
    },
    [c.id],
  );
  // read again when mail arrives or a thread moves (the API only calls the model when something changed)
  const mailKey = `${m.trail.length}:${m.trail[0]?.id || 0}:${m.threads.map((t) => t.status).join(',')}`;
  useEffect(() => loadAi(false), [loadAi, mailKey]);

  const threadByRef = useMemo(() => Object.fromEntries(m.threads.map((t) => [t.ref, t])), [m.threads]);
  const aiThread = useMemo(() => Object.fromEntries((ai?.insights?.threads || []).map((t) => [t.ref, t])), [ai]);

  const showThread = (ref: string) => {
    setFilter(ref);
    pickTab('mail');
  };

  const docs = useMemo(() => vaultRows(c, m), [c, m]);

  return (
    <Panel
      title="Mailbox"
      extra={
        <span className="text-xs text-neutral-500">
          {plural(m.trail.length, 'mail')} · {plural(m.threads.length, 'insurer thread')}
        </span>
      }
    >
      <AiBrief ai={ai} error={aiError} busy={aiBusy} onRefresh={() => loadAi(true)} onThread={showThread} threadByRef={threadByRef} />
      {/* the mailbox's one split as the shared tabs, on the right as on Home. A tab, once opened, stays mounted
          (hidden when another is picked), so a search, an opened mail or the documents' side survive a look away. */}
      <HomeTabs
        value={tab}
        onChange={pickTab}
        tabs={[
          { key: 'mail', label: `Mail Trail(${m.trail.length})` },
          { key: 'contacts', label: `Insurer Contacts(${m.threads.length})` },
          { key: 'docs', label: `Documents(${docs.length})` },
        ]}
      >
        {seen.includes('mail') && (
          <div className={tab === 'mail' ? 'pt-4' : 'hidden'}>
            <MailTrail
              m={m}
              ai={ai}
              filter={filter}
              onFilter={setFilter}
              threadByRef={threadByRef}
              canWork={canWork}
              onResend={onResend}
              resending={resending}
            />
          </div>
        )}
        {seen.includes('contacts') && (
          <div className={tab === 'contacts' ? 'pt-4' : 'hidden'}>
            <InsurerContacts m={m} aiThread={aiThread} canWork={canWork} onShowMail={showThread} onReply={onReply} />
          </div>
        )}
        {seen.includes('docs') && (
          <div className={tab === 'docs' ? 'pt-4' : 'hidden'}>
            <DocumentVault c={c} rows={docs} onError={(t) => toast.error(t)} />
          </div>
        )}
      </HomeTabs>
    </Panel>
  );
}

// ------------------------------------------------------------------------------------------------ AI brief

function AiBrief({
  ai,
  error,
  busy,
  onRefresh,
  onThread,
  threadByRef,
}: {
  ai: PlacementAi | null;
  error: string | null;
  busy: boolean;
  onRefresh: () => void;
  onThread: (ref: string) => void;
  threadByRef: Record<string, MarketThread>;
}) {
  const ins = ai?.insights;
  return (
    <div className="mb-4 rounded-lg border border-solid border-primary-100 bg-primary-25 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <AiMark /> AI assistant
          <span className="text-xs font-medium text-neutral-500">suggestions only · check before acting</span>
        </div>
        {ai?.enabled && !ai.empty && (
          <Tooltip title="Read the case's mail again">
            <Button size="sm" variant="tertiary-neutral" loading={busy} onClick={onRefresh} icon={<ReloadOutlined />}>
              Refresh
            </Button>
          </Tooltip>
        )}
      </div>
      {busy && !ins ? (
        <div>
          <div className="mb-2 text-xs text-neutral-500">Reading the case's mail…</div>
          <Skeleton active paragraph={{ rows: 3 }} title={false} />
        </div>
      ) : error && !ins ? (
        <div className="text-sm text-error-600">{error}</div>
      ) : ai && !ai.enabled && !ins ? (
        <div className="text-sm text-neutral-600">AI help is not switched on for this server yet (no AI key).</div>
      ) : ai?.empty ? (
        <div className="text-sm text-neutral-600">Nothing to read yet: the AI starts once the RFQ goes to insurers.</div>
      ) : ins ? (
        <>
          {(ai?.stale || error) && (
            <Alert
              className="mb-2"
              type="warning"
              showIcon
              message={`New mail since this reading${ai?.error || error ? `: ${ai?.error || error}` : ''}`}
            />
          )}
          <p className="m-0 text-sm leading-6">{ins.summary}</p>
          {ins.nextActions.length > 0 && (
            <div className="mt-3">
              <div className="mb-1 text-[10px] font-medium text-neutral-500">Next actions</div>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {ins.nextActions.map((a, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span
                      className={clsx(
                        'mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full',
                        a.priority === 'high' ? 'bg-error-600' : 'bg-neutral-400',
                      )}
                    />
                    <span className="flex-1">
                      {a.text}
                      {a.threadRef && (
                        <button
                          type="button"
                          className="ml-2 cursor-pointer border-none bg-transparent p-0 text-xs text-primary-400 underline"
                          onClick={() => onThread(a.threadRef as string)}
                        >
                          {a.threadRef}
                          {threadByRef[a.threadRef] ? ` · ${threadByRef[a.threadRef].label}` : ''}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-2 text-xs text-neutral-400">
            Read {fromNow(ai?.generatedAt)}
            {ai?.model ? ` · ${ai.model}` : ''}
          </div>
        </>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ mail trail

/**
 * The signed-in user's Gmail for placement, and Connect Gmail: Google's consent screen for their own address (their
 * BimaSetu login email). BimaSetu keeps the grant, encrypted; its own sign-in is unchanged.
 */
function GmailBar({ mb }: { mb: GmailState | null }) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  if (!mb) return null;
  const connect = async () => {
    setBusy(true);
    try {
      const { url } = await placementService.connectGmail();
      sessionStorage.setItem(GMAIL_RETURN_KEY, window.location.pathname);
      window.location.assign(url);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };
  const button = (label: string) => (
    <Button size="sm" variant="primary" icon={<GoogleOutlined />} loading={busy} onClick={connect}>
      {label}
    </Button>
  );
  if (mb.state === 'CONNECTED') {
    return (
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-neutral-600">
        <Chip tone="green">Gmail connected</Chip>
        <span>Mail you send from this case goes out from {mb.email}; insurer replies land here.</span>
      </div>
    );
  }
  if (mb.state === 'NOT_CONFIGURED' || mb.state === 'UNKNOWN') {
    return (
      <Alert
        className="mb-3"
        showIcon
        type={mb.state === 'UNKNOWN' ? 'warning' : 'info'}
        message={
          mb.state === 'UNKNOWN'
            ? 'Gmail is not answering right now: mail waits and is retried.'
            : 'Gmail is not set up on this server: mail is recorded here, not sent.'
        }
      />
    );
  }
  return (
    <Alert
      className="mb-3"
      showIcon
      type="warning"
      message={
        mb.state === 'NO_SEND'
          ? `Your Gmail (${mb.email}) is connected without permission to send. Connect it again and allow sending.`
          : `Connect your Gmail (${mb.email}) so RFQs, follow-ups and replies go out from you and insurer replies land here.`
      }
      action={button(mb.state === 'NO_SEND' ? 'Reconnect with Google' : 'Connect Gmail')}
    />
  );
}

function senderName(mail: TrailMail, threadByRef: Record<string, MarketThread>) {
  if (mail.direction === 'IN') return (mail.threadRef && threadByRef[mail.threadRef]?.label) || mail.from;
  return mail.sentByStaff ? `${mail.sentBy || 'Colleague'} (own Gmail)` : mail.sentBy ? `Placement · ${mail.sentBy}` : 'Placement';
}

function MailTrail({
  m,
  ai,
  filter,
  onFilter,
  threadByRef,
  canWork,
  onResend,
  resending,
}: {
  m: PlacementMarket;
  ai: PlacementAi | null;
  filter: string;
  onFilter: (f: string) => void;
  threadByRef: Record<string, MarketThread>;
  canWork: boolean;
  onResend: (mail: TrailMail) => void;
  resending: number | null;
}) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  // Resend goes from the presser's Gmail: only once it is connected (and Gmail is set up here)
  const canResend = canWork && m.mailbox?.state === 'CONNECTED';
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const counts = useMemo(() => {
    const n: Record<string, number> = {};
    m.trail.forEach((x) => {
      const k = x.threadRef || NO_THREAD;
      n[k] = (n[k] || 0) + 1;
    });
    return n;
  }, [m.trail]);
  const chips = [
    { key: ALL, label: 'All', n: m.trail.length },
    ...m.threads.map((t) => ({
      key: t.ref,
      label: `${t.ref} · ${t.label.split(' - ')[0]}${t.label.includes(' - ') ? ` · ${t.label.split(' - ')[1]}` : ''}`,
      n: counts[t.ref] || 0,
    })),
    ...(counts[NO_THREAD] ? [{ key: NO_THREAD, label: 'Not on a thread', n: counts[NO_THREAD] }] : []),
  ];
  const needle = q.trim().toLowerCase();
  const list = m.trail.filter((x) => {
    if (filter !== ALL && (x.threadRef || NO_THREAD) !== filter) return false;
    if (!needle) return true;
    const gist = ai?.insights?.mails?.[String(x.id)]?.gist || '';
    return [x.from, x.to.join(' '), x.subject, x.body, gist, senderName(x, threadByRef), ...x.attachments.map((a) => a.fileName)]
      .join(' ')
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div>
      <GmailBar mb={m.mailbox} />
      {/* the search, full width; the thread filter on the right under it, as on the list pages */}
      <div className="mb-3 flex flex-col gap-3">
        <SearchField placeholder="Search sender, subject, body or attachment" live onSearch={setQ} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
            {/* one thread at a time: a dropdown keeps a case with many insurers from filling the panel with chips */}
            <Select
              className="w-full sm:w-80"
              value={filter}
              onChange={onFilter}
              showSearch
              optionFilterProp="label"
              popupMatchSelectWidth={false}
              aria-label="Thread"
              options={chips.map((ch) => ({ value: ch.key, label: `${ch.key === ALL ? 'All Threads' : ch.label}(${ch.n})` }))}
            />
          </div>
        </div>
      </div>
      {!list.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={m.trail.length ? 'No mail matches' : 'No mail on this case yet'} />
      ) : (
        <div className="flex flex-col divide-x-0 divide-y divide-solid divide-neutral-100">
          {list.map((mail) => {
            const name = senderName(mail, threadByRef);
            const read = ai?.insights?.mails?.[String(mail.id)];
            const expanded = !!open[mail.id];
            const { main, quoted } = splitQuoted(mail.body || '');
            const notSent = mail.direction === 'OUT' && (mail.status === 'FAILED' || mail.status === 'SKIPPED');
            const readAs = mail.direction === 'IN' && mail.review?.status !== 'PENDING' ? mail.review?.applied || null : null;
            return (
              <div key={mail.id} className="flex gap-3 py-3">
                <div
                  className={clsx(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-serif text-base italic',
                    mail.direction === 'IN' ? 'bg-blue-50 text-blue-600' : 'bg-primary-25 text-primary-600',
                  )}
                >
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{name}</span>
                      {mail.threadRef && <span className="text-xs text-neutral-500">{mail.threadRef}</span>}
                      {mail.direction === 'OUT' && mail.status !== 'SENT' && (
                        <Chip tone={mail.status === 'FAILED' ? 'red' : mail.status === 'QUEUED' ? 'amber' : 'neutral'}>
                          {mail.status === 'SKIPPED' ? 'Recorded only' : mail.status.toLowerCase()}
                        </Chip>
                      )}
                      {mail.review?.status === 'PENDING' && <Chip tone="amber">In Manual Review</Chip>}
                      {read && <Chip tone={INTENT[read.intent].tone}>{INTENT[read.intent].label}</Chip>}
                    </div>
                    <span className="font-mono text-xs text-neutral-500">{fmtDateTime(mail.at)}</span>
                  </div>
                  <div className="truncate text-xs text-neutral-500">
                    from {mail.from} to {mail.to.join(', ')}
                    {mail.cc.length ? ` · cc ${mail.cc.join(', ')}` : ''}
                  </div>
                  <div className="mt-1 text-sm font-medium">{mail.subject}</div>
                  {read?.gist && (
                    <div className="mt-1 flex items-start gap-1.5 text-sm text-primary-600">
                      <AiMark className="mt-1" />
                      <span>{read.gist}</span>
                    </div>
                  )}
                  {mail.review?.status === 'PENDING' && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                      <span>Not applied to the case until someone confirms it in Manual Review.</span>
                      <Button size="sm" variant="secondary-neutral" onClick={() => navigate('/placement/reviews')}>
                        Open Manual Review
                      </Button>
                    </div>
                  )}
                  {readAs && (
                    <div className="mt-1 text-xs text-neutral-600">
                      Read as <span className="font-medium text-neutral-800">{READ_AS[readAs] || readAs}</span>
                    </div>
                  )}
                  {notSent ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2 rounded bg-error-50 px-2 py-1 text-xs text-error-600">
                      <span className="flex-1">
                        {mail.status === 'SKIPPED' ? 'Recorded, not sent' : 'Not sent'}
                        {mail.error ? `: ${mail.error}` : ''}
                      </span>
                      {canResend && (
                        <Button size="sm" variant="secondary-neutral" loading={resending === mail.id} onClick={() => onResend(mail)}>
                          {mail.status === 'SKIPPED' ? 'Send now' : 'Resend'}
                        </Button>
                      )}
                    </div>
                  ) : (
                    mail.error && <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-600">{mail.error}</div>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [mail.id]: !expanded }))}
                    className="mt-1 w-full cursor-pointer border-none bg-transparent p-0 text-left"
                    title={expanded ? 'Show less' : 'Show the whole mail'}
                  >
                    <pre className={clsx('m-0 whitespace-pre-wrap font-sans text-sm text-neutral-600', !expanded && 'line-clamp-2')}>
                      {expanded ? main : main.replace(/\n\s*\n+/g, '\n')}
                    </pre>
                  </button>
                  {expanded && quoted && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-neutral-500">Show earlier mail</summary>
                      <pre className="m-0 mt-1 whitespace-pre-wrap border-0 border-l-2 border-solid border-neutral-200 pl-3 font-sans text-xs text-neutral-500">
                        {quoted}
                      </pre>
                    </details>
                  )}
                  {mail.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {mail.attachments.map((a, i) =>
                        a.documentId ? (
                          <Button
                            key={i}
                            size="sm"
                            variant="secondary-neutral"
                            onClick={() =>
                              openUrl(() => placementService.documentUrl(a.documentId as number)).catch((e) =>
                                toast.error(errorMessage(e)),
                              )
                            }
                          >
                            📎 {a.fileName}
                          </Button>
                        ) : (
                          <Chip key={i}>📎 {a.fileName}</Chip>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ insurer contacts

function InsurerContacts({
  m,
  aiThread,
  canWork,
  onShowMail,
  onReply,
}: {
  m: PlacementMarket;
  aiThread: Record<string, NonNullable<PlacementAi['insights']>['threads'][number]>;
  canWork: boolean;
  onShowMail: (ref: string) => void;
  onReply: (t: MarketThread, draft: boolean) => void;
}) {
  const mails = (ref: string) => {
    const on = m.trail.filter((x) => x.threadRef === ref);
    return {
      in: on.filter((x) => x.direction === 'IN').length,
      out: on.filter((x) => x.direction === 'OUT').length,
    };
  };
  if (!m.threads.length) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No insurer has the RFQ yet: threads start when it goes to market" />;
  }
  return (
    <Table
      className="line-table-wrap"
      size="small"
      rowKey="id"
      pagination={false}
      dataSource={m.threads}
      columns={[
        {
          title: 'Insurer · branch',
          key: 'insurer',
          render: (_, t) => (
            <div>
              <div className="font-medium">{t.label}</div>
              <div className="text-xs text-neutral-500">
                {t.ref} · RFQ V{t.rfqVersionNo}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                <Button size="sm" variant="tertiary-neutral" onClick={() => onShowMail(t.ref)}>
                  View mail
                </Button>
                {canWork && REPLY_OK.includes(t.status) && (
                  <Button size="sm" onClick={() => onReply(t, true)} icon={<ThunderboltOutlined />}>
                    Draft reply
                  </Button>
                )}
              </div>
            </div>
          ),
        },
        {
          title: 'Contacts',
          key: 'contacts',
          render: (_, t) => (
            <div className="text-xs">
              {t.contacts.map((x) => (
                <div key={x.email}>
                  {x.name ? <span className="font-medium">{x.name} </span> : null}
                  <span className="text-neutral-500">{x.email}</span>
                </div>
              ))}
              {t.ccEmails.length > 0 && <div className="text-neutral-400">CC {t.ccEmails.join(', ')}</div>}
            </div>
          ),
        },
        {
          title: 'Status',
          key: 'status',
          render: (_, t) => {
            const a = aiThread[t.ref];
            const n = mails(t.ref);
            return (
              <div className="flex flex-col items-start gap-1">
                <Chip tone={THREAD_TONE[t.status]}>{t.statusLabel}</Chip>
                {a?.needsReply && <Chip tone="red">Needs a reply</Chip>}
                {t.pendingReview > 0 && <Chip tone="amber">{plural(t.pendingReview, 'mail')} to review</Chip>}
                <div className="text-xs text-neutral-500">
                  {fromNow(t.lastEventAt)} · {n.in} in · {n.out} out · follow-ups {t.followUpsSent}/3
                </div>
              </div>
            );
          },
        },
        {
          title: (
            <span>
              <AiMark /> Where it stands
            </span>
          ),
          key: 'ai',
          render: (_, t) => {
            const a = aiThread[t.ref];
            if (!a) return <span className="text-xs text-neutral-400">-</span>;
            return (
              <div className="max-w-xs text-xs">
                <div>{a.status}</div>
                {a.pendingAsks.length > 0 && <div className="mt-1 text-warning-700">Waiting on us: {a.pendingAsks.join('; ')}</div>}
                {a.keyFacts.length > 0 && (
                  <div className="mt-1 text-neutral-600">{a.keyFacts.map((f) => `${f.label}: ${f.value}`).join(' · ')}</div>
                )}
              </div>
            );
          },
        },
      ]}
    />
  );
}

// ------------------------------------------------------------------------------------------------ document vault

interface VaultRow {
  key: string;
  side: 'external' | 'internal';
  fileName: string;
  source: string;
  kind: string;
  at: string | null;
  open?: () => Promise<void>;
}

/** Every file on the case: what insurers sent (quotes and attachments) and what went out from us (RFQ and attachments). */
function vaultRows(c: PlacementCaseDetail, m: PlacementMarket): VaultRow[] {
  const rows: VaultRow[] = [];
  const label = (ref: string | null) => (ref && m.threads.find((t) => t.ref === ref)?.label) || ref || '-';
  const quoteNames = new Set<string>();
  m.threads.forEach((t) =>
    t.quotes.forEach((q) => {
      quoteNames.add(`${t.ref}:${q.fileName}`);
      rows.push({
        key: `q${q.id}`,
        side: 'external',
        fileName: q.fileName,
        source: `${t.label} · ${t.ref}`,
        kind: `Quote V${q.version}${q.decision ? ` · ${q.decision.toLowerCase()}` : ''}${q.uploaded ? ' · uploaded by the desk' : ''}`,
        at: q.receivedAt,
        open: q.hasFile ? () => openUrl(() => placementService.quoteFile(c.id, q.id)) : undefined,
      });
    }),
  );
  m.trail.forEach((mail) =>
    mail.attachments.forEach((a, i) => {
      if (mail.direction === 'IN' && mail.threadRef && quoteNames.has(`${mail.threadRef}:${a.fileName}`)) return;
      rows.push({
        key: `m${mail.id}-${i}`,
        side: mail.direction === 'IN' ? 'external' : 'internal',
        fileName: a.fileName,
        source: `${label(mail.threadRef)}${mail.threadRef ? ` · ${mail.threadRef}` : ''}`,
        kind: mail.direction === 'IN' ? 'Insurer attachment' : 'Sent with our mail',
        at: mail.at,
        open: a.documentId ? () => openUrl(() => placementService.documentUrl(a.documentId as number)) : undefined,
      });
    }),
  );
  c.rfqVersions.forEach((v) => {
    rows.push({
      key: `rfq${v.versionNo}`,
      side: 'internal',
      fileName: `${c.code}-RFQ-V${v.versionNo}.pdf`,
      source: `RFQ V${v.versionNo}`,
      kind: 'RFQ (PDF)',
      at: v.receivedAt,
      open: () => downloadAuthenticatedFile(placementService.rfqPdfUrl(c.id, v.versionNo), `${c.code}-RFQ-V${v.versionNo}.pdf`),
    });
    v.files.forEach((f) =>
      rows.push({
        key: `rf${f.id}`,
        side: 'internal',
        fileName: f.name,
        source: `RFQ V${v.versionNo}`,
        kind: f.question ? `Uploaded on the RFQ · ${f.question}` : 'Uploaded on the RFQ',
        at: v.receivedAt,
        open: () => openAuthenticatedFile(placementService.rfqFileUrl(c.id, f.id)),
      }),
    );
    (v.snapshot.uploads || []).forEach((u) =>
      rows.push({
        key: `ru${u.id}`,
        side: 'internal',
        fileName: u.name,
        source: `RFQ V${v.versionNo}`,
        kind: 'RFQ Excel (manual ticket)',
        at: v.receivedAt,
        open: () => downloadAuthenticatedFile(placementService.rfqUploadUrl(c.id, u.id), u.name),
      }),
    );
  });
  return rows.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
}

function DocumentVault({ rows, onError }: { c: PlacementCaseDetail; rows: VaultRow[]; onError: (m: string) => void }) {
  const [side, setSide] = useState<'external' | 'internal'>('external');
  const ext = rows.filter((r) => r.side === 'external');
  const int = rows.filter((r) => r.side === 'internal');
  const list = side === 'external' ? ext : int;
  return (
    <div>
      {/* the second level under Documents: chips, on the right as on Home; the total stays on the left */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-neutral-500">{plural(rows.length, 'document')}</span>
        <PillSwitch<'external' | 'internal'>
          label="Documents"
          value={side}
          onChange={setSide}
          options={[
            { value: 'external', label: `From insurers(${ext.length})` },
            { value: 'internal', label: `From us(${int.length})` },
          ]}
        />
      </div>
      <Table
        className="line-table-wrap"
        size="small"
        rowKey="key"
        pagination={list.length > 15 ? { pageSize: 15 } : false}
        dataSource={list}
        locale={{
          emptyText: side === 'external' ? 'Nothing from insurers yet' : 'Nothing sent yet',
        }}
        columns={[
          {
            title: 'File',
            key: 'file',
            render: (_, r) => (
              <div>
                <div className="font-medium">📄 {r.fileName}</div>
                <div className="text-xs text-neutral-500">{r.kind}</div>
              </div>
            ),
          },
          {
            title: 'Where from',
            dataIndex: 'source',
            key: 'source',
            render: (s) => <span className="text-xs">{s}</span>,
          },
          {
            title: 'Date',
            key: 'at',
            render: (_, r) => <span className="text-xs text-neutral-500">{fmtDateTime(r.at)}</span>,
          },
          {
            title: '',
            key: 'open',
            align: 'right',
            render: (_, r) =>
              r.open ? (
                <Button size="sm" variant="secondary-neutral" onClick={() => r.open?.().catch((e) => onError(errorMessage(e)))}>
                  Open
                </Button>
              ) : (
                <Tooltip title="The file is not stored here (sent before Gmail was connected here)">
                  <span className="text-xs text-neutral-400">Not stored</span>
                </Tooltip>
              ),
          },
        ]}
      />
    </div>
  );
}
