import Indicator, { type IndicatorTone } from '../Indicator';
import { WaitingChip } from '../Chips';
import StagePill from '../StagePill';
import type { RenewalRow } from '../../services/renewals';
import { fmtDate, inr, toTitleCase } from '../../utils/format';
import { findInsurerLogo } from '../../utils/insurerLogo';

/** One cell each, as Figma 1770:69742 draws them. */

const PRIORITY_TONE: Record<string, IndicatorTone> = {
  P1: 'error',
  P2: 'caution',
  P3: 'neutral',
};

export function StatusCell({ r }: { r: RenewalRow }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {r.priority && (
        <Indicator size="sm" tone={PRIORITY_TONE[r.priority]}>
          {r.priority}
        </Indicator>
      )}
      {r.notStarted && (
        <Indicator size="sm" tone="error">
          Not started
        </Indicator>
      )}
    </div>
  );
}

export function RenewalCell({ r }: { r: RenewalRow }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold leading-[1.2] text-side-cta">
        {r.product}
      </span>
      <span className="text-xs font-medium leading-none text-side-muted">
        {r.code}
      </span>
    </div>
  );
}

export function AccountCell({ r }: { r: RenewalRow }) {
  return (
    <span className="line-clamp-2 text-sm font-medium leading-[1.1] text-side-ink">
      {toTitleCase(r.accountName)}
    </span>
  );
}

/** the insurer's logo over the policy number; the insurer's name where there's no logo on file */
export function PolicyCell({ r }: { r: RenewalRow }) {
  const logo = findInsurerLogo(r.policy.insurer);
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {logo ? (
        <img
          src={logo}
          alt={r.policy.insurer ?? ''}
          title={r.policy.insurer ?? undefined}
          className="h-6 w-auto"
        />
      ) : (
        r.policy.insurer && (
          <span className="text-xs font-medium leading-[1.2] text-side-muted">
            {r.policy.insurer}
          </span>
        )
      )}
      <span className="break-all text-sm font-medium leading-none text-[#1458D2] underline decoration-from-font">
        {r.policy.number || '-'}
      </span>
    </div>
  );
}

/** red once lapsed (the client is uninsured) */
export function DueCell({ r }: { r: RenewalRow }) {
  return (
    <span
      title={r.lapsed ? 'Lapsed - client uninsured' : undefined}
      className={
        'whitespace-nowrap text-sm font-medium leading-none ' +
        (r.lapsed ? 'text-side-error-ink' : 'text-side-ink')
      }
    >
      {fmtDate(r.due)}
      {r.lapsed && <span className="sr-only"> - lapsed, client uninsured</span>}
    </span>
  );
}

export function StageCell({ r }: { r: RenewalRow }) {
  const outcome =
    r.state === 'NOT_RENEWED'
      ? 'lost'
      : r.state === 'RENEWED'
        ? 'won'
        : undefined;
  return (
    <StagePill stage={r.stage} outcome={outcome}>
      {r.state === 'NOT_RENEWED'
        ? `${r.statusName} - ${r.stageName}`
        : r.stageName}
    </StagePill>
  );
}

export function WaitingCell({ r }: { r: RenewalRow }) {
  return r.state === 'OPEN' ? (
    <WaitingChip waitingOn={r.waitingOn} />
  ) : (
    <span className="text-sm text-side-muted">-</span>
  );
}

export function PremiumCell({ r }: { r: RenewalRow }) {
  return r.premium !== null ? (
    <span className="whitespace-nowrap text-sm font-medium leading-none text-side-ink">
      {inr(r.premium)}
    </span>
  ) : (
    <span className="text-sm font-medium leading-none text-side-muted">-</span>
  );
}

export function ResultCell({ r }: { r: RenewalRow }) {
  const tone: IndicatorTone =
    r.mark === 'Renewed' ? 'success' : r.mark === 'Lost' ? 'error' : 'neutral';
  return <Indicator tone={tone}>{r.mark}</Indicator>;
}
