import { useCallback, useEffect, useMemo, useState } from 'react';

export type View =
  | { name: 'home' }
  | { name: 'products' }
  | { name: 'product'; id: number }
  | { name: 'productForm'; id?: number; categoryId?: number; ideaId?: number }
  | { name: 'ideas' }
  | { name: 'ideaForm'; id?: number }
  | { name: 'sales'; month?: string }
  | { name: 'saleForm'; id?: number; productId?: number }
  | { name: 'months' }
  | { name: 'expenses'; month?: string }
  | { name: 'expenseForm'; id?: number }
  | { name: 'damageForm'; id?: number; productId?: number }
  | { name: 'categories' }
  | { name: 'category'; id: number };

export interface Nav {
  /** Open a page. The phone's back button or swipe returns from it. */
  go: (view: View) => void;
  /** Swap the current page, so Back skips it (after saving a new product, or when switching months or Products/Ideas). */
  replace: (view: View) => void;
  back: () => void;
}

interface Entry {
  view: View;
  depth: number;
}

const HOME: View = { name: 'home' };
const current = () => history.state as Entry | null;

/** The page on screen, kept in the browser history so the phone's own Back works. */
export function useNav(): [View, Nav] {
  const [view, setView] = useState<View>(HOME);

  useEffect(() => {
    history.replaceState({ view: HOME, depth: 0 } satisfies Entry, '');
    const onPop = () => setView(current()?.view ?? HOME);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((next: View) => {
    history.pushState({ view: next, depth: (current()?.depth ?? 0) + 1 } satisfies Entry, '');
    setView(next);
  }, []);
  const replace = useCallback((next: View) => {
    history.replaceState({ view: next, depth: current()?.depth ?? 0 } satisfies Entry, '');
    setView(next);
  }, []);
  const back = useCallback(() => {
    if ((current()?.depth ?? 0) > 0) history.back();
    else replace(HOME);
  }, [replace]);

  return [view, useMemo(() => ({ go, replace, back }), [go, replace, back])];
}
