import type { ReactNode } from 'react';

export interface DropdownOption<T> {
  label: string;
  value: T;
}

export interface DropdownProps<T> {
  options: DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** what the dropdown picks, read out with the trigger ("Month") */
  'aria-label': string;
  /** trigger text with an {option} slot ("Sorting by {option}"); the picked label alone by default */
  label?: string;
  /** a 16px glyph after the chevron and a hairline (Netra's bars-sort / bars-filter) */
  icon?: ReactNode;
  /** which edge the option list lines up with; left by default */
  align?: 'left' | 'right';
  className?: string;
}

export interface OptionListProps<T> {
  id: string;
  options: DropdownOption<T>[];
  value: T;
  active: number;
  align: 'left' | 'right';
  onHover: (index: number) => void;
  onPick: (value: T) => void;
}
