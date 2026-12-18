/** The dropdown's floating option card (Netra's SelectMenu list): 4px padding, 12px corners, a hairline and a
    soft raised shadow; 40px rows of 14px grey text (the picker's size) with a round tick, green on the picked option. A long list
    (more than 8 rows) scrolls, keeping the highlighted row in view. */
import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import type { OptionListProps } from './types';

export function OptionList<T>({
  id,
  options,
  value,
  active,
  align,
  onHover,
  onPick,
}: OptionListProps<T>) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelector('[data-active]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  return (
    <ul
      ref={ref}
      id={id}
      role="listbox"
      className={clsx(
        'absolute top-[calc(100%+4px)] z-30 m-0 flex max-h-[328px] w-max min-w-full list-none flex-col overflow-y-auto rounded-lg border-hairline border-solid border-side-card bg-neutral-0 p-1 shadow-raised',
        align === 'right' ? 'right-0' : 'left-0',
      )}
    >
      {options.map((o, i) => {
        const picked = o.value === value;
        return (
          <li
            key={o.label}
            id={`${id}-${i}`}
            role="option"
            aria-selected={picked}
            data-active={i === active || undefined}
            onPointerEnter={() => onHover(i)}
            // keep focus on the trigger
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onPick(o.value)}
            // shrink-0: in the capped, scrolling list a row keeps its 40px instead of squeezing to fit
            className="flex h-10 shrink-0 cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded-[8px] px-3 text-sm font-medium text-side-muted transition-colors duration-100 data-[active]:bg-side-canvas motion-reduce:transition-none"
          >
            {o.label}
            <svg
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden
              className="shrink-0"
            >
              <circle
                cx="8"
                cy="8"
                r="8"
                className={picked ? 'fill-side-success' : 'fill-side-faint/56'}
              />
              <path
                d="m4.8 8.2 2 2 4-4.4"
                stroke="#fff"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </li>
        );
      })}
    </ul>
  );
}
