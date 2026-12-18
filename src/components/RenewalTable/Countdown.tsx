import clsx from 'clsx';
import { countdown } from '../../services/renewals';

/** The countdown block: red at 7 days or less (dark red when lapsed), amber at 8–30, grey beyond. */
export function Countdown({ days }: { days: number | null }) {
  const tone =
    days === null
      ? 'bg-neutral-100 text-neutral-600'
      : days < 0
        ? 'bg-error-700 text-neutral-0'
        : days <= 7
          ? 'bg-error-50 text-error-600'
          : days <= 30
            ? 'bg-warning-50 text-warning-700'
            : 'bg-neutral-100 text-neutral-600';
  const n = days === null ? '-' : Math.abs(days);
  const unit =
    days === null
      ? ''
      : days === 0
        ? 'today'
        : days > 0
          ? 'days left'
          : 'days ago';
  return (
    <div
      className={clsx(
        'flex w-[68px] shrink-0 flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center',
        tone,
      )}
      title={countdown(days)}
    >
      <span className="text-[1.25rem] font-bold leading-none">
        {days === 0 ? '0' : n}
      </span>
      <span className="mt-0.5 text-[0.6875rem] leading-tight">{unit}</span>
    </div>
  );
}
