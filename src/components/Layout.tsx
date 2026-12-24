import NetraLoader from './NetraLoader';
import clsx from 'clsx';
import { Fragment, useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePageCrumbValue } from '../context/PageCrumbContext';
import {
  DETAIL_QUEUES,
  buildDetailPath,
  matchDetailPath,
  readDetailQueue,
} from '../lib/detailQueue';
import NewOpportunityButton from '../pages/Opportunities/components/NewOpportunityButton';
import { QueueNav } from './QueueNav';
import RenewalNudges from './RenewalNudges';
import Sidebar from './Sidebar';

interface Crumb {
  label: string;
  to?: string;
}

/** The breadcrumb in the top bar, from the route: a detail screen sits under its list. */
const SCREENS: [RegExp, Crumb[]][] = [
  [
    /^\/opportunities\/\d+/,
    [
      { label: 'Opportunities', to: '/opportunities' },
      { label: 'Opportunity' },
    ],
  ],
  [/^\/opportunities/, [{ label: 'Opportunities' }]],
  [
    /^\/accounts\/\d+/,
    [{ label: 'Accounts', to: '/accounts' }, { label: 'Account' }],
  ],
  [/^\/accounts/, [{ label: 'Accounts' }]],
  [/^\/abm\/handed-off/, [{ label: 'Handed Off' }]],
  [/^\/abm/, [{ label: 'Home' }]],
  [
    /^\/prospects\/\d+/,
    [{ label: 'Prospects', to: '/prospects' }, { label: 'Prospect' }],
  ],
  [/^\/prospects/, [{ label: 'Prospects' }]],
  [/^\/renewals/, [{ label: 'Renewals' }]],
  [/^\/payment-desk/, [{ label: 'Payment Desk' }]],
  [/^\/post-payment-desk/, [{ label: 'Post-Payment Desk' }]],
  [
    /^\/placement\/masters/,
    [{ label: 'Placement', to: '/placement' }, { label: 'Placement Masters' }],
  ],
  [
    /^\/placement\/reviews/,
    [{ label: 'Placement', to: '/placement' }, { label: 'Manual Review' }],
  ],
  [
    /^\/placement\/cases\/\d+/,
    [{ label: 'Placement', to: '/placement' }, { label: 'Placement Case' }],
  ],
  [
    /^\/placement\/qcr-example/,
    [{ label: 'Placement', to: '/placement' }, { label: 'QCR Examples' }],
  ],
  [/^\/placement/, [{ label: 'Placement' }]],
  [/^\/home/, [{ label: 'Home' }]],
  [/^\/team/, [{ label: 'Team' }]],
  [/^\/admin/, [{ label: 'Admin Console' }]],
  [/^\/tasks/, [{ label: 'Tasks' }]],
  [/^\/rfqs\/\d+/, [{ label: 'RFQ' }]],
  [/^\/rfq-config/, [{ label: 'RFQ Questions' }]],
  [/^\/mail\/reviews/, [{ label: 'Mail Review' }]],
  [/^\/masters/, [{ label: 'Masters' }]],
];
/** No New opportunity on configuration screens (prototype, stated 27 Oct). */
// QA 27: an account page has its own New opportunity (for that account), so not the top one too
const NO_CTA =
  /^\/(masters|admin|abm|prospects|rfq-config|placement|accounts\/\d+)/;

/**
 * The BimaEndorse shell: the side rail on a cream canvas, and the screen in a floating white panel
 * whose top bar is a grey strip — the breadcrumb on the left, the screen's action on the right.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  // the start-up screen stays over the app until Netrabot has nodded and gone (first load only)
  const [splash, setSplash] = useState(true);
  // the page renders under it, its entrance held, and arrives as Netrabot starts to dissolve
  const [revealed, setRevealed] = useState(false);
  const reveal = useCallback(() => setRevealed(true), []);
  const endSplash = useCallback(() => {
    setRevealed(true);
    setSplash(false);
  }, []);
  return (
    <>
      <LayoutBody entranceHeld={!revealed}>{children}</LayoutBody>
      {splash && (
        <NetraLoader ready={!loading} onReveal={reveal} onDone={endSplash} />
      )}
    </>
  );
}

function LayoutBody({
  children,
  entranceHeld = false,
}: {
  children: React.ReactNode;
  /** hold the page's entrance (it's under the start-up screen) */
  entranceHeld?: boolean;
}) {
  const { isAuthenticated, loading, user, workMode } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pageCrumb = usePageCrumbValue();
  // NetraLoader covers the screen while the session is checked
  if (loading) return null;
  // the customer's RFQ link is a page of its own, signed in or not
  if (
    !isAuthenticated ||
    pathname.startsWith('/set-password') ||
    pathname.startsWith('/rfq/')
  ) {
    return <>{children}</>;
  }
  const route = (SCREENS.find(([re]) => re.test(pathname)) || [null, []])[1];
  const detail = matchDetailPath(pathname);
  // a detail page names itself via pageCrumb (single or multi crumb), in place of the generic last crumb
  const crumbs =
    pageCrumb && pageCrumb.length && route.length
      ? [...route.slice(0, -1), ...pageCrumb]
      : route;
  // QA 25: an ABM in post-sales mode adds opportunities too
  const cta =
    !NO_CTA.test(pathname) &&
    user &&
    (!['CS', 'ABM', 'ABM_MGR', 'PLACEMENT', 'PLACEMENT_HEAD'].includes(
      user.role,
    ) ||
      workMode === 'POST');
  return (
    <div className="h-screen overflow-hidden bg-side-canvas p-3">
      <div className="flex h-full w-full overflow-hidden">
        <Sidebar />
        <RenewalNudges />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-solid border-side-panel bg-neutral-0 shadow-panel">
          <div className="shrink-0 px-6 pb-3 pt-4">
            <div className="flex h-12 w-full items-center justify-between gap-3 rounded-xl bg-side-bar px-3">
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-2 text-xs font-semibold uppercase tracking-[0.12px] text-side-ink"
              >
                {crumbs.map((c, i) => (
                  <Fragment key={c.label}>
                    {i > 0 && <span className="text-side-muted">/</span>}
                    {c.to ? (
                      <Link
                        to={c.to}
                        className="truncate text-side-muted hover:text-side-ink"
                      >
                        {c.label}
                      </Link>
                    ) : (
                      <span className="truncate">{c.label}</span>
                    )}
                  </Fragment>
                ))}
              </nav>
              <div className="topbar-action flex items-center gap-4">
                {/* on an opportunity or prospect: step up and down the list it was opened from */}
                {detail && (
                  <QueueNav
                    key={detail.kind}
                    items={readDetailQueue(detail.kind)}
                    currentId={detail.id}
                    itemNoun={DETAIL_QUEUES[detail.kind].noun}
                    onSelect={(id) =>
                      navigate(buildDetailPath(detail.kind, id))
                    }
                  />
                )}
                {cta && <NewOpportunityButton />}
              </div>
            </div>
          </div>
          {/* the side padding sits inside the scroll area, so hover glows on edge cards aren't clipped; so do
              4px of the gap under the top bar, so the first row's focus rings aren't either */}
          <main className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-6 pb-6 pt-5">
              {/* keyed on the path so every navigation replays BimaEndorse's entrance (see .route-enter);
                  on first load it waits under the start-up screen (.is-held) */}
              <div
                key={pathname}
                className={clsx('route-enter', entranceHeld && 'is-held')}
              >
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
