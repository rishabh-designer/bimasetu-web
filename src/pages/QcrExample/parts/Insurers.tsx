/** Insurer logos, and the row of insurer columns above the comparison table. */
import clsx from 'clsx';
import { findInsurerLogo } from '../../../utils/insurerLogo';
import { amount, ddmmyyyy, rupees } from '../format';
import styles from '../report.module.css';
import { QuoteColumn } from '../types';

export const Logo = ({ name }: { name: string | null }) => {
  const src = findInsurerLogo(name);
  return (
    <span className={styles.logo}>
      {src ? <img src={src} alt="" /> : <i>{name ? name[0] : '?'}</i>}
    </span>
  );
};

export const Cover = ({
  column,
  top,
}: {
  column: QuoteColumn;
  top: number | null;
}) => {
  if (!column.cover) return <span>Cover -</span>;
  const lower = top !== null && (amount(column.cover) ?? top) < top;
  return (
    <span className={clsx(lower && styles.lower)}>
      Cover {column.cover}
      {lower && ' (lower)'}
    </span>
  );
};

export const Premium = ({ column }: { column: QuoteColumn }) => (
  <span className={styles.money}>
    {rupees(column.premium)}
    {column.total !== null && (
      <span className={styles.gst}>{rupees(column.total)} incl. GST</span>
    )}
  </span>
);

/** `columns + 1` equal tracks: the first stays empty, over the table's row labels. */
export const tracks = (columns: number) => ({
  gridTemplateColumns: `repeat(${columns + 1}, minmax(0, 1fr))`,
});

export function InsurerStrip({
  columns,
  top,
}: {
  columns: QuoteColumn[];
  top: number | null;
}) {
  return (
    <div
      className={clsx(styles.grid, styles.strip)}
      style={tracks(columns.length)}
    >
      <div />
      {columns.map((c, i) => (
        <div key={c.insurer ?? i}>
          <Logo name={c.insurer} />
          <strong>{c.insurer ?? `Quote ${i + 1}`}</strong>
          {c.insurer ? (
            <>
              <Premium column={c} />
              <Cover column={c} top={top} />
              <span className={styles.meta}>
                Valid till {ddmmyyyy(c.validUntil)}
              </span>
            </>
          ) : (
            <span className={styles.meta}>Awaiting quote</span>
          )}
        </div>
      ))}
    </div>
  );
}
