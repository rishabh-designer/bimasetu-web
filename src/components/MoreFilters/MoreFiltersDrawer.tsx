import { Drawer } from 'antd';
import { X } from 'lucide-react';
import Button from '../Button';
import type { FilterFieldProps, MoreFiltersDrawerProps } from './types';

/**
 * More filters, as a panel that slides in from the right. Filters apply as they're picked; Clear all empties
 * them, Done closes the panel.
 *
 * Usage: <MoreFiltersDrawer open={o} onClose={close} count={n} onClear={clear}><FilterField label="State">…
 */
export function MoreFiltersDrawer({
  open,
  onClose,
  count,
  onClear,
  children,
}: MoreFiltersDrawerProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="right"
      width={400}
      title="More filters"
      closeIcon={<X aria-hidden className="size-3" />}
      classNames={{ body: 'flex flex-col gap-5' }}
      footer={
        <div className="flex items-center justify-between gap-3">
          {count ? (
            <Button variant="ghost" size="sm" onClick={onClear}>
              Clear all
            </Button>
          ) : (
            <span />
          )}
          <Button size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      {children}
    </Drawer>
  );
}

/** A labelled filter in the drawer: the label over its dropdown. */
export function FilterField({ label, children }: FilterFieldProps) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium leading-none text-side-ink">
        {label}
      </span>
      {children}
    </label>
  );
}
