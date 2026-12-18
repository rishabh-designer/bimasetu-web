/**
 * The sort button for a table heading: the label, then a 20px square button with a chevron. The
 * chevron is violet while the column is sorted and flips for descending; the heading reports its
 * sort to screen readers (aria-sort).
 *
 * Usage (inside a role="row" header):
 *   <SortHeader label="Account" dir={sort?.key === 'account' ? sort.dir : null} onSort={() => cycle('account')} />
 */
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import type { SortHeaderProps } from './types';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

export function SortHeader({ label, dir, onSort }: SortHeaderProps) {
  return (
    <span
      role="columnheader"
      aria-sort={dir ? ARIA_SORT[dir] : 'none'}
      className="flex items-center gap-1"
    >
      {label}
      <button
        type="button"
        onClick={onSort}
        aria-label={`Sort by ${label}`}
        className={clsx(
          'focus-ring grid size-5 shrink-0 cursor-pointer place-items-center rounded-[6px] border border-solid border-side-card bg-neutral-0 p-0 transition-colors hover:border-side-focus',
          dir ? 'text-side-cta' : 'text-side-ink',
        )}
      >
        <ChevronDown
          aria-hidden
          size={14}
          className={clsx(
            'transition-transform motion-reduce:transition-none',
            dir === 'desc' && 'rotate-180',
          )}
        />
      </button>
    </span>
  );
}
