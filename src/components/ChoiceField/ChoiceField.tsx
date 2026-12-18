/**
 * A two-way question as BimaNetra asks it (its SegmentedField): two equal pills, each with a status
 * roundel. Hover outlines a pill in violet; the picked one turns lavender with a green tick. Give the
 * options notes and they become option cards, each saying what it means (Netra's "Do you need
 * medical expenses coverage?"). A radio group: arrow keys move and pick.
 *
 * Usage:
 *   <ChoiceField aria-label="Sole proprietor?" options={[{ label: 'Yes', value: true }, { label: 'No', value: false }]} />
 *   <ChoiceField options={[{ label: 'Fresh', value: 'FRESH', note: 'Buying this cover for the first time' }, …]} />
 * Inside an antd Form.Item it takes value and onChange from the form.
 */
import { useRef, type KeyboardEvent } from 'react';
import clsx from 'clsx';
import { CheckRoundel, EmptyRoundel } from './Roundels';
import type { ChoiceFieldProps } from './types';

const NEXT: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

const COLS_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

export function ChoiceField<T>({
  options,
  value,
  onChange,
  id,
  'aria-label': ariaLabel,
  cols = 2,
}: ChoiceFieldProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const picked = options.findIndex((o) => o.value === value);
  const carded = options.some((o) => o.note);

  const move = (e: KeyboardEvent, i: number) => {
    const step = NEXT[e.key];
    if (!step) return;
    e.preventDefault();
    const to = (i + step + options.length) % options.length;
    onChange?.(options[to].value);
    refs.current[to]?.focus();
  };

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`grid ${COLS_CLASS[cols] ?? 'grid-cols-2'} gap-3`}
    >
      {options.map((o, i) => {
        const on = i === picked;
        return (
          <button
            key={o.label}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={on}
            // one stop in the tab order: the picked option, else the first
            tabIndex={on || (picked < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange?.(o.value)}
            onKeyDown={(e) => move(e, i)}
            className={clsx(
              'group squircle focus-ring flex justify-between gap-2 border-hairline px-3 py-2 text-left text-base font-medium transition-colors duration-200 [--r-flat:16px] [--r:24px] motion-reduce:transition-none',
              carded ? 'items-start' : 'items-center',
              on
                ? 'border-side-focus bg-side-track text-side-ink'
                : 'border-side-faint/56 bg-side-cta/2 text-side-faint hover:border-side-cta hover:text-side-ink',
            )}
          >
            {o.note ? (
              <span className="flex min-w-0 flex-col gap-1">
                <span>{o.label}</span>
                <span className="text-xs leading-[1.3] text-side-faint">
                  {o.note}
                </span>
              </span>
            ) : (
              <span>{o.label}</span>
            )}
            {on ? <CheckRoundel /> : <EmptyRoundel />}
          </button>
        );
      })}
    </div>
  );
}
