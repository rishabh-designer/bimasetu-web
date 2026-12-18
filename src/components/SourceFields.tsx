import { Fragment } from 'react';
import { SourceFields as Fields } from '../services/types';

/** Google's {device} values. */
const DEVICE: Record<string, string> = {
  m: 'Mobile',
  t: 'Tablet',
  c: 'Computer',
};

/**
 * The six UTM attribution fields of an account or an opportunity (developer guide "BimaSetu UTM attribution rules").
 * Written when the record is created and never changed afterwards.
 */
export default function SourceFields({
  value,
  empty = '-',
}: {
  value?: Fields | null;
  empty?: string;
}) {
  if (!value) {
    return <>{empty}</>;
  }
  const device = value.device
    ? DEVICE[value.device.toLowerCase()] || value.device
    : null;
  const rows: [string, string | null][] = [
    ['Source', value.source],
    ['Medium', value.medium],
    ['Campaign', value.campaign],
    ['Term', value.term],
    ['Content', value.content],
    ['Device', device],
  ];
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
      {rows.map(([label, v]) => (
        <Fragment key={label}>
          <span className="text-neutral-500">{label}</span>
          <span className="break-all">{v || '-'}</span>
        </Fragment>
      ))}
    </div>
  );
}
