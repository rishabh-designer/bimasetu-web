import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import QueueNavList from './QueueNavList';
import type { QueueNavItem, QueueNavLabels } from './types';

/**
 * QueueNav: BimaEndorse's ticket navigator (TicketNav, Figma 25:831). The current item's label, which opens
 * the whole list, and up/down chevrons that step to the previous or next item, wrapping at the ends.
 * Renders nothing unless the current item is in a list of two or more.
 * Usage:
 *   <QueueNav
 *     items={[{ id: 1, label: 'OP-1', note: 'Acme' }, { id: 2, label: 'OP-2', note: 'Globex' }]}
 *     currentId={1}
 *     itemNoun="opportunity"
 *     onSelect={(id) => navigate(`/opportunities/${id}`)}
 *   />
 */
export interface QueueNavProps {
  /** the list, in the order it was shown */
  items?: QueueNavItem[];
  /** the item on screen */
  currentId?: QueueNavItem['id'];
  /** called with the item to go to */
  onSelect?: (id: QueueNavItem['id']) => void;
  /** what one item is called, for the default screen-reader wording: "Next opportunity, OP-2" */
  itemNoun?: string;
  /** screen-reader wording, replacing the defaults */
  labels?: QueueNavLabels;
}

const CHEVRON_BUTTON =
  'focus-ring flex size-4.5 cursor-pointer items-center justify-center rounded-md border-hairline border-solid border-side-card bg-neutral-0 p-0 text-side-ink-soft hover:bg-side-canvas';

const labelsFor = (noun: string): Required<QueueNavLabels> => ({
  list: (current, position, count) =>
    `${current.label}, ${position} of ${count}. Open the list`,
  previous: (item) => `Previous ${noun}, ${item.label}`,
  next: (item) => `Next ${noun}, ${item.label}`,
});

export default function QueueNav({
  items = [],
  currentId,
  onSelect,
  itemNoun = 'item',
  labels,
}: QueueNavProps) {
  const [open, setOpen] = useState(false);
  // the list belongs to the item it was opened on: leaving that item any other way (search, Back) closes it
  const [openedOn, setOpenedOn] = useState(currentId);
  if (openedOn !== currentId) {
    setOpenedOn(currentId);
    setOpen(false);
  }
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  }, []);

  const index = items.findIndex((item) => item.id === currentId);
  if (index < 0 || items.length < 2) return null;

  const say = { ...labelsFor(itemNoun), ...labels };
  const count = items.length;
  const current = items[index];
  const previous = items[(index - 1 + count) % count];
  const next = items[(index + 1) % count];
  const goTo = (id: QueueNavItem['id']) => {
    setOpen(false);
    onSelect?.(id);
  };

  return (
    <div className="flex items-center gap-1">
      {/* Escape, or focus moving to another control, closes the list; a click outside lands on its backdrop */}
      <div
        className="relative"
        onKeyDown={(e) => {
          if (open && e.key === 'Escape') {
            e.preventDefault();
            close(true);
          }
        }}
        onBlur={(e) => {
          // a click that moves no focus (Safari) has no relatedTarget: the click itself decides
          if (
            open &&
            e.relatedTarget &&
            !e.currentTarget.contains(e.relatedTarget)
          )
            close(false);
        }}
      >
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen((isOpen) => !isOpen)}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={say.list(current, index + 1, count)}
          className="focus-ring cursor-pointer rounded-md border-0 bg-transparent p-1 text-sm font-medium tracking-snug text-side-brand-muted hover:text-side-cta"
        >
          {current.label}
        </button>
        {open && (
          <QueueNavList
            id={listId}
            items={items}
            currentId={current.id}
            onSelect={(id) => {
              // focus goes back to the button before the picked row unmounts, so it isn't lost to the page
              close(true);
              onSelect?.(id);
            }}
            onClose={() => close(false)}
          />
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={say.previous(previous)}
          title={previous.label}
          onClick={() => goTo(previous.id)}
          className={CHEVRON_BUTTON}
        >
          <ChevronUp aria-hidden className="size-3" />
        </button>
        <button
          type="button"
          aria-label={say.next(next)}
          title={next.label}
          onClick={() => goTo(next.id)}
          className={CHEVRON_BUTTON}
        >
          <ChevronDown aria-hidden className="size-3" />
        </button>
      </div>
    </div>
  );
}
