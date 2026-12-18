import clsx from 'clsx';
import StagePill from './StagePill';
import {
  ArrowRight,
  Building2,
  Search,
  SearchX,
  UserRound,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import homeService, { SearchResult } from '../services/home';
import prospectService from '../services/prospects';
import { LineListItem, ProspectListItem } from '../services/types';
import { Chip, PriorityBadge, ProvisionalChip, StatusChip } from './Chips';
import { toTitleCase } from '../utils/format';

/**
 * "Search Anything", after BimaEndorse's search: a window over the page with one large box, the kinds it
 * searches as chips you can switch off, then the results as cards (the matched text marked). With nothing
 * typed it shows the opportunities you opened last. Esc closes it; Enter opens the first result.
 */

type Kind = 'Opportunities' | 'Accounts' | 'Prospects';
type Account = SearchResult['accounts'][number];

/* ---------- the opportunities you opened last (this browser) ---------- */

const RECENT_KEY = 'bimasetu-recent-opportunities';
type Recent = Pick<
  LineListItem,
  | 'id'
  | 'code'
  | 'product'
  | 'accountName'
  | 'status'
  | 'statusName'
  | 'stageName'
  | 'webPriority'
  | 'ownerName'
> &
  // older saved entries have no stage number; their pill reads grey
  Partial<Pick<LineListItem, 'stage'>>;

const readRecent = (): Recent[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
};

/** The opportunity page calls this when it opens, so search can show it under "Recent". */
export function rememberOpportunity(o: Recent) {
  const keep = readRecent().filter((r) => r.id !== o.id);
  const pick: Recent = {
    id: o.id,
    code: o.code,
    product: o.product,
    accountName: o.accountName,
    status: o.status,
    statusName: o.statusName,
    stage: o.stage,
    stageName: o.stageName,
    webPriority: o.webPriority,
    ownerName: o.ownerName,
  };
  localStorage.setItem(RECENT_KEY, JSON.stringify([pick, ...keep].slice(0, 6)));
}

/* ---------- pieces ---------- */

/** the typed text, marked wherever it appears */
function Mark({ text, q }: { text?: string | null; q: string }) {
  if (!text) return null;
  const n = q.trim();
  if (n.length < 2) return <>{text}</>;
  const parts = text.split(
    new RegExp(`(${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'),
  );
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === n.toLowerCase() ? (
          <mark
            key={i}
            className="rounded-sm bg-side-active px-px text-inherit"
          >
            {p}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

function ResultCard({
  code,
  title,
  sub,
  subIcon: SubIcon,
  corner,
  chips,
  footer,
  action,
  q,
  onOpen,
}: {
  code: string;
  title: string;
  sub?: string | null;
  subIcon: typeof Building2;
  corner?: React.ReactNode;
  chips?: React.ReactNode;
  footer?: React.ReactNode;
  action: string;
  q: string;
  onOpen: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-solid border-side-card bg-gradient-to-t from-side-track from-0% to-white to-55% p-4">
      <div className="mb-3 flex min-h-[26px] items-start justify-end gap-1">
        {corner}
      </div>
      <div className="truncate text-lg font-semibold leading-6 text-side-cta">
        <Mark text={code} q={q} />
      </div>
      {sub && (
        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-sm font-medium text-side-muted">
          <SubIcon size={16} className="shrink-0 text-side-ink" />
          <span className="truncate">
            <Mark text={sub} q={q} />
          </span>
        </div>
      )}
      <div className="mt-2 truncate text-sm font-medium text-side-ink">
        <Mark text={title} q={q} />
      </div>
      {chips && (
        <div className="mt-2 flex flex-wrap items-center gap-1">{chips}</div>
      )}
      {footer && (
        <div className="mt-3 truncate text-xs font-medium text-side-faint">
          {footer}
        </div>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-solid border-side-card bg-neutral-0 px-4 py-3 text-sm font-semibold text-side-ink transition-colors hover:border-side-focus hover:bg-side-track"
      >
        <span>{action}</span>
        <ArrowRight size={14} />
      </button>
    </div>
  );
}

const OppCard = ({
  o,
  q,
  onOpen,
}: {
  o: Recent;
  q: string;
  onOpen: () => void;
}) => (
  <ResultCard
    code={o.code}
    sub={toTitleCase(o.accountName)}
    subIcon={Building2}
    title={o.product}
    corner={<StatusChip status={o.status} name={o.statusName} />}
    chips={
      <>
        <StagePill stage={o.stage}>{o.stageName}</StagePill>
        <PriorityBadge priority={o.webPriority} />
      </>
    }
    footer={o.ownerName && `Owner · ${o.ownerName}`}
    action="Open opportunity"
    q={q}
    onOpen={onOpen}
  />
);

const AccountCard = ({
  a,
  q,
  onOpen,
}: {
  a: Account;
  q: string;
  onOpen: () => void;
}) => (
  <ResultCard
    code={a.code}
    sub={a.gstin ? `GSTIN ${a.gstin}` : 'No GSTIN yet'}
    subIcon={Building2}
    title={toTitleCase(a.legalName)}
    corner={a.isProvisional ? <ProvisionalChip /> : null}
    footer={`Matched on ${a.matchedOn}`}
    action="Open account"
    q={q}
    onOpen={onOpen}
  />
);

const ProspectCard = ({
  p,
  q,
  onOpen,
}: {
  p: ProspectListItem;
  q: string;
  onOpen: () => void;
}) => (
  <ResultCard
    code={p.code}
    sub={p.ownerName}
    subIcon={UserRound}
    title={toTitleCase(p.company)}
    corner={<Chip tone="violet">{p.stageName}</Chip>}
    action="Open prospect"
    q={q}
    onOpen={onOpen}
  />
);

const Heading = ({ children }: { children: React.ReactNode }) => (
  <div className="text-sm font-medium text-side-muted">{children}</div>
);

const Grid = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-3 grid gap-4 md:grid-cols-3">{children}</div>
);

/* ---------- the window ---------- */

const PROSPECT_ROLES = ['ABM', 'ABM_MGR', 'ADMIN'];

export default function SearchPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const all = useMemo<Kind[]>(
    () =>
      user && PROSPECT_ROLES.includes(user.role)
        ? ['Opportunities', 'Accounts', 'Prospects']
        : ['Opportunities', 'Accounts'],
    [user],
  );
  const [q, setQ] = useState('');
  const [kinds, setKinds] = useState<Kind[]>(all);
  const [found, setFound] = useState<{
    q: string;
    accounts: Account[];
    opportunities: LineListItem[];
    prospects: ProspectListItem[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const input = useRef<HTMLInputElement>(null);

  // every opening starts clean
  useEffect(() => {
    if (!open) return;
    setQ('');
    setKinds(all);
    setFound(null);
    setRecent(readRecent());
    setTimeout(() => input.current?.focus(), 0);
  }, [open, all]);

  // Esc closes
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // search as you type (a short pause first); the last answer wins
  const term = q.trim();
  useEffect(() => {
    if (!open || term.length < 2) {
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    const t = setTimeout(async () => {
      const wantProspects = all.includes('Prospects');
      const [main, pros] = await Promise.all([
        homeService
          .search(term)
          .catch(() => ({ accounts: [], opportunities: [] })),
        wantProspects
          ? prospectService
              .list({ q: term })
              .then((r) => r.items)
              .catch(() => [] as ProspectListItem[])
          : Promise.resolve([] as ProspectListItem[]),
      ]);
      if (!live) return;
      setFound({ q: term, ...main, prospects: pros });
      setLoading(false);
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term, open, all]);

  if (!open) return null;

  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  const on = (k: Kind) => kinds.includes(k);
  const opps = found && on('Opportunities') ? found.opportunities : [];
  const accounts = found && on('Accounts') ? found.accounts : [];
  const prospects = found && on('Prospects') ? found.prospects.slice(0, 9) : [];
  const total = opps.length + accounts.length + prospects.length;
  const searching = term.length >= 2;
  const fresh = found?.q === term;

  const openFirst = () => {
    if (opps[0]) go(`/opportunities/${opps[0].id}`);
    else if (accounts[0]) go(`/accounts/${accounts[0].id}`);
    else if (prospects[0]) go(`/prospects/${prospects[0].id}`);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-start justify-center bg-[#a9acb1cc] p-6 font-sans text-side-ink"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal
        aria-label="Search anything"
        onClick={(e) => e.stopPropagation()}
        className="mt-6 max-h-[86vh] w-full max-w-[1000px] overflow-y-auto rounded-2xl bg-neutral-0 shadow-2xl"
      >
        <div className="p-6">
          {/* the box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              openFirst();
            }}
            className="flex items-center gap-2.5 rounded-lg border border-solid border-side-line bg-neutral-0 px-4 py-3 focus-within:border-side-focus"
          >
            <Search size={14} className="shrink-0 text-side-muted" />
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${all.join(', ').replace(/, ([^,]*)$/, ' And $1')}`}
              className="min-w-0 flex-1 border-none bg-transparent p-0 text-base text-side-ink outline-none placeholder:text-side-faint"
            />
            {q && (
              <button
                type="button"
                aria-label="Clear"
                onClick={() => {
                  setQ('');
                  input.current?.focus();
                }}
                className="flex shrink-0 cursor-pointer border-none bg-transparent p-0 text-side-muted hover:text-side-ink"
              >
                <X size={14} />
              </button>
            )}
          </form>

          {/* what it searches */}
          <div className="mt-4">
            <Heading>Searching For</Heading>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {all.map((k) =>
              on(k) ? (
                <span
                  key={k}
                  className="flex items-center gap-2 rounded-lg border border-solid border-side-card px-2.5 py-1.5 text-[12px] font-medium text-side-ink"
                >
                  {k}
                  <button
                    type="button"
                    aria-label={`Stop searching ${k}`}
                    onClick={() => setKinds(kinds.filter((x) => x !== k))}
                    className="flex cursor-pointer border-none bg-transparent p-0 text-side-muted hover:text-side-ink"
                  >
                    <X size={12} />
                  </button>
                </span>
              ) : (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKinds(all.filter((x) => x === k || on(x)))}
                  className="flex cursor-pointer items-center rounded-lg border border-dashed border-side-line bg-transparent px-2.5 py-1.5 text-[12px] font-medium text-side-faint hover:text-side-ink"
                >
                  + {k}
                </button>
              ),
            )}
          </div>

          <div className="my-4 h-px bg-side-card" aria-hidden />

          {/* results, or what you opened last */}
          {!searching ? (
            <>
              <Heading>Recent Opportunities</Heading>
              {recent.length ? (
                <Grid>
                  {recent.slice(0, 3).map((o) => (
                    <OppCard
                      key={o.id}
                      o={o}
                      q=""
                      onOpen={() => go(`/opportunities/${o.id}`)}
                    />
                  ))}
                </Grid>
              ) : (
                <p className="mb-0 mt-3 text-sm text-side-faint">
                  Opportunities you open show up here. Type two letters or more
                  to search.
                </p>
              )}
            </>
          ) : !fresh && loading ? (
            <>
              <Heading>Results</Heading>
              <Grid>
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-[218px] animate-pulse rounded-2xl bg-side-canvas"
                  />
                ))}
              </Grid>
            </>
          ) : !kinds.length ? (
            <Empty
              title="Nothing to search"
              body="Turn on Opportunities, Accounts or Prospects above."
            />
          ) : total === 0 ? (
            <Empty title="No matches" body={`Nothing matches “${term}”.`} />
          ) : (
            <div
              className={clsx('flex flex-col gap-6', loading && 'opacity-60')}
            >
              {opps.length > 0 && (
                <section>
                  <Heading>Opportunities({opps.length})</Heading>
                  <Grid>
                    {opps.map((o) => (
                      <OppCard
                        key={o.id}
                        o={o}
                        q={term}
                        onOpen={() => go(`/opportunities/${o.id}`)}
                      />
                    ))}
                  </Grid>
                </section>
              )}
              {accounts.length > 0 && (
                <section>
                  <Heading>Accounts({accounts.length})</Heading>
                  <Grid>
                    {accounts.map((a) => (
                      <AccountCard
                        key={a.id}
                        a={a}
                        q={term}
                        onOpen={() => go(`/accounts/${a.id}`)}
                      />
                    ))}
                  </Grid>
                </section>
              )}
              {prospects.length > 0 && (
                <section>
                  <Heading>Prospects({prospects.length})</Heading>
                  <Grid>
                    {prospects.map((p) => (
                      <ProspectCard
                        key={p.id}
                        p={p}
                        q={term}
                        onOpen={() => go(`/prospects/${p.id}`)}
                      />
                    ))}
                  </Grid>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-dashed border-side-line px-6 py-10 text-center">
      <SearchX size={20} className="mb-2 text-side-faint" />
      <div className="text-sm font-semibold text-side-ink">{title}</div>
      <div className="mt-1 text-xs text-side-muted">{body}</div>
    </div>
  );
}
