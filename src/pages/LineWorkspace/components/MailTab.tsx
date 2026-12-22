import {
  GoogleOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Alert, App, Empty, Segmented, Skeleton, Tooltip } from 'antd';
import { SearchField } from '../../../components/SearchField';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import mailService, {
  type LineMail,
  type LineMailTrail,
  type MailboxInfo,
  type MailLeg,
} from '../../../services/mail';
import { errorMessage, fmtDateTime } from '../../../utils/format';
import { splitQuoted } from '../../Placement/Mailbox';
import { toast } from '../../../components/Toast';

const LEGS: { key: 'ALL' | MailLeg; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'CUSTOMER', label: 'Client' },
  { key: 'PLACEMENT', label: 'Placement' },
  { key: 'INTERNAL', label: 'Internal' },
];

const LEG_TONE: Record<MailLeg, 'blue' | 'violet' | 'neutral'> = {
  CUSTOMER: 'blue',
  PLACEMENT: 'violet',
  INTERNAL: 'neutral',
};

const pct = (v: number | null) =>
  v === null ? '' : ` · ${Math.round(v * 100)}%`;

/** Starts Google's consent for the user's own Gmail; Google sends them back here (see GmailReturn). */
export function useConnectGmail() {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const connect = async () => {
    setBusy(true);
    try {
      const { url } = await mailService.connectGmail(
        `${window.location.pathname}${window.location.search}`,
      );
      window.location.assign(url);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };
  return { connect, busy };
}

function SenderBar({ trail }: { trail: LineMailTrail }) {
  const { connect, busy } = useConnectGmail();
  const mb: MailboxInfo | null = trail.mailbox;
  const who = trail.sender
    ? `${trail.sender.name} (${trail.sender.email})`
    : 'the owner';
  if (!trail.isOwner || !mb) {
    return (
      <div className="mb-3 text-xs text-neutral-500">
        Client mail on this opportunity goes from {who}'s Gmail when it is
        connected.
      </div>
    );
  }
  if (mb.state === 'CONNECTED') {
    return (
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-neutral-600">
        <Chip tone="green">Gmail connected</Chip>
        <span>
          Mail to the client goes from {mb.email}, and the client's replies are
          read here.
        </span>
      </div>
    );
  }
  if (mb.state === 'NOT_CONFIGURED' || mb.state === 'UNKNOWN') {
    return (
      <Alert
        className="mb-3"
        showIcon
        type="info"
        message="BimaKavach's email service sends the client's mail for now: their replies are not read here until Gmail is set up on this server."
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
          : `Connect your Gmail (${mb.email}): mail to the client then goes from you, and their replies are read and acted on here.`
      }
      action={
        <Button
          size="sm"
          variant="primary"
          icon={<GoogleOutlined />}
          loading={busy}
          onClick={connect}
        >
          {mb.state === 'NO_SEND' ? 'Reconnect with Google' : 'Connect Gmail'}
        </Button>
      }
    />
  );
}

function senderLabel(m: LineMail, trail: LineMailTrail) {
  if (m.direction === 'IN') return m.from;
  if (m.leg === 'INTERNAL') return 'BimaSetu → desk';
  if (m.leg === 'PLACEMENT')
    return m.sentByStaff ? `${m.from} (own Gmail)` : 'Placement';
  if (m.channel === 'BK') return 'BimaKavach (email service)';
  return trail.sender?.email === m.from ? trail.sender.name : m.from;
}

function ParseBox({
  m,
  lineId,
  canAct,
  onDone,
}: {
  m: LineMail;
  lineId: number;
  canAct: boolean;
  onDone: () => void;
}) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const p = m.parse;
  if (!p) return null;
  const markDone = async () => {
    setBusy(true);
    try {
      await mailService.stepDone(lineId, p.inboundId);
      toast.success('Marked done');
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-1 flex flex-col gap-1">
      {p.gist && (
        <div className="flex items-start gap-1.5 text-sm text-primary-600">
          <ThunderboltOutlined
            className="mt-1 text-primary-400"
            aria-label="Email parser"
          />
          <span>{p.gist}</span>
        </div>
      )}
      {p.reviewStatus === 'PARSING' && (
        <div className="text-xs text-neutral-500">
          Being read by the email parser…
        </div>
      )}
      {p.reviewStatus === 'PENDING' && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
          <span>
            {p.reason || 'The email parser was not sure enough to act.'} Nothing
            was done until someone confirms it.
          </span>
          <Button
            size="sm"
            variant="secondary-neutral"
            onClick={() =>
              navigate(
                m.leg === 'PLACEMENT' ? '/placement/reviews' : '/mail/reviews',
              )
            }
          >
            Open {m.leg === 'PLACEMENT' ? 'Manual Review' : 'Mail review'}
          </Button>
        </div>
      )}
      {p.reviewStatus === 'LOGGED' && p.reason && (
        <div className="text-xs text-neutral-500">{p.reason}</div>
      )}
      {p.applied.length > 0 && (
        <div className="text-xs text-neutral-600">
          Done by itself:{' '}
          <span className="font-medium text-neutral-800">
            {p.applied.join(' · ')}
          </span>
        </div>
      )}
      {p.nextStep && !p.handled && m.leg === 'CUSTOMER' && (
        <div className="flex flex-wrap items-center gap-2 rounded bg-warning-50 px-2 py-1 text-xs text-neutral-700">
          <span className="flex-1">
            Next: <span className="font-medium">{p.nextStep.label}</span> ·{' '}
            {p.nextStep.text}
          </span>
          {canAct && (
            <Button
              size="sm"
              variant="secondary-neutral"
              loading={busy}
              onClick={markDone}
            >
              Mark done
            </Button>
          )}
        </div>
      )}
      {p.flags.length > 0 && (
        <div className="rounded bg-error-50 px-2 py-1 text-xs text-error-600">
          {p.flags.map((f) => (
            <div key={f}>⚠ {f}</div>
          ))}
          <div className="mt-0.5 text-neutral-500">
            Only you see this: the sender is not told.
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * One mail trail per opportunity: the client's mail (from the owner's Gmail), placement's mail with insurers on this
 * opportunity's case, and the internal desk mail. Replies the email parser read show what it made of them.
 */
export default function MailTab({
  lineId,
  canAct,
  refreshKey,
}: {
  lineId: number;
  canAct: boolean;
  refreshKey?: number;
}) {
  const { message } = App.useApp();
  const [trail, setTrail] = useState<LineMailTrail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [leg, setLeg] = useState<'ALL' | MailLeg>('ALL');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const load = useCallback(() => {
    setLoading(true);
    mailService
      .trail(lineId)
      .then((t) => {
        setTrail(t);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [lineId]);
  useEffect(load, [load, refreshKey]);
  // a reply being read shows its result without a manual refresh
  const parsing = !!trail?.items.some(
    (m) => m.parse?.reviewStatus === 'PARSING',
  );
  useEffect(() => {
    if (!parsing) return;
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, [parsing, load, trail]);

  const needle = q.trim().toLowerCase();
  const list = useMemo(
    () =>
      (trail?.items || []).filter((m) => {
        if (leg !== 'ALL' && m.leg !== leg) return false;
        if (!needle) return true;
        return [
          m.from,
          m.to.join(' '),
          m.subject,
          m.body,
          m.parse?.gist,
          ...m.attachments.map((a) => a.fileName),
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle);
      }),
    [trail, leg, needle],
  );

  if (error) return <Alert type="error" showIcon message={error} />;
  if (!trail) return <Skeleton active />;
  const openFile = async (documentId: number) => {
    try {
      const { url } = await mailService.documentUrl(lineId, documentId);
      window.open(url, '_blank', 'noopener');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div>
      <SenderBar trail={trail} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          value={leg}
          onChange={(v) => setLeg(v as 'ALL' | MailLeg)}
          options={LEGS.map((l) => ({
            value: l.key,
            label: `${l.label}(${l.key === 'ALL' ? trail.items.length : trail.counts[l.key] || 0})`,
          }))}
        />
        <SearchField
          live
          placeholder="Search sender, subject, body or attachment"
          className="w-full sm:ml-auto sm:max-w-xs"
          onSearch={setQ}
        />
        <Tooltip title="Refresh">
          <Button
            size="sm"
            variant="secondary-neutral"
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={load}
          />
        </Tooltip>
      </div>
      {!list.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            trail.items.length
              ? 'No mail matches'
              : 'No mail on this opportunity yet'
          }
        />
      ) : (
        <div className="flex flex-col divide-x-0 divide-y divide-solid divide-neutral-100">
          {list.map((m) => {
            const name = senderLabel(m, trail);
            const expanded = !!open[m.id];
            const { main, quoted } = splitQuoted(m.body || '');
            const notSent =
              m.direction === 'OUT' &&
              (m.status === 'FAILED' || m.status === 'SKIPPED');
            return (
              <div key={m.id} className="flex gap-3 py-3">
                <div
                  className={clsx(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-serif text-base italic',
                    m.direction === 'IN'
                      ? 'bg-blue-50 text-blue-600'
                      : 'bg-primary-25 text-primary-600',
                  )}
                >
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{name}</span>
                      <Chip tone={LEG_TONE[m.leg]}>
                        {m.leg === 'CUSTOMER'
                          ? 'Client'
                          : m.leg === 'PLACEMENT'
                            ? m.thread
                            : 'Internal'}
                      </Chip>
                      {m.parse?.categoryLabel &&
                        m.parse.reviewStatus !== 'LOGGED' && (
                          <Chip
                            tone={
                              m.parse.reviewStatus === 'PENDING'
                                ? 'amber'
                                : 'green'
                            }
                          >
                            {m.parse.categoryLabel}
                            {pct(m.parse.confidence)}
                            {m.parse.method === 'rule' ? ' · by keywords' : ''}
                          </Chip>
                        )}
                      {m.parse?.reviewStatus === 'PENDING' && (
                        <Chip tone="amber">In review</Chip>
                      )}
                      {m.direction === 'OUT' && m.status !== 'SENT' && (
                        <Chip
                          tone={
                            m.status === 'FAILED'
                              ? 'red'
                              : m.status === 'QUEUED'
                                ? 'amber'
                                : 'neutral'
                          }
                        >
                          {m.status === 'SKIPPED'
                            ? 'Recorded only'
                            : m.status.toLowerCase()}
                        </Chip>
                      )}
                    </div>
                    <span className="font-mono text-xs text-neutral-500">
                      {fmtDateTime(m.at)}
                    </span>
                  </div>
                  <div className="truncate text-xs text-neutral-500">
                    from {m.from} to {m.to.join(', ')}
                    {m.cc.length ? ` · cc ${m.cc.join(', ')}` : ''}
                    {m.channel === 'BK'
                      ? " · BK's template (replies are not read)"
                      : ''}
                  </div>
                  <div className="mt-1 text-sm font-medium">{m.subject}</div>
                  <ParseBox
                    m={m}
                    lineId={lineId}
                    canAct={canAct}
                    onDone={load}
                  />
                  {notSent && (
                    <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-600">
                      {m.status === 'SKIPPED'
                        ? 'Recorded, not sent'
                        : 'Not sent'}
                      {m.error ? `: ${m.error}` : ''}
                    </div>
                  )}
                  {m.body && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpen((o) => ({ ...o, [m.id]: !expanded }))
                      }
                      className="mt-1 w-full cursor-pointer border-none bg-transparent p-0 text-left"
                      title={expanded ? 'Show less' : 'Show the whole mail'}
                    >
                      <pre
                        className={clsx(
                          'm-0 whitespace-pre-wrap font-sans text-sm text-neutral-600',
                          !expanded && 'line-clamp-2',
                        )}
                      >
                        {expanded ? main : main.replace(/\n\s*\n+/g, '\n')}
                      </pre>
                    </button>
                  )}
                  {expanded && quoted && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-neutral-500">
                        Show earlier mail
                      </summary>
                      <pre className="m-0 mt-1 whitespace-pre-wrap border-0 border-l-2 border-solid border-neutral-200 pl-3 font-sans text-xs text-neutral-500">
                        {quoted}
                      </pre>
                    </details>
                  )}
                  {m.attachments.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.attachments.map((a, i) => (
                        <Tooltip
                          key={i}
                          title={
                            a.flag ||
                            (a.docLabel
                              ? `${a.docLabel}${pct(a.confidence)}${a.savedTo ? ` · saved to ${a.savedTo}` : ''}`
                              : undefined)
                          }
                        >
                          <span>
                            <Button
                              size="sm"
                              variant="secondary-neutral"
                              disabled={!a.documentId}
                              onClick={() =>
                                a.documentId && openFile(a.documentId)
                              }
                            >
                              {a.flag ? '⚠' : '📎'} {a.fileName}
                              {a.docLabel ? ` · ${a.docLabel}` : ''}
                            </Button>
                          </span>
                        </Tooltip>
                      ))}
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
