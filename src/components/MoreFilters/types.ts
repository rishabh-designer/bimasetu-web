import type { ReactNode } from 'react';

export interface FilterButtonProps {
  /** how many of the drawer's filters are set; shown after the label */
  count: number;
  onClick: () => void;
}

export interface MoreFiltersDrawerProps {
  open: boolean;
  onClose: () => void;
  /** how many filters are set; Clear all shows only when there are some */
  count: number;
  onClear: () => void;
  children: ReactNode;
}

export interface FilterFieldProps {
  label: string;
  children: ReactNode;
}
