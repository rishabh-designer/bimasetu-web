import { useEffect, useState } from 'react';

/**
 * useInView: whether an element is on screen, give or take `margin`. An element that is hidden (display: none,
 * as in an inactive tab panel) counts as out of view.
 * Usage:
 *   const [ref, inView] = useInView<HTMLDivElement>('64px');
 *   <div ref={ref}>{inView && <Animation />}</div>
 */
export function useInView<T extends Element>(margin = '0px') {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!node) return;
    // no IntersectionObserver (very old browsers): treat it as visible
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, margin]);

  return [setNode, inView] as const;
}
