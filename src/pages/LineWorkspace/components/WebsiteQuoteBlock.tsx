import { Table } from 'antd';
import { useEffect, useState } from 'react';
import { Chip } from '../../../components/Chips';
import lineService from '../../../services/lines';
import { WebsiteQuote, WebsiteQuoteItem } from '../../../services/types';
import { fmtDateTime, inr } from '../../../utils/format';

const PROGRESS: Record<string, { label: string; tone: 'green' | 'red' | 'amber' }> = {
  PAID: { label: 'Paid', tone: 'green' },
  PAYMENT_FAILED: { label: 'Payment failed', tone: 'red' },
  LINK_MADE: { label: 'KYC passed · payment link made', tone: 'amber' },
};

/** The customer's latest BK quote as the website showed it, read from BK each time (BimaSetu keeps none). */
export function useWebsiteQuote(lineId: number, stage: number, skip?: boolean) {
  const [data, setData] = useState<WebsiteQuote | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    if (skip) {
      setData(null);
      return;
    }
    lineService
      .websiteQuote(lineId)
      .then((r) => live && setData(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [lineId, stage, skip]);
  return { data, failed };
}

/** How far the customer went with an insurer on the website, and whether it is the one they chose. */
export function WebsiteProgress({ item }: { item?: WebsiteQuoteItem | null }) {
  if (!item || (!item.progress && !item.selected)) return <span className="text-neutral-400">-</span>;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {item.selected && <Chip tone="violet">Customer's choice</Chip>}
      {item.progress && <Chip tone={PROGRESS[item.progress].tone}>{PROGRESS[item.progress].label}</Chip>}
      {item.progressAt && <span className="text-xs text-neutral-500">{fmtDateTime(item.progressAt)}</span>}
    </span>
  );
}

/**
 * Only when BimaSetu has no quotes of its own (bought on BK's website): every insurer BK priced for the customer
 * (premium, 18% GST, total) and how far they went with each. Otherwise the website's progress is a column of the one
 * quote table.
 */
export default function WebsiteQuoteBlock({ data, failed }: { data: WebsiteQuote | null; failed: boolean }) {
  if (failed) {
    return <div className="mb-4 text-sm text-neutral-500">The website's quote could not be read from BK just now.</div>;
  }
  if (!data?.quote || !data.items.length) return null;
  return (
    <div className="mb-6">
      <h3 className="mb-1 text-sm-sb text-neutral-900">Quotes on the Website</h3>
      <div className="mb-2 text-xs text-neutral-500">
        What the customer saw on BK's website · read from BK{data.quote.at ? ` · priced ${fmtDateTime(data.quote.at)}` : ''}
      </div>
      <Table<WebsiteQuoteItem>
        className="line-table-wrap"
        size="small"
        rowKey="quoteItemUuid"
        pagination={false}
        dataSource={data.items}
        columns={[
          { title: 'Insurer', dataIndex: 'insurerName' },
          { title: 'Premium (excl. GST)', render: (_, i) => (i.premium ? inr(i.premium) : 'No price') },
          { title: 'GST 18%', render: (_, i) => (i.gst ? inr(i.gst) : '-') },
          { title: 'Total', render: (_, i) => (i.total ? <b>{inr(i.total)}</b> : '-') },
          { title: 'On the website', render: (_, i) => <WebsiteProgress item={i} /> },
        ]}
      />
    </div>
  );
}
