export type SortDirection = 'asc' | 'desc';

export interface SortHeaderProps {
  /** the column's heading */
  label: string;
  /** how the column is sorted now; null when it isn't */
  dir: SortDirection | null;
  /** cycle the sort (none → ascending → descending) */
  onSort: () => void;
}
