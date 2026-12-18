import type { UserShieldIconHandle } from '@animateicons/react/lucide';
import { useRef } from 'react';
import type { TileItem, TilesProps } from './types';

/** Figma 1769:65871: a section heading over a grid of tiles (no card around them).
    A tile lights up on hover or keyboard focus: purple title, muted-purple description, soft glow,
    and its icon fades in on the right (a 64px slot, centred; the text stops short of it).
    Disabled tiles show no icon and keep their full width.

    <Tiles title="Operational Views" items={views} onOpen={navigate} grid="lg:grid-cols-5" /> */
export default function Tiles({ title, items, onOpen, grid }: TilesProps) {
  return (
    <section className="flex flex-col gap-3 py-6">
      <h2 className="m-0 text-lg font-semibold leading-[24.8px] text-[#171630]">
        {title}
      </h2>
      <div className={`stagger grid gap-3 ${grid}`}>
        {items.map((t) => (
          <Tile key={t.label} item={t} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

function Tile({
  item: { label, desc, path, disabled, icon: Icon },
  onOpen,
}: {
  item: TileItem;
  onOpen: (path: string) => void;
}) {
  const anim = useRef<UserShieldIconHandle>(null);
  // a disabled tile never lights up, so it keeps its full width for text
  const showIcon = Icon && !disabled;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onOpen(path)}
      onMouseEnter={() => anim.current?.startAnimation()}
      onMouseLeave={() => anim.current?.stopAnimation()}
      className={`group relative flex cursor-pointer flex-col items-start gap-2 overflow-hidden rounded-2xl border-[0.5px] border-solid border-side-card bg-neutral-0 p-4 text-left transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:shadow-glow-lg focus-visible:border-neutral-0 focus-visible:shadow-glow-lg focus-visible:outline-none disabled:cursor-not-allowed disabled:border-[#a9acb18f] disabled:bg-[#a9acb13d] disabled:opacity-50 disabled:shadow-none ${showIcon ? 'pr-20' : ''}`}
    >
      <span className="text-sm font-semibold leading-none text-side-ink transition-colors group-hover:text-side-cta group-focus-visible:text-side-cta group-disabled:text-side-muted">
        {label}
      </span>
      <span className="text-[12px] font-medium leading-[1.2] text-side-muted transition-colors group-hover:text-side-brand-muted group-focus-visible:text-side-brand-muted group-disabled:text-side-muted">
        {desc}
      </span>
      {showIcon && (
        <span
          aria-hidden
          className="absolute right-4 top-1/2 grid size-16 -translate-y-1/2 place-items-center text-side-cta opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <Icon
            ref={anim}
            size={32}
            className="flex items-center [&_svg]:[stroke-width:1.5]"
          />
        </span>
      )}
    </button>
  );
}
