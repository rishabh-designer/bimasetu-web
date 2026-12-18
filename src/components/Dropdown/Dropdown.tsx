/**
 * Setu's dropdown: BimaNetra's quotes-page Sorting / Filtering field (Figma 658:50287). An underlined field
 * that always reads filled (a faint violet wash, violet underline and text); hover deepens the wash. Its
 * chevron turns over while the list is open. Keyboard: ↑/↓ open and move, Enter/Space pick, Esc/Tab close
 * (Esc never closes a modal behind it); a press outside closes it.
 *
 * Usage:
 *   <Dropdown aria-label="Month" options={months} value={month} onChange={setMonth} />
 *   <Dropdown aria-label="Sort quotes" label="Sorting by {option}" icon={<SortIcon />} … />
 */
import clsx from 'clsx';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Chevron } from '../Chevron';
import { OptionList } from './OptionList';
import type { DropdownProps } from './types';

export function Dropdown<T>({
  options,
  value,
  onChange,
  'aria-label': ariaLabel,
  label,
  icon,
  align = 'left',
  className,
}: DropdownProps<T>) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpenState] = useState(false);
  const [active, setActive] = useState(-1);
  const pickedIndex = options.findIndex((o) => o.value === value);
  const current = options[pickedIndex]?.label ?? '';
  const text = label ? label.replace('{option}', current) : current;

  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (next) setActive(Math.max(0, pickedIndex));
  };
  const pick = (v: T) => {
    onChange(v);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpenState(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') {
      if (open) setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open && options[active]) pick(options[active].value);
      else setOpen(true);
    }
  };

  return (
    <div
      ref={rootRef}
      className={clsx(
        'relative inline-flex border-0 border-b-hairline border-solid border-side-cta bg-side-cta/2 transition-colors duration-150 hover:bg-side-track motion-reduce:transition-none',
        // keyboard focus: the wash deepens and the underline thickens to 1px (drawn inside, nothing shifts)
        'has-[:focus-visible]:bg-side-track has-[:focus-visible]:shadow-[inset_0_-0.5px_0_theme(colors.side.cta)]',
        className,
      )}
    >
      <button
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          open && active >= 0 ? `${listId}-${active}` : undefined
        }
        onClick={() => setOpen(!open)}
        onKeyDown={onKeyDown}
        className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-3 py-2 text-left text-sm font-medium leading-none text-side-cta outline-none"
      >
        <span className="min-w-0 truncate">{text}</span>
        <span className="inline-flex items-center gap-2">
          <Chevron
            size={14}
            className={clsx(
              'text-side-faint transition-transform duration-[250ms] ease-out-quint motion-reduce:transition-none',
              open && 'rotate-180',
            )}
          />
          {icon && (
            <>
              <span aria-hidden className="h-4 w-[0.5px] bg-side-faint" />
              {icon}
            </>
          )}
        </span>
      </button>
      {open && (
        <OptionList
          id={listId}
          options={options}
          value={value}
          active={active}
          align={align}
          onHover={setActive}
          onPick={pick}
        />
      )}
    </div>
  );
}
