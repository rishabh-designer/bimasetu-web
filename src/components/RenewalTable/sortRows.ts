import type { RenewalRow } from '../../services/renewals';

export type SortKey = 'account' | 'due' | 'stage';
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

const COMPARE: Record<SortKey, (a: RenewalRow, b: RenewalRow) => number> = {
  account: (a, b) => a.accountName.localeCompare(b.accountName),
  // ISO dates sort as text; a row with no date goes last
  due: (a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'),
  stage: (a, b) => a.stage - b.stage,
};

/** The rows in the order the header asks for; with no sort, as the server sent them. */
export function sortRows(rows: RenewalRow[], sort: SortState | null) {
  if (!sort) return rows;
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => COMPARE[sort.key](a, b) * sign);
}

/** none → ascending → descending → none */
export function nextSort(
  current: SortState | null,
  key: SortKey,
): SortState | null {
  if (current?.key !== key) return { key, dir: 'asc' };
  return current.dir === 'asc' ? { key, dir: 'desc' } : null;
}
