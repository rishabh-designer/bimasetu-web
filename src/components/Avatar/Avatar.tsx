/**
 * A person's initials on orange, set in the display italic: Setu's stand-in for a profile photo.
 * It is decoration beside the name, so screen readers skip it.
 *
 * Usage:
 *   <Avatar name="Aditya Verma" />            // 24px, the sidebar's user row
 *   <Avatar name="Aditya Verma" size="sm" />  // 16px, inside a chip
 *   <Avatar name="Aditya Verma" size="lg" />  // 38px, beside Home's greeting (as BimaEndorse's)
 */
import clsx from 'clsx';
import type { AvatarProps, AvatarSize } from './types';

const SIZES: Record<AvatarSize, string> = {
  sm: 'h-4 w-4 rounded-full text-xxs',
  md: 'h-6 w-6 rounded-full text-base',
  lg: 'size-[38px] rounded-full text-[1.375rem]',
};

/** "Aditya Verma" → "AV" */
export const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={clsx(
        'grid shrink-0 place-items-center bg-orange font-display italic leading-none text-neutral-0',
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
