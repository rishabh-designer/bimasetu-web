import type { RefreshCwIcon } from '@animateicons/react/lucide';

export interface ScoreTileProps {
  label: string;
  value: string;
  hint: string;
  /** 0-100: a thin bar beside the value; leave out for no bar */
  bar?: number | null;
  /** fades in on the right on hover or focus */
  icon: typeof RefreshCwIcon;
  /** what opening the tile does */
  onOpen: () => void;
}
