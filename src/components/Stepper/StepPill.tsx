import { Tooltip } from 'antd';
import type { ReactNode } from 'react';
import StepGlyph from './StepGlyph';
import styles from './Stepper.module.css';
import type { StepState } from './types';

/**
 * StepPill: one step of a Stepper, a pill (glyph and label) over a thin bar that is green when the step is
 * done and part-filled on the current one. Hover shows the tip; screen readers read it with the step.
 * Renders inside <Stepper>, which declares the --stepper-* properties.
 * Usage: <StepPill state="done" label="Consultation" tip="entered 3 Dec · left 5 Dec" />
 */
export interface StepPillProps {
  state: StepState;
  label: string;
  tip?: ReactNode;
}

export default function StepPill({ state, label, tip }: StepPillProps) {
  return (
    <li
      className={styles.step}
      aria-current={state === 'current' ? 'step' : undefined}
    >
      <Tooltip title={tip}>
        <span className={styles.pill} data-state={state}>
          <StepGlyph state={state} />
          <span className={styles.label}>{label}</span>
        </span>
      </Tooltip>
      {/* the tooltip's text only exists while it's open, so screen readers get a copy */}
      {tip && <span className="sr-only">{tip}</span>}
      <span className={styles.bar} aria-hidden>
        <span className={styles.fill} data-state={state} />
      </span>
    </li>
  );
}
