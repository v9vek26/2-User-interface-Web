import { useEffect, useState } from 'react';

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

export function usePathname(): [string, (path: string) => void] {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(path: string): void {
    if (path === window.location.pathname) return;
    const commit = () => {
      window.history.pushState({}, '', path);
      setPathname(path);
    };
    const doc = document as ViewTransitionDocument;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const calm = document.documentElement.dataset.motion === 'calm';
    if (doc.startViewTransition && !reduce && !calm) {
      doc.startViewTransition(commit);
    } else {
      commit();
    }
  }

  return [pathname, navigate];
}
