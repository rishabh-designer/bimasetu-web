/** Every product in every state: a link for each of the 1-5 quote layouts. */
import { Spin } from 'antd';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BimasetuProduct } from '../../services/rfq';
import { productIcon } from './assets';
import { MAX_QUOTES, examplePath } from './catalog';

export default function IndexList({
  load,
}: {
  load: () => Promise<BimasetuProduct[]>;
}) {
  const [products, setProducts] = useState<BimasetuProduct[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    load().then(setProducts, () => setFailed(true));
  }, [load]);

  if (failed)
    return (
      <p className="p-4">Could not load the products. Reload to try again.</p>
    );
  if (!products)
    return (
      <div className="flex justify-center py-24">
        <Spin />
      </div>
    );

  const sorted = [...products].sort(
    (a, b) =>
      a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );
  const counts = Array.from({ length: MAX_QUOTES }, (_, i) => i + 1);
  return (
    <div className="p-4">
      <h1 className="text-xl font-semibold">QCR Examples</h1>
      <p className="mb-3 text-sm text-side-muted">
        {sorted.length} products, {sorted.length * MAX_QUOTES} reports. Data
        comes from Setu dev.
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-side-muted">
            <th className="py-2">Product</th>
            <th>Category</th>
            {counts.map((n) => (
              <th key={n}>
                {n} {n === 1 ? 'quote' : 'quotes'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.id} className="border-t border-side-card">
              <td className="py-1.5">
                <span className="flex items-center gap-2">
                  <img
                    src={productIcon(p.id)}
                    alt=""
                    className="size-8 object-contain"
                  />
                  {p.name}
                </span>
              </td>
              <td>{p.category}</td>
              {counts.map((n) => (
                <td key={n}>
                  <Link
                    className="focus-ring text-side-cta underline"
                    to={examplePath(p.id, n)}
                  >
                    Open
                  </Link>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
