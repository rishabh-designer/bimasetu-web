/**
 * A person in a small hairline chip: avatar, name, and an optional quieter detail.
 * BimaEndorse's login header (Figma 874:83513). Long names truncate.
 *
 * Usage:
 *   <PersonChip name="Aditya Verma" />
 *   <PersonChip name="Aditya Verma" detail="aditya@bimakavach.test" />
 */
import clsx from 'clsx';
import { Avatar } from '../Avatar';
import type { PersonChipProps } from './types';

export function PersonChip({ name, detail, className }: PersonChipProps) {
  return (
    <span
      className={clsx(
        'inline-flex min-w-0 items-center gap-1.5 rounded-lg border-hairline border-side-card bg-neutral-0 p-1.5',
        className,
      )}
    >
      <Avatar name={name} size="sm" />
      <span className="flex min-w-0 items-center gap-1 font-medium">
        <span className="truncate text-sm leading-none text-side-ink">
          {name}
        </span>
        {detail && (
          <span className="truncate text-xs leading-none text-side-muted">
            {detail}
          </span>
        )}
      </span>
    </span>
  );
}
