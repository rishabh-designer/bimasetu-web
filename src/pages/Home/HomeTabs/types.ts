import type { ReactNode } from 'react';

export interface HomeTab {
  key: string;
  label: string;
  /** a small red dot on the tab: something in it is overdue or close */
  alert?: boolean;
  /** what the tab shows; leave it out when every tab shares one panel (the component's children) */
  panel?: ReactNode;
}

export interface HomeTabsProps {
  tabs: HomeTab[];
  /** the picked tab, when the page keeps it (e.g. it filters a list); otherwise the tabs keep their own */
  value?: string;
  onChange?: (key: string) => void;
  /** where the bar sits: Home's is on the right (its default), a list page's on the left */
  align?: 'left' | 'right';
  /** the panel every tab shares, for tabs without their own */
  children?: ReactNode;
}

export interface TabSectionProps {
  title: string;
  /** a count shown after the title, in grey */
  count?: number;
  /** a line under the title */
  hint?: string;
  /** filters, on the right of the title */
  controls?: ReactNode;
  children: ReactNode;
}

export interface PillSwitchOption<T extends string> {
  value: T;
  label: string;
}

export interface PillSwitchProps<T extends string> {
  label: string;
  options: PillSwitchOption<T>[];
  value: T;
  onChange: (value: T) => void;
}
