import styles from './Stepper.module.css';
import type { StepState } from './types';

/**
 * StepGlyph: the mark at the start of a step pill (BimaNetra's StepPill). A tick in a green ring when the
 * step is done; a dot in a ring otherwise, purple on the current step and grey ahead of it. CSS sizes it
 * from --stepper-glyph-size (12px); the SVG sizes below are only fallbacks. Renders inside <Stepper>,
 * which declares the --stepper-* properties.
 * Usage: <StepGlyph state="current" />
 */
export interface StepGlyphProps {
  state: StepState;
}

export default function StepGlyph({ state }: StepGlyphProps) {
  if (state === 'done')
    return (
      <span className={styles.ring}>
        <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M0 5a5 5 0 1 1 10 0A5 5 0 0 1 0 5Zm7.4-1.24a.34.34 0 0 0-.48-.48L4.2 6 3.08 4.87a.34.34 0 1 0-.48.48l1.36 1.37c.13.13.35.13.48 0L7.4 3.76Z"
            fill="currentColor"
          />
        </svg>
      </span>
    );
  return (
    <svg
      viewBox="0 0 12 12"
      width="12"
      height="12"
      aria-hidden
      className={styles.dot}
      data-state={state}
    >
      <rect
        x="0.27"
        y="0.27"
        width="11.47"
        height="11.47"
        rx="5.73"
        fill="none"
        strokeWidth="0.53"
      />
      <circle cx="6" cy="6" r="5" />
    </svg>
  );
}
