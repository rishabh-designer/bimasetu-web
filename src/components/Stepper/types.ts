import type { ReactNode } from 'react';

/** Where a step stands: passed, the one you're on, or not reached yet. */
export type StepState = 'done' | 'current' | 'upcoming';

/** One step in a Stepper row. */
export interface StepItem {
  /** unique within the row */
  key: string | number;
  label: string;
  state: StepState;
  /** shown on hover: e.g. when the step was entered and left */
  tip?: ReactNode;
}
