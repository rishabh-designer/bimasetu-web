import { Segmented, Tooltip } from 'antd';
import clsx from 'clsx';
import dayjs from 'dayjs';
import {
  BookOpenText,
  DatabaseCheck,
  FileCheck,
  House,
  Milestone,
  ClipboardList,
  ListChecks,
  LucideIcon,
  MailCheck,
  PanelLeftOpen,
  Radar,
  RefreshCw,
  NotebookPen,
  UserRoundGroup,
  UserShield,
  UserGroup,
  Wallet,
} from 'lucide-react';
import {
  BookOpenTextIcon,
  ClipboardListIcon,
  DatabaseCheckIcon,
  FileCheckIcon,
  HouseIcon,
  MilestoneIcon,
  ListChecksIcon,
  LogOutIcon,
  MailCheckIcon,
  NotebookPenIcon,
  type LogOutIconHandle,
  RadarIcon,
  RefreshCwIcon,
  UserGroupIcon,
  UserRoundGroupIcon,
  UserShieldIcon,
  WalletIcon,
  type UserShieldIconHandle,
} from '@animateicons/react/lucide';
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import collapseIcon from '../assets/sidebar/collapse.svg';
import dividerLine from '../assets/sidebar/divider.svg';
import searchIcon from '../assets/sidebar/search.svg';
import { Avatar } from './Avatar';
import SearchPalette from './SearchPalette';
import { useAuth, WorkMode } from '../context/AuthContext';
import renewalService, { MonthScore } from '../services/renewals';
import { Role } from '../services/types';
import SidebarBot from './SidebarBot';

interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** an animateicons icon that plays when the row is hovered */
  animated?: typeof UserShieldIcon;
  roles?: Role[];
  /** For an ABM user: the side it belongs to (both when absent). */
  modes?: WorkMode[];
}

const SELLING: Role[] = ['EXEC', 'MGR', 'RM', 'RM_HEAD', 'CS', 'ADMIN'];
/** who gets "Search Anything" (the search window; it replaced the /search page) */
const SEARCH_ROLES = SELLING;
/** v75 post-sales: the ABM works the customers they are ABM for, with the RM's screens. */
const WITH_ABM: Role[] = [...SELLING, 'ABM', 'ABM_MGR'];

/** Navigation by role (PRD §2.3, prototype v75). Tickets join when they ship. */
const NAV: NavItem[] = [
  // ABM pre-sales: the ABM team's own home, prospects and what they handed off
  {
    key: 'abm',
    label: 'Home',
    path: '/abm',
    icon: House,
    animated: HouseIcon,
    roles: ['ABM', 'ABM_MGR'],
    modes: ['PRE'],
  },
  {
    key: 'admin',
    label: 'Admin Console',
    path: '/admin',
    icon: UserShield,
    animated: UserShieldIcon,
    roles: ['ADMIN'],
  },
  {
    key: 'team',
    label: 'Team',
    path: '/team',
    icon: UserGroup,
    animated: UserGroupIcon,
    roles: ['MGR', 'RM_HEAD'],
  },
  {
    key: 'home',
    label: 'Home',
    path: '/home',
    icon: House,
    animated: HouseIcon,
    // QA 24: modes filter applies to ABMs only; non-ABM roles always land on /home
    roles: ['EXEC', 'RM', 'CS', 'MGR', 'RM_HEAD'],
  },
  {
    key: 'home-abm-post',
    label: 'Home',
    path: '/home',
    icon: House,
    animated: HouseIcon,
    roles: ['ABM', 'ABM_MGR'],
    modes: ['POST'],
  },
  // v75: one opportunity is one product — the list of opportunities replaces Pipeline
  {
    key: 'opps',
    label: 'Opportunities',
    path: '/opportunities',
    icon: Radar,
    animated: RadarIcon,
    roles: WITH_ABM,
    modes: ['POST'],
  },
  {
    key: 'prospects',
    label: 'Prospects',
    path: '/prospects',
    icon: UserRoundGroup,
    animated: UserRoundGroupIcon,
    roles: ['ABM', 'ABM_MGR', 'ADMIN'],
    modes: ['PRE'],
  },
  {
    key: 'handed',
    label: 'Handed Off',
    path: '/abm/handed-off',
    icon: Milestone,
    animated: MilestoneIcon,
    roles: ['ABM', 'ABM_MGR', 'ADMIN'],
    modes: ['PRE'],
  },
  {
    key: 'accounts',
    label: 'Accounts',
    path: '/accounts',
    icon: BookOpenText,
    animated: BookOpenTextIcon,
    roles: WITH_ABM,
    modes: ['POST'],
  },
  {
    key: 'renewals',
    label: 'Renewals',
    path: '/renewals',
    icon: RefreshCw,
    animated: RefreshCwIcon,
    // QA 26: ABMs in post-sales mode see the renewals on the accounts they are the ABM for
    roles: ['RM', 'RM_HEAD', 'ADMIN', 'ABM', 'ABM_MGR'],
    modes: ['POST'],
  },
  {
    key: 'paymentDesk',
    label: 'Payment Desk',
    path: '/payment-desk',
    icon: Wallet,
    animated: WalletIcon,
    roles: ['ADMIN', 'PAYMENT_DESK', 'ALL_PAYMENT_DESKS'],
  },
  {
    key: 'postPaymentDesk',
    label: 'Post-Payment Desk',
    path: '/post-payment-desk',
    icon: FileCheck,
    animated: FileCheckIcon,
    roles: ['ADMIN', 'POST_PAYMENT_DESK', 'ALL_PAYMENT_DESKS'],
  },
  {
    key: 'placement',
    label: 'Placement',
    path: '/placement',
    icon: ClipboardList,
    animated: ClipboardListIcon,
    roles: ['ADMIN', 'PLACEMENT', 'PLACEMENT_HEAD'],
  },
  {
    key: 'tasks',
    label: 'Tasks',
    path: '/tasks',
    icon: ListChecks,
    animated: ListChecksIcon,
    roles: WITH_ABM,
  },
  {
    // the email parser: client replies it was not sure of (which opportunity, or what the client says)
    key: 'mailReview',
    label: 'Mail Review',
    path: '/mail/reviews',
    icon: MailCheck,
    animated: MailCheckIcon,
    roles: SELLING,
    modes: ['POST'],
  },
  {
    key: 'rfqconfig',
    label: 'RFQ Questions',
    path: '/rfq-config',
    icon: NotebookPen,
    animated: NotebookPenIcon,
    roles: ['ADMIN'],
  },
  {
    key: 'masters',
    label: 'Masters',
    path: '/masters',
    icon: DatabaseCheck,
    animated: DatabaseCheckIcon,
    roles: ['ADMIN', 'MGR', 'RM_HEAD', 'ABM_MGR'],
  },
];

const COLLAPSE_KEY = 'bimasetu-sidebar-collapsed';

/**
 * The side menu (Figma: Ticket Management System, Sidebar 1710:60912): "Setu™", a rule, search,
 * Menu with its items, and the signed-in person's card with Sign out at the foot. It folds into an
 * icon rail; the choice is remembered.
 */
export default function Sidebar() {
  const { user, logout, workMode, setWorkMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSE_KEY) !== '0',
  );
  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);
  // renewals: the red count of urgent ones and this month's score card, refreshed on every page
  const [score, setScore] = useState<(MonthScore & { urgent: number }) | null>(
    null,
  );
  const hasRenewals =
    !!user &&
    (['RM', 'RM_HEAD', 'ADMIN'].includes(user.role) || workMode === 'POST');
  useEffect(() => {
    if (!hasRenewals) return;
    renewalService
      .score()
      .then(setScore)
      .catch(() => setScore(null));
  }, [hasRenewals, location.pathname]);

  // hooks stay above the early return below
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  useEffect(() => {
    if (!user) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [user]);
  if (!user) return null;
  const items = NAV.filter((n) => !n.roles || n.roles.includes(user.role))
    // an ABM user sees one side at a time: Pre-sales (Home · Prospects · Handed off · Tasks) or Post-sales
    .filter((n) => !workMode || !n.modes || n.modes.includes(workMode))
    .filter(
      // a manager with no team falls back to the executive home and has no Team page
      (n) => !(n.key === 'team' && !(user.teamSize || 0)),
    );
  const canSearch = SEARCH_ROLES.includes(user.role);
  const isActive = (n: NavItem) =>
    n.key === 'abm'
      ? location.pathname === n.path
      : location.pathname === n.path ||
        location.pathname.startsWith(n.path + '/');

  /** search opens BimaEndorse-style over the page, from the box, the rail's icon or ⌘K / Ctrl K */
  const openSearch = () => setSearchOpen(true);

  return (
    <aside
      className={clsx(
        'flex h-full shrink-0 flex-col justify-between bg-side-canvas px-4 py-5 transition-[width] duration-200 ease-out',
        collapsed ? 'w-[72px]' : 'w-[237px]',
      )}
    >
      <div
        className={clsx(
          'flex min-h-0 w-full flex-1 flex-col gap-4',
          collapsed && 'items-center',
        )}
      >
        {/* Setu™ + fold */}
        <div
          className={clsx(
            'flex w-full items-center',
            collapsed ? 'justify-center' : 'justify-between pl-2',
          )}
        >
          {!collapsed && (
            // NetraBot beside the wordmark (setu-ux-ideas.md, idea 1); folded, it takes the expand button's place
            <span className="flex items-center gap-2">
              <SidebarBot size={24} />
              <span className="whitespace-nowrap text-[20px] font-medium leading-none text-side-accent">
                Setu™
              </span>
            </span>
          )}
          <Tooltip
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            placement="right"
          >
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="group/fold relative flex h-6 w-6 before:absolute before:-inset-2 before:content-[''] shrink-0 cursor-pointer items-center justify-center border-none bg-transparent p-0 opacity-100 transition-opacity duration-100 hover:opacity-60"
            >
              {collapsed ? (
                // folded: NetraBot shows; the pointer near it (within 8px, the ::before) or tabbing to
                // this button fades it out and the expand icon in, in the same spot
                <>
                  <span className="absolute inset-0 grid place-items-center transition-opacity duration-150 group-hover/fold:opacity-0 group-focus-visible/fold:opacity-0">
                    <SidebarBot size={24} />
                  </span>
                  <PanelLeftOpen
                    size={21}
                    strokeWidth={1.78}
                    color="#D2D5D8"
                    className="opacity-0 transition-opacity duration-150 group-hover/fold:opacity-100 group-focus-visible/fold:opacity-100"
                  />
                </>
              ) : (
                <img src={collapseIcon} width={24} height={24} alt="" />
              )}
            </button>
          </Tooltip>
        </div>

        {/* the rule */}
        {!collapsed && (
          <img
            src={dividerLine}
            width={205}
            height={1}
            alt=""
            aria-hidden
            className="block w-full"
          />
        )}

        {/* search */}
        {canSearch &&
          (collapsed ? (
            <Tooltip title="Search anything" placement="right">
              <button
                type="button"
                onClick={openSearch}
                aria-label="Search anything"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border-[0.5px] border-solid border-side-line bg-neutral-0 p-0"
              >
                <img src={searchIcon} width={12} height={12} alt="" />
              </button>
            </Tooltip>
          ) : (
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search anything"
              aria-keyshortcuts="Meta+K Control+K"
              className="flex w-full shrink-0 cursor-pointer items-center justify-between gap-2 rounded-[10px] border-[0.5px] border-solid border-side-line bg-neutral-0 p-2 text-left transition-colors hover:border-side-focus"
            >
              <span className="text-xs font-medium leading-none text-side-muted">
                Search Anything
              </span>
              <img
                src={searchIcon}
                width={12}
                height={12}
                alt=""
                className="shrink-0"
              />
            </button>
          ))}

        {/* an ABM's Pre-sales / Post-sales switch */}
        {workMode && !collapsed && (
          <Segmented
            block
            className="w-full"
            value={workMode}
            onChange={(v) => {
              const m = v as WorkMode;
              setWorkMode(m);
              navigate(m === 'PRE' ? '/abm' : '/home');
            }}
            options={[
              { value: 'PRE', label: 'Pre-sales' },
              { value: 'POST', label: 'Post-sales' },
            ]}
          />
        )}

        {/* Menu */}
        <div className="flex min-h-0 w-full flex-1 flex-col gap-1">
          {!collapsed && (
            <div className="px-3 text-xs font-medium leading-none text-side-faint">
              Menu
            </div>
          )}
          <nav
            className={clsx(
              'flex min-h-0 flex-col gap-1 overflow-y-auto',
              // a scrolling menu clips at its edges: in the rail, room around the rows for a count on a corner
              collapsed && '-mx-2 items-center px-2 pt-2',
            )}
          >
            {items.map((n) => {
              const row = (
                <NavButton
                  key={n.key}
                  item={n}
                  active={isActive(n)}
                  collapsed={collapsed}
                  badge={
                    n.key === 'renewals' && score?.urgent
                      ? score.urgent
                      : undefined
                  }
                  onClick={() => navigate(n.path)}
                />
              );
              return collapsed ? (
                <Tooltip key={n.key} title={n.label} placement="right">
                  {row}
                </Tooltip>
              ) : (
                row
              );
            })}
          </nav>
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-6 pt-6">
        {/* this month's renewals (Figma 1710:61009) */}
        {hasRenewals && score && !collapsed && (
          <button
            type="button"
            onClick={() =>
              navigate(user.role === 'ADMIN' ? '/renewals' : '/home')
            }
            className="flex w-full cursor-pointer flex-col gap-2 rounded-lg border-none bg-neutral-0 p-2 text-left"
            data-renewal-score
          >
            <span className="text-[10px] font-medium leading-none text-side-faint">
              Renewal % · {dayjs(score.month + '-01').format('MMMM')}
            </span>
            <span className="flex w-full items-center justify-between leading-none">
              <span
                className="font-display text-[28px] italic text-side-cta"
                data-renewal-pct
              >
                {score.pct === null ? '-' : `${score.pct}%`}
              </span>
              <span
                className="text-[10px] font-medium text-side-faint"
                data-renewal-count
              >
                {score.paid} of {score.due} Renewed
              </span>
            </span>
            <span className="block h-1 w-full overflow-hidden rounded-full bg-side-track">
              <span
                className="block h-1 rounded-full bg-primary-400 transition-all duration-700"
                style={{ width: `${score.pct || 0}%` }}
              />
            </span>
          </button>
        )}

        {/* the signed-in person */}
        {collapsed ? (
          <CollapsedSignOut
            name={user.name}
            title={user.title || user.roleName}
            onClick={logout}
          />
        ) : (
          <div className="flex w-full flex-col rounded-lg bg-neutral-0 p-2">
            <div className="flex w-full items-center gap-3">
              <Avatar name={user.name} />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-base font-semibold leading-none text-side-ink">
                    {user.name}
                  </span>
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-side-online" />
                </div>
                <span className="truncate text-[10px] font-medium leading-none text-side-faint">
                  {user.title || user.roleName}
                </span>
              </div>
              <SignOutButton onClick={logout} />
            </div>
          </div>
        )}
      </div>
      {canSearch && <SearchPalette open={searchOpen} onClose={closeSearch} />}
    </aside>
  );
}

/** One menu row. Animated icons play while the whole row is hovered, not just the glyph. */
const NavButton = forwardRef<
  HTMLButtonElement,
  {
    item: NavItem;
    active: boolean;
    collapsed: boolean;
    /** the red count on the right (Renewals: due in 7 days or lapsed) */
    badge?: number;
  } & React.ButtonHTMLAttributes<HTMLButtonElement>
>(
  (
    { item, active, collapsed, badge, onMouseEnter, onMouseLeave, ...rest },
    ref,
  ) => {
    const anim = useRef<UserShieldIconHandle>(null);
    const Icon = item.icon;
    const Animated = item.animated;
    return (
      <button
        {...rest}
        ref={ref}
        type="button"
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        onMouseEnter={(e) => {
          anim.current?.startAnimation();
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          anim.current?.stopAnimation();
          onMouseLeave?.(e);
        }}
        className={clsx(
          'relative flex shrink-0 cursor-pointer items-center rounded-lg border-none transition-colors duration-100',
          collapsed
            ? 'h-10 w-10 justify-center p-0'
            : 'w-full gap-1.5 px-3 py-2',
          active
            ? 'bg-side-card text-side-ink'
            : 'bg-transparent text-side-muted hover:bg-neutral-0 hover:text-side-ink',
        )}
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center">
          {Animated ? (
            <Animated
              ref={anim}
              size={16}
              className="flex items-center [&_svg]:[stroke-width:1.75]"
            />
          ) : (
            <Icon size={16} strokeWidth={1.75} />
          )}
        </span>
        {!collapsed && (
          <span className="flex-1 truncate text-left text-sm font-semibold leading-none">
            {item.label}
          </span>
        )}
        {!!badge && (
          <span
            title="Due in 7 days or lapsed"
            className={clsx(
              'grid shrink-0 place-items-center bg-side-alert font-medium leading-none text-neutral-0',
              collapsed
                ? // in the rail the count sits on the row's corner (the menu leaves room for it, see the nav)
                  'absolute -right-1.5 -top-1.5 h-4 min-w-4 rounded px-1 text-[10px]'
                : 'h-5 min-w-5 rounded-md px-1.5 text-sm',
            )}
          >
            {badge}
          </span>
        )}
      </button>
    );
  },
);
NavButton.displayName = 'NavButton';

/**
 * Sign out: Lucide's log-out icon at the end of the user row (Figma 1710:61019), playing on hover.
 * The 4px padding, cancelled by a -4px margin, widens the click target without moving the 14px icon.
 */
function SignOutButton({ onClick }: { onClick: () => void }) {
  const anim = useRef<LogOutIconHandle>(null);
  return (
    <Tooltip title="Sign out">
      <button
        type="button"
        aria-label="Sign out"
        onClick={onClick}
        onMouseEnter={() => anim.current?.startAnimation()}
        onMouseLeave={() => anim.current?.stopAnimation()}
        className="focus-ring -m-1 flex shrink-0 cursor-pointer items-center rounded-md border-none bg-transparent p-1 text-side-signout-ink"
      >
        <LogOutIcon ref={anim} size={14} className="flex items-center" />
      </button>
    </Tooltip>
  );
}

/**
 * The folded rail's sign out: the avatar shows; hovering or tabbing to it fades it out and the log-out
 * icon in, in the same spot (as NetraBot gives way to the expand icon).
 */
function CollapsedSignOut({
  name,
  title,
  onClick,
}: {
  name: string;
  title: string;
  onClick: () => void;
}) {
  const anim = useRef<LogOutIconHandle>(null);
  return (
    <Tooltip title={`Sign out · ${name}, ${title}`} placement="right">
      <button
        type="button"
        aria-label={`Sign out ${name}`}
        onClick={onClick}
        onMouseEnter={() => anim.current?.startAnimation()}
        onMouseLeave={() => anim.current?.stopAnimation()}
        className="group/user focus-ring relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border-none bg-neutral-0 p-0"
      >
        <span className="transition-opacity duration-150 group-hover/user:opacity-0 group-focus-visible/user:opacity-0">
          <Avatar name={name} />
        </span>
        <span className="absolute inset-0 grid place-items-center text-side-signout-ink opacity-0 transition-opacity duration-150 group-hover/user:opacity-100 group-focus-visible/user:opacity-100">
          <LogOutIcon ref={anim} size={16} className="flex items-center" />
        </span>
      </button>
    </Tooltip>
  );
}
