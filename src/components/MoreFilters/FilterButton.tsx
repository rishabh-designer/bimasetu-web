import { SlidersHorizontal } from 'lucide-react';
import type { FilterButtonProps } from './types';

/**
 * "More filters", drawn like a filter dropdown beside it (BimaNetra's field: a faint violet wash, a violet
 * hairline underline, 14px violet text), with the count of filters set.
 *
 * Usage: <FilterButton count={2} onClick={() => setOpen(true)} />
 */
export function FilterButton({ count, onClick }: FilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="focus-ring inline-flex h-10 cursor-pointer items-center gap-2 border-0 border-b-hairline border-solid border-side-cta bg-side-cta/2 px-3 text-sm font-medium leading-none text-side-cta transition-colors hover:bg-side-track motion-reduce:transition-none"
    >
      More filters{count ? `(${count})` : ''}
      <SlidersHorizontal aria-hidden size={14} className="text-side-faint" />
    </button>
  );
}
