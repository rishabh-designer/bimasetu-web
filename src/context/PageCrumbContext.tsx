import { createContext, useContext, useEffect, useState } from 'react';

export interface PageCrumb { label: string; to?: string }

const PageCrumbContext = createContext<{
  crumbs: PageCrumb[] | null;
  setCrumbs: (c: PageCrumb[] | null) => void;
}>({ crumbs: null, setCrumbs: () => {} });

export function PageCrumbProvider({ children }: { children: React.ReactNode }) {
  const [crumbs, setCrumbs] = useState<PageCrumb[] | null>(null);
  return (
    <PageCrumbContext.Provider value={{ crumbs, setCrumbs }}>
      {children}
    </PageCrumbContext.Provider>
  );
}

export const usePageCrumbValue = () => useContext(PageCrumbContext).crumbs;

/** Single-label shorthand: usePageCrumb(line?.code) */
export function usePageCrumb(label?: string | null) {
  const { setCrumbs } = useContext(PageCrumbContext);
  useEffect(() => {
    setCrumbs(label ? [{ label }] : null);
    return () => setCrumbs(null);
  }, [label, setCrumbs]);
}

/** Multi-crumb: usePageCrumbs([{ label: accountName, to: '/accounts/1' }, { label: 'OP-21192' }]) */
export function usePageCrumbs(crumbs: PageCrumb[] | null | undefined) {
  const { setCrumbs } = useContext(PageCrumbContext);
  const key = crumbs ? crumbs.map((c) => c.label).join('|') : '';
  useEffect(() => {
    setCrumbs(crumbs && crumbs.length ? crumbs : null);
    return () => setCrumbs(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setCrumbs]);
}
