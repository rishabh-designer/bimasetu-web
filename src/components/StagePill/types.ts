import type { ReactNode } from 'react';

export interface StagePillProps {
  /** the stage number, 1-15 (masters bootstrap); unknown or missing reads grey */
  stage?: number | null;
  /** a closed line's result: won reads green, lost red, whatever the stage */
  outcome?: 'won' | 'lost';
  className?: string;
  /** the stage's name, as the server sends it */
  children: ReactNode;
}
