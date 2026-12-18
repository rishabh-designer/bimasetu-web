import type { ReactNode } from 'react';

/** one titled block of the gallery, on a white panel */
export function GallerySection({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border-hairline border-solid border-side-card bg-neutral-0 p-6">
      <header className="flex flex-col gap-1">
        <h2 className="m-0 text-lg font-semibold leading-tight text-side-ink">
          {title}
        </h2>
        {note && <p className="m-0 text-sm text-side-muted">{note}</p>}
      </header>
      {children}
    </section>
  );
}

/** a labelled row: the name on the left, its buttons laid out to the right */
export function GalleryRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[160px_1fr] items-center gap-6 border-0 border-t border-solid border-side-card pt-4 first-of-type:border-t-0 first-of-type:pt-0">
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-side-ink">{label}</span>
        {hint && <span className="text-xs text-side-muted">{hint}</span>}
      </div>
      <div className="flex flex-wrap items-end gap-6">{children}</div>
    </div>
  );
}

/** a button with a caption under it */
export function GalleryCell({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <figure className="m-0 flex flex-col items-start gap-2">
      {children}
      <figcaption className="text-xs text-side-faint">{caption}</figcaption>
    </figure>
  );
}
