import clsx from 'clsx';
import { useLayoutEffect, useRef } from 'react';
import type { QueueNavItem } from './types';

/**
 * QueueNavList: the drop-down list QueueNav opens. Each item's label with its note beside it, the current
 * one in bold purple. It opens scrolled to the current item, with focus on it. A click outside lands on
 * its backdrop and calls onClose; QueueNav closes it on Escape or when focus leaves.
 * Usage: <QueueNavList items={items} currentId={2} onSelect={pick} onClose={close} />
 */
export interface QueueNavListProps {
  items: QueueNavItem[];
  currentId: QueueNavItem['id'];
  onSelect: (id: QueueNavItem['id']) => void;
  /** a click outside the list */
  onClose: () => void;
  /** for the opening button's aria-controls */
  id?: string;
}

export default function QueueNavList({
  items,
  currentId,
  onSelect,
  onClose,
  id,
}: QueueNavListProps) {
  const list = useRef<HTMLUListElement>(null);
  const current = useRef<HTMLButtonElement>(null);

  // open with the current item in the middle of the list, and focused
  useLayoutEffect(() => {
    const box = list.current;
    const row = current.current;
    if (!box || !row) return;
    box.scrollTop = row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2;
    row.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <div className="fixed inset-0 z-10" aria-hidden onClick={onClose} />
      {/* role="list": Safari stops announcing a list once its bullets are styled away */}
      <ul
        ref={list}
        id={id}
        role="list"
        className="absolute right-0 top-full z-20 mt-1 max-h-72 w-60 overflow-y-auto rounded-xl border-hairline border-solid border-side-card bg-neutral-0 py-1 shadow-panel"
      >
        {items.map((item) => {
          const isCurrent = item.id === currentId;
          return (
            <li key={item.id}>
              <button
                ref={isCurrent ? current : undefined}
                type="button"
                aria-current={isCurrent ? 'true' : undefined}
                onClick={() => onSelect(item.id)}
                className={clsx(
                  'focus-ring-inset flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-3 py-2 text-left text-xs hover:bg-side-canvas',
                  isCurrent
                    ? 'font-semibold text-side-cta'
                    : 'font-medium text-side-ink',
                )}
              >
                <span className="shrink-0">{item.label}</span>
                {item.note && (
                  <span className="truncate text-xxs text-side-faint">
                    {item.note}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
