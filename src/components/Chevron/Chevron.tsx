/**
 * BimaNetra's one chevron glyph: a 16 box, a 1.5 round stroke, in currentColor. Every dropdown uses it (antd's
 * selects draw the same path as a mask in antd-overrides.css). Rotate it in CSS for an open state.
 *
 * Usage: <Chevron size={14} className="text-side-faint" />
 */
import type { ChevronProps } from './types';

export function Chevron({ size = 16, className }: ChevronProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      aria-hidden
      className={className}
    >
      <path
        d="m4 6 4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
