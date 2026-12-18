import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import StepPill from './StepPill';
import styles from './Stepper.module.css';
import type { StepItem } from './types';

/**
 * Stepper: BimaNetra's checkout stepper, one horizontal row of step pills each over a bar. Use it for any
 * stage track or step-by-step flow; it scrolls sideways when the steps don't fit. Restyle it by overriding
 * the --stepper-* custom properties (listed in Stepper.module.css) through className or style.
 * Usage:
 *   <Stepper
 *     label="Opportunity stages"
 *     className="[--stepper-gap:8px]"
 *     steps={[
 *       { key: 1, label: 'New Lead', state: 'done' },
 *       { key: 2, label: 'Consultation', state: 'current', tip: 'here now' },
 *       { key: 3, label: 'Quote Sent', state: 'upcoming' },
 *     ]}
 *   />
 */
export interface StepperProps {
  /** the steps in order; an empty list renders an empty row */
  steps?: StepItem[];
  /** what the steps are, for screen readers, e.g. "Opportunity stages" */
  label?: string;
  /** classes on the row, e.g. to override a --stepper-* property */
  className?: string;
  /** inline styles on the row; a custom property needs a cast: { '--stepper-gap': '8px' } as CSSProperties */
  style?: CSSProperties;
}

const CAROUSEL_THRESHOLD = 6;

export default function Stepper({
  steps = [],
  label = 'Steps',
  className,
  style,
}: StepperProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [stepWidth, setStepWidth] = useState<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const isCarousel = steps.length > CAROUSEL_THRESHOLD;

  // Measure wrapper width and derive each step's constrained width
  useEffect(() => {
    if (!isCarousel || !wrapperRef.current) return;
    const measure = () => {
      if (!wrapperRef.current) return;
      const w = wrapperRef.current.clientWidth;
      setStepWidth(w / CAROUSEL_THRESHOLD);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrapperRef.current);
    return () => ro.disconnect();
  }, [isCarousel]);

  // After step width is set, check whether right scroll is possible
  useEffect(() => {
    if (!isCarousel) return;
    // rAF lets layout settle after stepWidth change
    const id = requestAnimationFrame(() => {
      const el = listRef.current;
      if (!el) return;
      setCanScrollRight(el.scrollWidth > el.clientWidth + 1);
    });
    return () => cancelAnimationFrame(id);
  }, [stepWidth, isCarousel]);

  const updateArrows = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
  }, []);

  const scroll = useCallback((dir: 'left' | 'right') => {
    const el = listRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? el.clientWidth : -el.clientWidth, behavior: 'smooth' });
    setTimeout(updateArrows, 350);
  }, [updateArrows]);

  const list = (
    // role="list": Safari stops announcing a list once its bullets are styled away
    <ol
      ref={listRef}
      role="list"
      className={clsx(styles.stepper, isCarousel && styles.stepperCarousel, className)}
      style={{
        ...style,
        ...(isCarousel && stepWidth != null
          ? { '--carousel-step-w': `${stepWidth}px` } as CSSProperties
          : {}),
      }}
      aria-label={label}
      onScroll={isCarousel ? updateArrows : undefined}
    >
      {steps.map((s) => (
        <StepPill key={s.key} state={s.state} label={s.label} tip={s.tip} />
      ))}
    </ol>
  );

  if (!isCarousel) return list;

  return (
    <div
      ref={wrapperRef}
      className={styles.carousel}
      data-fade-left={canScrollLeft || undefined}
      data-fade-right={canScrollRight || undefined}
    >
      <button
        type="button"
        className={clsx(styles.arrow, styles.arrowLeft, !canScrollLeft && styles.arrowHidden)}
        onClick={() => scroll('left')}
        aria-label="Scroll stages left"
        tabIndex={canScrollLeft ? 0 : -1}
      >
        <ChevronLeft size={16} />
      </button>
      {list}
      <button
        type="button"
        className={clsx(styles.arrow, styles.arrowRight, !canScrollRight && styles.arrowHidden)}
        onClick={() => scroll('right')}
        aria-label="Scroll stages right"
        tabIndex={canScrollRight ? 0 : -1}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
