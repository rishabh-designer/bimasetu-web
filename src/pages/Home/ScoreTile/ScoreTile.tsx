import type { RefreshCwIconHandle } from '@animateicons/react/lucide';
import { useRef } from 'react';
import type { ScoreTileProps } from './types';

/** Figma 1770:69697: one of the three Renewals numbers on Home. White, a 0.5px violet line; on hover or
    focus the line goes white, the card glows and its icon fades in on the right (as the Admin tiles do).

    <ScoreTile label="Due in 30 days" value="20" hint="5 this week" icon={CalendarClockIcon} onOpen={...} /> */
export default function ScoreTile({
  label,
  value,
  hint,
  bar,
  icon: Icon,
  onOpen,
}: ScoreTileProps) {
  const anim = useRef<RefreshCwIconHandle>(null);
  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={() => anim.current?.startAnimation()}
      onMouseLeave={() => anim.current?.stopAnimation()}
      className="group relative flex min-w-0 cursor-pointer flex-col items-start gap-2 overflow-hidden rounded-2xl border-[0.5px] border-solid border-side-focus bg-neutral-0 p-4 pr-20 text-left transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:shadow-glow-lg focus-visible:border-neutral-0 focus-visible:shadow-glow-lg focus-visible:outline-none motion-reduce:transition-none"
    >
      <span className="text-xs font-medium leading-none text-side-muted">
        {label}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-[28px] font-medium leading-none text-side-ink">
          {value}
        </span>
        {bar !== undefined && (
          <span
            aria-hidden
            className="h-1 w-[120px] overflow-hidden rounded-full bg-side-cta/8"
          >
            <span
              className="block h-full rounded-full bg-side-cta"
              style={{ width: `${Math.min(100, Math.max(0, bar || 0))}%` }}
            />
          </span>
        )}
      </span>
      <span className="text-[10px] font-medium leading-none text-side-faint">
        {hint}
      </span>
      <span
        aria-hidden
        className="absolute right-4 top-1/2 grid size-16 -translate-y-1/2 place-items-center text-side-cta opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
      >
        <Icon
          ref={anim}
          size={32}
          className="flex items-center [&_svg]:[stroke-width:1.5]"
        />
      </span>
    </button>
  );
}
