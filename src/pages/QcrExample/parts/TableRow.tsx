import clsx from 'clsx';
import styles from '../report.module.css';
import { Row } from '../types';

/** One row of the table. A single quote gives the wording two thirds, as the design does. */
export default function TableRow({ row }: { row: Row }) {
  const columns =
    row.values.length === 1
      ? 'minmax(0, 2fr) minmax(0, 1fr)'
      : `repeat(${row.values.length + 1}, minmax(0, 1fr))`;
  return (
    <div
      className={clsx(
        styles.grid,
        row.continued && styles.continued,
        row.continues && styles.continues,
        row.compact && styles.compact,
      )}
      style={{ gridTemplateColumns: columns }}
    >
      <div className={styles.cell}>{row.label}</div>
      {row.values.map((value, i) => (
        <div
          className={clsx(
            styles.cell,
            value === 'Not specified' && styles.unspecified,
          )}
          key={i}
        >
          {value}
        </div>
      ))}
    </div>
  );
}
