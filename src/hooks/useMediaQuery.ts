import { useEffect, useState } from 'react';

/**
 * Subscribes to a CSS media query and re-renders when it changes.
 *
 * Defensive by design: when `window.matchMedia` is unavailable (older
 * browsers, jsdom without a stub) it resolves to `false` rather than
 * throwing, so components fall back to their mobile layout.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mql = window.matchMedia(query);
    setMatches(mql.matches);

    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }

    // Safari < 14 only implements the deprecated listener API.
    if (typeof mql.addListener === 'function') {
      mql.addListener(onChange);
      return () => mql.removeListener(onChange);
    }

    return;
  }, [query]);

  return matches;
}
