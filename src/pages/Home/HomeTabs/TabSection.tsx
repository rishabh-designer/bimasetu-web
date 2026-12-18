import type { TabSectionProps } from './types';

/** Figma 1770:68759: a tab's content. The title on the left, its filters on the right, a hairline, then the list.

    <TabSection title="Upcoming Renewals" controls={<PillSwitch ... />}><RenewalTable ... /></TabSection> */
export default function TabSection({
  title,
  count,
  hint,
  controls,
  children,
}: TabSectionProps) {
  return (
    <div className="flex flex-col gap-3 px-3 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-sm font-semibold leading-5 text-[#171630]">
            {title}
            {count !== undefined && (
              <span className="ml-1.5 font-medium text-side-muted">
                {count}
              </span>
            )}
          </h2>
          {hint && (
            <span className="text-xs font-medium leading-none text-side-muted">
              {hint}
            </span>
          )}
        </div>
        {controls}
      </div>
      <div aria-hidden className="h-px bg-side-card" />
      <div className="pt-2">{children}</div>
    </div>
  );
}
