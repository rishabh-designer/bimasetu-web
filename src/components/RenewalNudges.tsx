import { Modal } from 'antd';
import dayjs from 'dayjs';
import { Check } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import renewalService, {
  countdown,
  RenewalReward,
  RenewalRow,
} from '../services/renewals';
import { inr, toTitleCase } from '../utils/format';
import Button from './Button';
import MoodBot from './MoodBot';

const HOUR = 60 * 60 * 1000;
const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * The renewal nudges (developer guide), for the RM and RM head:
 * - at sign-in, once a day, a pop-up of the renewals that need them now: pick one (the first is picked) and
 *   "Start" on it, or "Remind me in 1 hour";
 * - when a renewal of theirs is paid, a "Renewal saved" card with the month's Renewal % going up by one.
 */
export default function RenewalNudges() {
  const { user } = useAuth();
  const enabled = !!user && ['RM', 'RM_HEAD'].includes(user.role);
  return enabled ? (
    <>
      <SignInPopup userId={user!.id} />
      <RewardCard />
    </>
  ) : null;
}

const PRIORITY_RANK = { P1: 0, P2: 1, P3: 2 } as const;

/**
 * The most urgent renewal: the highest priority (P1 first), then the one longest past expiry or,
 * if none has lapsed, the one expiring soonest. The same order the API sends the urgent list in.
 */
function findMostUrgent(rows: RenewalRow[]) {
  const rank = (r: RenewalRow) => (r.priority ? PRIORITY_RANK[r.priority] : 3);
  const days = (r: RenewalRow) => r.daysToExpiry ?? Number.POSITIVE_INFINITY;
  return [...rows].sort((a, b) => rank(a) - rank(b) || days(a) - days(b))[0];
}

function SignInPopup({ userId }: { userId: number }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<RenewalRow[] | null>(null);
  // the renewal "Start" opens; until one is picked, the most urgent (see findMostUrgent)
  const [picked, setPicked] = useState<RenewalRow['id'] | null>(null);
  // the card under the pointer: NetraBot nods and cheers up for it
  const [hovered, setHovered] = useState<RenewalRow['id'] | null>(null);
  const shownKey = `renewalPopup:${userId}`;
  const snoozeKey = `renewalSnooze:${userId}`;

  const check = useCallback(() => {
    const today = dayjs().format('YYYY-MM-DD');
    if (localStorage.getItem(shownKey) === today) return;
    const snooze = Number(localStorage.getItem(snoozeKey) || 0);
    if (snooze > Date.now()) return;
    renewalService
      .home()
      .then((h) => setRows(h.urgent.rows.length ? h.urgent.rows : null))
      .catch(() => setRows(null));
  }, [shownKey, snoozeKey]);

  useEffect(() => {
    check();
    // a snoozed pop-up comes back after the hour while the app stays open
    const t = window.setInterval(check, 5 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [check]);

  if (!rows) return null;
  const shown = rows.slice(0, 5);
  const groups = [
    { title: 'Expired', items: shown.filter((r) => r.lapsed) },
    { title: 'Expiring soon', items: shown.filter((r) => !r.lapsed) },
  ].filter((group) => group.items.length > 0);
  const chosen = rows.find((r) => r.id === picked) ?? findMostUrgent(shown);
  const start = () => {
    localStorage.setItem(shownKey, dayjs().format('YYYY-MM-DD'));
    localStorage.removeItem(snoozeKey);
    setRows(null);
    navigate(`/opportunities/${chosen.id}`);
  };
  const later = () => {
    localStorage.setItem(snoozeKey, String(Date.now() + HOUR));
    setRows(null);
  };
  const lapsed = rows.filter((r) => r.lapsed).length;
  return (
    <Modal
      open
      maskClosable={false}
      onCancel={later}
      footer={null}
      // one column of cards, stacked: never narrower than 520px
      width={520}
      // the close box (every modal's 28px one), raised to this title's line
      className="[&_.ant-modal-close]:top-4"
    >
      {/* NetraBot, a little concerned, in a square as tall as the title and subtitle together:
          a 25px title line + a 21.6px subtitle line, so 47px */}
      <header className="flex gap-3">
        <MoodBot size={47} cheerKey={hovered} />
        <div className="min-w-0">
          <h2 className="m-0 text-lg-sb leading-tight text-side-ink">
            {rows.length} renewal{rows.length === 1 ? ' needs' : 's need'} you
            today
          </h2>
          <p className="m-0 text-sm text-neutral-600">
            {lapsed
              ? `${lapsed} already lapsed - the client is uninsured until it is renewed.`
              : 'These policies expire within the week.'}
          </p>
        </div>
      </header>
      {/* one pick across both groups, stacked: the expired ones first, then those still to come */}
      <div
        role="radiogroup"
        aria-label="Renewal to start with"
        className="grid gap-4 py-6"
      >
        {groups.map((group) => (
          <section key={group.title} className="flex flex-col gap-2.5">
            {/* the sidebar's "Menu" label */}
            <h3 className="m-0 px-3 text-xs font-medium leading-none text-side-faint">
              {group.title}
            </h3>
            <div className="flex flex-col gap-2">
              {group.items.map((r) => {
                const isPicked = r.id === chosen.id;
                return (
                  // picked: soft-violet edge (brand-primary-subtle), white fill, the glow, violet name.
                  // hover (unpicked only): white edge and the glow; the text keeps its colours
                  <label
                    key={r.id}
                    onMouseEnter={() => setHovered(r.id)}
                    onMouseLeave={() => setHovered(null)}
                    className={
                      'flex cursor-pointer items-center gap-3 rounded-lg border border-solid px-3 py-2 text-sm transition-[border-color,box-shadow] duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-side-cta ' +
                      (isPicked
                        ? 'border-side-focus bg-neutral-0 shadow-glow'
                        : 'border-neutral-200 hover:border-neutral-0 hover:shadow-glow')
                    }
                  >
                    <input
                      type="radio"
                      name="renewal-start"
                      checked={isPicked}
                      onChange={() => setPicked(r.id)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      className={
                        'grid size-4 shrink-0 place-items-center rounded-full border border-solid ' +
                        (isPicked
                          ? 'border-side-cta bg-side-cta text-neutral-0'
                          : 'border-neutral-300 bg-neutral-0')
                      }
                    >
                      {isPicked && (
                        <Check className="size-2.5" strokeWidth={3} />
                      )}
                    </span>
                    {/* company over product on every row; a long company name wraps between words, its lines 120% apart */}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span
                        className={
                          'font-semibold leading-[1.2] transition-colors ' +
                          (isPicked ? 'text-side-cta' : 'text-neutral-900')
                        }
                      >
                        {toTitleCase(r.accountName)}
                      </span>
                      <span className="leading-[1.2] text-neutral-500">
                        {r.product}
                      </span>
                    </span>
                    {/* BimaEndorse's status label colours: error once lapsed, caution while it's still to come; top right of the card */}
                    <span
                      className={
                        'shrink-0 self-start text-xs font-semibold capitalize leading-[16.8px] ' +
                        (r.lapsed
                          ? 'text-side-label-error'
                          : 'text-side-label-caution')
                      }
                    >
                      {countdown(r.daysToExpiry)}
                      {r.premium ? ` · ${inr(r.premium)}` : ''}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        ))}
        {rows.length > 5 && (
          <span className="col-span-full text-xs text-neutral-500">
            and {rows.length - 5} more on Renewals
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={later} className="w-full">
          Remind me in 1 hour
        </Button>
        <Button onClick={start} className="w-full">
          Start
        </Button>
      </div>
    </Modal>
  );
}

const CONFETTI = ['#e24b4a', '#f5a623', '#2f80ed', '#27ae60', '#9b51e0'];

function RewardCard() {
  const { pathname } = useLocation();
  const [queue, setQueue] = useState<RenewalReward[]>([]);
  const [bumped, setBumped] = useState(false);
  const still = reducedMotion();

  useEffect(() => {
    renewalService
      .rewards()
      .then((r) => setQueue(r || []))
      .catch(() => undefined);
  }, [pathname]);

  const reward = queue[0];
  useEffect(() => {
    setBumped(still);
    if (!reward || still) return;
    const t = window.setTimeout(() => setBumped(true), 700);
    return () => window.clearTimeout(t);
  }, [reward, still]);

  if (!reward) return null;
  const close = () => {
    renewalService.rewardSeen(reward.id).catch(() => undefined);
    setQueue((q) => q.slice(1));
  };
  const shown = bumped ? reward.after : reward.before;
  return (
    <Modal open onCancel={close} footer={null} width={440} centered>
      <div className="relative overflow-hidden text-center">
        {!still && (
          <div className="pointer-events-none absolute inset-0">
            {Array.from({ length: 28 }).map((_, i) => (
              <span
                key={i}
                className="renewal-confetti absolute top-0 block h-2 w-1.5 rounded-sm"
                style={{
                  left: `${(i * 37) % 100}%`,
                  background: CONFETTI[i % CONFETTI.length],
                  animationDelay: `${(i % 7) * 0.12}s`,
                }}
              />
            ))}
          </div>
        )}
        <div className="text-xs font-semibold uppercase tracking-wide text-success-700">
          Renewal saved
        </div>
        <h2 className="m-0 mt-1 text-lg-sb text-neutral-900">
          {toTitleCase(reward.accountName)}
        </h2>
        <div className="text-sm text-neutral-500">
          {reward.product}
          {reward.premium ? ` · ${inr(reward.premium)} kept on the book` : ''}
        </div>
        <div className="relative mx-auto mt-5 inline-flex items-baseline gap-2">
          <span className="text-[2.5rem] font-bold leading-none text-primary-400">
            {shown.pct === null ? '-' : `${shown.pct}%`}
          </span>
          {bumped && !still && (
            <span className="renewal-plus-one absolute -right-8 -top-3 text-base font-bold text-success-600">
              +1
            </span>
          )}
        </div>
        <div className="mt-1 text-sm text-neutral-600">
          Renewal % · {dayjs(reward.month + '-01').format('MMMM YYYY')} ·{' '}
          {shown.paid} of {shown.due} renewed
        </div>
        <div className="mt-5">
          <Button onClick={close}>Keep going</Button>
        </div>
      </div>
    </Modal>
  );
}
