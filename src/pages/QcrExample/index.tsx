/**
 * Dev-only example reports: /placement/qcr-example-{CODE}-{1..5}, and the list of all of them at
 * /placement/qcr-examples. See QCR-HANDOFF.md.
 */
import { Alert, Result, Spin } from 'antd';
import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import rfqService, { BimasetuProduct } from '../../services/rfq';
import NotFoundPage from '../NotFound';
import { buildReport } from './buildReport';
import {
  MAX_QUOTES,
  PRODUCT_CODES,
  examplePath,
  parseExample,
} from './catalog';
import IndexList from './IndexList';
import { loadSources } from './loadSources';
import ReportView from './ReportView';
import { Report } from './types';

let productsOnce: Promise<BimasetuProduct[]> | null = null;
const loadProducts = () => {
  productsOnce ??= rfqService
    .overview()
    .then((o) =>
      o.bimasetuProducts
        .filter((p) => PRODUCT_CODES[p.id])
        .map((p) => ({ ...p, name: p.name.trim() })),
    );
  productsOnce.catch(() => (productsOnce = null));
  return productsOnce;
};

function Switcher({
  productId,
  quotes,
}: {
  productId: number;
  quotes: number;
}) {
  return (
    <nav
      className="flex flex-wrap items-center gap-2"
      aria-label="Number of quotes"
    >
      {Array.from({ length: MAX_QUOTES }, (_, i) => i + 1).map((n) => (
        <Link
          key={n}
          to={examplePath(productId, n)}
          aria-current={n === quotes ? 'page' : undefined}
          className={clsx(
            'focus-ring rounded-md border px-3 py-1 text-sm',
            n === quotes
              ? 'border-side-cta bg-side-cta text-neutral-0'
              : 'border-side-card',
          )}
        >
          {n} {n === 1 ? 'quote' : 'quotes'}
        </Link>
      ))}
      <Link
        to="/placement/qcr-examples"
        className="focus-ring ml-2 text-sm underline"
      >
        All examples
      </Link>
    </nav>
  );
}

function Example({ productId, quotes }: { productId: number; quotes: number }) {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setReport(null);
    setFailed(null);
    Promise.all([loadProducts(), loadSources(productId)])
      .then(([products, sources]) => {
        const name =
          products.find((p) => p.id === productId)?.name ??
          PRODUCT_CODES[productId];
        if (live) setReport(buildReport(productId, name, quotes, sources));
      })
      .catch(
        (e) => live && setFailed(e?.message ?? 'Could not load this example'),
      );
    return () => {
      live = false;
    };
  }, [productId, quotes]);

  return (
    <div className="flex flex-col gap-3 p-4">
      <Switcher productId={productId} quotes={quotes} />
      {failed && <Result status="warning" title={failed} />}
      {!failed && !report && (
        <div className="flex justify-center py-24">
          <Spin />
        </div>
      )}
      {report && (
        <>
          <Alert type="info" showIcon message={report.notes.join(' ')} />
          <ReportView key={`${productId}-${quotes}`} report={report} />
        </>
      )}
    </div>
  );
}

export default function QcrExample() {
  const { qcrExample = '' } = useParams();
  if (qcrExample === 'qcr-examples') return <IndexList load={loadProducts} />;
  const parsed = parseExample(qcrExample);
  return parsed ? <Example {...parsed} /> : <NotFoundPage />;
}
