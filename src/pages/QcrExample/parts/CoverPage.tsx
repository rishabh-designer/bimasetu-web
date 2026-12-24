/** The top of page 1: banner, "Quote Details", "Your Details". */
import clsx from 'clsx';
import { brand, productIcon } from '../assets';
import { highlights } from '../buildReport';
import { ddmmyyyy } from '../format';
import styles from '../report.module.css';
import { Report } from '../types';
import { Cover, Logo, Premium } from './Insurers';

function Banner({ report }: { report: Report }) {
  const single = report.columns.length === 1;
  return (
    <div className={styles.banner}>
      <img
        className={styles.bannerIcon}
        src={productIcon(report.productId)}
        alt=""
      />
      <div
        className={clsx(
          styles.company,
          report.company.length > 34 && styles.companyLong,
        )}
      >
        {report.company}
      </div>
      <div className={styles.titleBlock}>
        {single ? 'Quotation for:' : 'Quote Comparison Report for:'}
        <div className={styles.product}>{report.productName}</div>
      </div>
    </div>
  );
}

function QuoteDetails({ report }: { report: Report }) {
  const { firstExpiry, topCover } = highlights(report.columns);
  const single = report.columns.length === 1;
  return (
    <div className={styles.quotes}>
      {firstExpiry && (
        <span className={styles.pill}>
          {single ? 'Valid till' : 'First quote expires'}{' '}
          <b>{ddmmyyyy(firstExpiry)}</b>
        </span>
      )}
      <h2>Quote Details</h2>
      <hr className={styles.rule} />
      {report.columns.map((c, i) => (
        <div className={styles.quoteRow} key={c.insurer ?? i}>
          <Logo name={c.insurer} />
          {single ? (
            <div className={styles.partner}>
              <div className={styles.label}>Insurance Partner</div>
              {c.insurer ?? 'Awaiting quote'}
            </div>
          ) : (
            <>
              <div className={styles.meta}>
                <strong style={{ color: 'var(--ink)' }}>
                  {c.insurer ?? `Quote ${i + 1}`}
                </strong>
                {c.insurer ? (
                  <>
                    <Cover column={c} top={topCover} />
                    <br />
                    Valid till {ddmmyyyy(c.validUntil)}
                  </>
                ) : (
                  'Awaiting quote'
                )}
              </div>
              <div>
                <div className={styles.label}>Premium</div>
                <Premium column={c} />
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function YourDetails({ report }: { report: Report }) {
  return (
    <div className={styles.details}>
      <img className={styles.art} src={brand['card-art']} alt="" />
      <h2>Your Details</h2>
      <hr className={styles.rule} />
      {report.details.length ? (
        <dl
          className={clsx(
            styles.fields,
            report.columns.length === 1 && styles.oneColumn,
          )}
        >
          {report.details.map((d) => (
            <div key={d.label}>
              <dt>{d.label}</dt>
              <dd title={d.value}>{d.value}</dd>
              {d.note && <dd className={styles.inclGst}>{d.note}</dd>}
            </div>
          ))}
        </dl>
      ) : (
        <div className={styles.label}>
          No customer answers on Setu for this product yet.
        </div>
      )}
    </div>
  );
}

export default function CoverPage({ report }: { report: Report }) {
  return (
    <>
      <Banner report={report} />
      <div className={styles.cards}>
        <QuoteDetails report={report} />
        <YourDetails report={report} />
      </div>
    </>
  );
}
