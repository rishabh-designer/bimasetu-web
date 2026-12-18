import clsx from 'clsx';
import { useRef, useState, type KeyboardEvent } from 'react';
import type { HomeTabsProps } from './types';

/** Figma 1772:70712: Home's sections under one right-aligned tab bar. The picked tab gets a violet wash, violet
    text and a 2px violet underline; the rest are grey. Arrow keys, Home and End move between tabs.

    <HomeTabs tabs={[{ key: 'tasks', label: 'Tasks', alert: true, panel: <TaskList ... /> }]} />
    A list page's primary split, kept by the page and sharing one panel:
    <HomeTabs align="left" value={pill} onChange={setPill} tabs={[{ key: 'SELLING', label: 'Selling(4)' }]}>…</HomeTabs> */
export default function HomeTabs({
  tabs,
  value,
  onChange,
  align = 'right',
  children,
}: HomeTabsProps) {
  const [own, setOwn] = useState(tabs[0]?.key);
  const picked = value ?? own;
  const setPicked = (key: string) => {
    setOwn(key);
    onChange?.(key);
  };
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const current = tabs.find((t) => t.key === picked) ?? tabs[0];
  if (!current) return null;

  const moveFocus = (e: KeyboardEvent, i: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % tabs.length
        : e.key === 'ArrowLeft'
          ? (i + last) % tabs.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    setPicked(tabs[next].key);
    refs.current[tabs[next].key]?.focus();
  };

  return (
    <section className="mt-2">
      <div className="px-6">
        <div
          role="tablist"
          className={clsx(
            'flex min-h-10 items-end gap-1 border-0 border-b border-solid border-[#ECECF1]',
            align === 'right' ? 'justify-end' : 'justify-start',
          )}
        >
          {tabs.map((t, i) => {
            const on = t.key === current.key;
            return (
              <button
                key={t.key}
                ref={(el) => (refs.current[t.key] = el)}
                type="button"
                role="tab"
                id={`home-tab-${t.key}`}
                aria-selected={on}
                aria-controls={`home-panel-${t.key}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setPicked(t.key)}
                onKeyDown={(e) => moveFocus(e, i)}
                className={clsx(
                  'focus-ring relative flex min-h-10 cursor-pointer items-center justify-end rounded-t-[12px] border-0 px-2 text-center text-sm font-medium leading-tight transition-colors motion-reduce:transition-none',
                  on
                    ? 'bg-side-cta/8 text-side-cta'
                    : 'bg-transparent text-side-muted hover:text-side-ink',
                )}
              >
                {t.label}
                {t.alert && (
                  <span
                    aria-label="needs attention"
                    className="absolute right-1.5 top-2 size-1.5 rounded-full bg-[#F10000]"
                  />
                )}
                {on && (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 bottom-[-1px] h-0.5 bg-side-cta"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div
        role="tabpanel"
        id={`home-panel-${current.key}`}
        aria-labelledby={`home-tab-${current.key}`}
      >
        {current.panel ?? children}
      </div>
    </section>
  );
}
