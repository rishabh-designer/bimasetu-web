import clsx from 'clsx';
import type { PillSwitchProps } from './types';

/** Figma 1772:70846: a filter as a row of pills in a rounded white tray; the picked pill is solid violet.

    <PillSwitch label="Due in" options={[{ value: 'b1', label: '8-30 days(15)' }]} value={b} onChange={setB} /> */
export default function PillSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
}: PillSwitchProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-full border border-solid border-[#D6DAE4] bg-neutral-0 p-[3px]"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={clsx(
              'focus-ring cursor-pointer whitespace-nowrap rounded-full border-[0.5px] border-solid px-3 py-2 text-sm font-medium leading-4 transition-colors motion-reduce:transition-none',
              on
                ? 'border-side-cta bg-side-cta text-neutral-0'
                : 'border-transparent bg-neutral-0 text-side-muted hover:text-side-ink',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
