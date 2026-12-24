import { ArrowRightOutlined } from '@ant-design/icons';
import { Alert, App, Skeleton } from 'antd';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import PageHeader from '../../components/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useOpenDetail } from '../../hooks/useOpenDetail';
import { rememberDetailQueue, toCaseQueueItem } from '../../lib/detailQueue';
import placementService, {
  Mailbox,
  PlacementCase,
  PlacementDesk,
  PlacementDeskKey,
  PlacementInboxItem,
  PlacementWorkbench,
} from '../../services/placement';
import { fromNow, toTitleCase } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import CreateTicketModal from './CreateTicketModal';
import { GMAIL_RETURN_KEY } from './Mailbox';
import QueueTable, { QueueDesk, QueueFilters, QueueSort, QueueTab } from './QueueTable';
import { toast } from '../../components/Toast';

const TABS: QueueTab[] = ['mine', 'action', 'risk', 'unassigned', 'escalated', 'all', 'closed'];
const NO_FILTERS: QueueFilters = { stage: null, type: null, client: null, product: null };

/** What Google's return to /placement means (Connect Gmail: ?gmail=connected|error). */
function gmailReturnNote(gmail: string, canSend: string | null, reason: string | null): { ok: boolean; text: string } {
  if (gmail === 'connected') {
    return canSend === 'false'
      ? { ok: false, text: 'Gmail connected, but without permission to send. Connect it again and allow sending email.' }
      : { ok: true, text: 'Gmail connected: placement mail now goes out from your Gmail.' };
  }
  const why: Record<string, string> = {
    CANCELLED: 'Gmail was not connected: the request was cancelled on Google\'s screen.',
    MAILBOX_MISMATCH: 'That was a different Gmail. Choose the address you sign in to BimaSetu with.',
    GRANT_REJECTED: 'Google refused the connection. Try again, or ask your Workspace admin.',
  };
  return { ok: false, text: why[reason || ''] || 'Gmail could not be connected. Try again shortly.' };
}

/**
 * The Placement workbench (design: Screens, /placement) with the Placement Queue (prototype: My Tickets). An executive
 * sees their own cases and the unassigned ones; the Placement Head and the Administrator see every case. The tabs are
 * worked out here from one fetch of the open cases (and one of the closed), so the counts and the rows agree.
 */
export default function PlacementWorkbenchPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<PlacementWorkbench | null>(null);
  const [closed, setClosed] = useState<PlacementCase[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<QueueSort>('oldest');
  const [filters, setFilters] = useState<QueueFilters>(NO_FILTERS);
  const [desk, setDesk] = useState<PlacementDeskKey | null>(null);
  const [mailbox, setMailbox] = useState<Mailbox | null>(null);
  const [creating, setCreating] = useState(false);
  const { message } = App.useApp();
  useEffect(() => {
    // back from Google's consent screen (Connect Gmail on a case's Mail trail): say how it went, then return to that case
    const fromGoogle = new URLSearchParams(window.location.search);
    const gmail = fromGoogle.get('gmail');
    if (gmail) {
      const note = gmailReturnNote(gmail, fromGoogle.get('canSend'), fromGoogle.get('reason'));
      if (note.ok) toast.success(note.text, 6000);
      else toast.error(note.text, 8000);
      const back = sessionStorage.getItem(GMAIL_RETURN_KEY);
      sessionStorage.removeItem(GMAIL_RETURN_KEY);
      navigate(back && back.startsWith('/placement/') ? back : '/placement', { replace: true });
    }
    placementService.mailbox(!!gmail).then(setMailbox).catch(() => setMailbox(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      placementService.cases({ scope: 'all', q: q || undefined }),
      placementService.cases({ scope: 'all', q: q || undefined, closed: '1' }),
    ])
      .then(([open, done]) => {
        setData(open);
        setClosed(done.cases);
        setError(null);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [q]);
  useEffect(load, [load]);

  // the Head lands on every ticket, an executive on their own; ?tab= deep-links a tab
  const asked = params.get('tab') as QueueTab | null;
  const tab: QueueTab = asked && TABS.includes(asked) ? asked : data?.canAssign ? 'all' : 'mine';
  const setTab = (t: QueueTab) => {
    const next = new URLSearchParams(params);
    next.set('tab', t);
    setParams(next, { replace: true });
  };
  /** A stage tile or the QCR button: filter the open tickets by that stage. */
  const pickStage = (code: string | null) => {
    setFilters({ ...filters, stage: code });
    if (code && (tab === 'closed' || tab === 'mine')) setTab('all');
    if (code) requestAnimationFrame(() => document.getElementById('placement-queue')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  /** A desk card: narrow the queue to the cases behind that count (again: clear it), and bring the queue into view. */
  const pickDesk = (key: PlacementDeskKey) => {
    const next = desk === key ? null : key;
    setDesk(next);
    if (next) {
      if (tab !== 'all') setTab('all');
      requestAnimationFrame(() => document.getElementById('placement-queue')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };
  const queueDesk: QueueDesk | null = useMemo(() => {
    const ids = desk && data?.desk?.caseIds?.[desk];
    return desk && ids ? { label: DESK.find((d) => d.key === desk)!.label, ids: new Set(ids) } : null;
  }, [desk, data]);
  const stageLabels = useMemo(() => {
    const m: Record<string, string> = {};
    data?.stages.forEach((s) => (m[s.code] = s.label));
    return m;
  }, [data]);

  return (
    <>
      <PageHeader
        title="Placement"
        subtitle="Cases sent to placement from approved RFQs, and tickets opened by hand"
        actions={
          <div className="flex gap-2">
            <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
              Create ticket
            </Button>
            {!!mailbox?.qcrReviews && (
              <Button variant="primary" size="sm" onClick={() => pickStage('QCR_DRAFT')}>
                QCRs to review · {mailbox.qcrReviews}
              </Button>
            )}
            <Button
              variant={mailbox?.pendingReviews ? 'primary' : 'secondary-neutral'}
              size="sm"
              onClick={() => navigate('/placement/reviews')}
            >
              Manual Review{mailbox?.pendingReviews ? ` · ${mailbox.pendingReviews}` : ''}
            </Button>
            <Button variant="secondary-neutral" size="sm" onClick={() => navigate('/placement/reports')}>
              Reports
            </Button>
            <Button variant="secondary-neutral" size="sm" onClick={() => navigate('/placement/masters')}>
              Placement masters
            </Button>
          </div>
        }
      />
      <CreateTicketModal open={creating} onClose={() => setCreating(false)} onCreated={(id) => navigate(`/placement/cases/${id}`)} />
      {mailbox && (mailbox.state === 'NOT_CONNECTED' || mailbox.state === 'NO_SEND') && (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          message={
            mailbox.state === 'NO_SEND'
              ? `Your Gmail (${mailbox.email}) is connected without send permission. Reconnect it for placement before floating.`
              : `Your Gmail (${mailbox.email}) is not connected for placement, so RFQs and replies cannot go out from you. Connect it with Connect Gmail on any case's Mail trail.`
          }
        />
      )}
      {error && <Alert type="error" showIcon message={error.message} className="mb-4" />}
      {!data && !error && <Skeleton active />}
      {data && (
        <>
          {data.desk && <DeskCards desk={data.desk} head={data.canAssign} active={desk} onPick={pickDesk} />}
          <Inbox />
          {/* the queue sits open under its tabs, not in a card; the id is where a desk card or stage scrolls to */}
          <div id="placement-queue" className="scroll-mt-4">
            <QueueTable
              open={data.cases}
              closed={closed}
              me={user?.id}
              head={data.canAssign}
              tab={tab}
              onTab={setTab}
              sort={sort}
              onSort={setSort}
              filters={filters}
              onFilters={setFilters}
              onSearch={setQ}
              stageLabels={stageLabels}
              desk={queueDesk}
              onClearDesk={() => setDesk(null)}
              loading={loading}
            />
          </div>
        </>
      )}
    </>
  );
}

const DESK: { key: PlacementDeskKey; label: string; dot: string; tone: string }[] = [
  { key: 'insurer', label: 'Insurer Response', dot: 'bg-warning-500', tone: 'from-neutral-0 to-warning-50' },
  { key: 'rm', label: 'RM Response', dot: 'bg-blue-500', tone: 'from-neutral-0 to-blue-50' },
  { key: 'quotesToReview', label: 'Quotes to Review', dot: 'bg-success-500', tone: 'from-neutral-0 to-success-50' },
  { key: 'dueToday', label: 'Due Today', dot: 'bg-warning-500', tone: 'from-neutral-0 to-warning-50' },
  { key: 'overdue', label: 'Overdue', dot: 'bg-error-500', tone: 'from-neutral-0 to-error-50' },
];

/** A section heading in the prototype's style: violet, bold. */
function SectionTitle({ children, extra }: { children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="m-0 text-xl font-bold text-primary-400">{children}</h2>
      {extra}
    </div>
  );
}

/**
 * Your desk (the Head: the team's desk), as the prototype's Home cards: how many tickets wait on insurers or the RM,
 * have quotes to review, are due today or over. A card narrows the queue below to those tickets.
 */
function DeskCards({
  desk,
  head,
  active,
  onPick,
}: {
  desk: PlacementDesk;
  head: boolean;
  active: PlacementDeskKey | null;
  onPick: (k: PlacementDeskKey) => void;
}) {
  return (
    <section className="mb-6">
      <SectionTitle>{head ? 'Your Team’s Desk' : 'Your Desk'}</SectionTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {DESK.map((d) => {
          const n = desk[d.key];
          const on = active === d.key;
          return (
            <button
              key={d.key}
              type="button"
              aria-pressed={on}
              disabled={!desk.caseIds}
              onClick={() => onPick(d.key)}
              className={clsx(
                'flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-solid bg-gradient-to-br px-4 py-3 text-left',
                d.tone,
                on ? 'border-primary-400 ring-1 ring-primary-400' : 'border-neutral-200 hover:border-neutral-300',
              )}
            >
              <span className="min-w-0">
                <span className="block text-base font-semibold text-neutral-900">
                  {n} Ticket{n === 1 ? '' : 's'} in
                </span>
                <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-solid border-neutral-200 bg-neutral-0 px-1.5 py-0.5 text-xs font-medium text-neutral-800">
                  <i className={clsx('inline-block h-1 w-1 rounded-full', d.dot)} />
                  {d.label}
                </span>
              </span>
              <span
                className={clsx(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-solid text-xs',
                  on ? 'border-primary-400 bg-primary-400 text-neutral-0' : 'border-neutral-200 bg-neutral-0 text-neutral-700',
                )}
              >
                <ArrowRightOutlined />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const INBOX_TONE: Record<PlacementInboxItem['kind'], React.ComponentProps<typeof Chip>['tone']> = {
  QUOTE: 'green',
  QCR_REVIEW: 'violet',
  RM: 'blue',
  CLARIFICATION: 'amber',
  REVISION: 'red',
};

/** An inbox line as a box shows it: "TH-05 · Bajaj General" above the file name or question, other kinds as they come. */
function inboxDetail(i: PlacementInboxItem): { meta: string | null; body: string; file: boolean } {
  const parts = i.text.split(' · ');
  if ((i.kind === 'QUOTE' || i.kind === 'CLARIFICATION') && parts.length > 2) {
    return { meta: parts.slice(0, 2).join(' · '), body: parts.slice(2).join(' · '), file: i.kind === 'QUOTE' };
  }
  return { meta: null, body: i.text, file: false };
}

/** What waits on you now (new quotes, insurer questions, RM answers to pass on, revisions, QCRs to review), as boxes. */
/** the card's body text, as on the Admin Console tiles: muted, turning brand-muted when the card lifts */
const CARD_TEXT =
  'text-[12px] font-medium leading-[1.2] text-side-muted transition-colors group-hover:text-side-brand-muted group-focus-visible:text-side-brand-muted';

function Inbox() {
  const openCase = useOpenDetail('placement/cases');
  const [items, setItems] = useState<PlacementInboxItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [all, setAll] = useState(false);
  useEffect(() => {
    placementService
      .inbox()
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch(() => setItems([]));
  }, []);
  if (!items || !items.length) return null;
  const shown = all ? items : items.slice(0, 6);
  // one case can wait on you twice, so the queue lists each once
  const queue = [...new Map(items.map((i) => [i.caseId, toCaseQueueItem({ ...i, id: i.caseId })])).values()];
  return (
    <section className="mb-6">
      <SectionTitle
        extra={
          items.length > 6 && (
            <Button size="sm" variant="tertiary-neutral" onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${items.length}`}
            </Button>
          )
        }
      >
        Waiting on You · {total}
      </SectionTitle>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((i, n) => {
          const d = inboxDetail(i);
          return (
            <div
              key={`${i.kind}-${i.caseId}-${n}`}
              role="link"
              tabIndex={0}
              onClick={() => openCase(queue, i.caseId)}
              onKeyDown={(e) => e.key === 'Enter' && openCase(queue, i.caseId)}
              className="group flex min-w-0 cursor-pointer flex-col rounded-2xl border-[0.5px] border-solid border-side-card bg-neutral-0 p-4 transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:shadow-glow-lg focus-visible:border-neutral-0 focus-visible:shadow-glow-lg focus-visible:outline-none"
            >
              <div>
                <Chip tone={INBOX_TONE[i.kind]} dot>
                  {i.label}
                </Chip>
              </div>
              <Link
                to={`/placement/cases/${i.caseId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  rememberDetailQueue('placement/cases', queue);
                }}
                className="mt-3 text-sm font-semibold leading-none text-side-ink transition-colors group-hover:text-side-cta group-focus-visible:text-side-cta"
              >
                {i.code}
              </Link>
              <div className={clsx('mt-2 truncate', CARD_TEXT)} title={toTitleCase(i.accountName)}>
                {toTitleCase(i.accountName)}
              </div>
              <div className={clsx('mt-3 min-w-0 flex-1', CARD_TEXT)}>
                {d.meta && <div className="truncate">{d.meta}</div>}
                <div
                  className={clsx('line-clamp-2 break-words', d.file && 'mt-1 text-blue-600')}
                  title={d.body}
                >
                  {d.body}
                </div>
              </div>
              <div className={clsx('mt-3', CARD_TEXT)}>{fromNow(i.at)}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
