import type { ReactNode } from 'react';

/** BimaEndorse's indicator tones (IND in its prototype), plus the outline looks of the Waiting On pill.
    tint: a soft fill with dark text (status) · outline: white with the label in the tone (who's up next) */
export type IndicatorTone =
  | 'error'
  | 'caution'
  | 'info'
  | 'success'
  | 'neutral'
  | 'muted'
  | 'brand'
  | 'orange'
  | 'brand-outline'
  | 'caution-outline'
  | 'orange-outline';

export interface IndicatorProps {
  tone?: IndicatorTone;
  /** a 4px dot before the label, in the tone's colour */
  dot?: boolean;
  /** Endorse's status pill: the dot, fill and line carry the tone, the label stays ink (used for Stage) */
  inkLabel?: boolean;
  /** md: a 14px label (default) · sm: 12px (the renewal tables' Status pills) */
  size?: 'sm' | 'md';
  /** the full reason, shown on hover */
  title?: string;
  className?: string;
  children: ReactNode;
}
