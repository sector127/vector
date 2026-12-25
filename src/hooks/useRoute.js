import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { legacyCadUrl, routeFromPath } from '../utils/route';

function readRoute() {
  const moved = legacyCadUrl(window.location);
  if (moved) window.history.replaceState(null, '', moved);
  return routeFromPath(window.location.pathname);
}

const isLoadingSections = () =>
  [...document.querySelectorAll('.section-placeholder')].some((el) => el.getClientRects().length > 0);

// Scrolls to a #section, and once more when the lazy sections above it have their real height
function scrollToHash(hash, behavior) {
  const go = (how) => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: how });
  go(behavior);
  if (!isLoadingSections()) return undefined;
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (isLoadingSections() && tries <= 50) return;
    clearInterval(timer);
    go('instant');
  }, 100);
  return timer;
}

/**
 * Current page ('home' | 'cad'). Plain <a href="/cad"> and <a href="/#archive"> links switch
 * pages without a reload, so a half-filled form or a sign in progress is kept.
 */
export default function useRoute() {
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    let timer;
    if (window.location.hash.length > 1) timer = scrollToHash(window.location.hash, 'instant');

    // Back/forward between the pages: the browser restores the scroll position while the other page
    // is still in the layout, so it lands in the wrong place. Remember where each page was left.
    let shown = routeFromPath(window.location.pathname);
    const lastY = {};
    const onScroll = () => { lastY[shown] = window.scrollY; };
    const show = () => {
      shown = readRoute();
      flushSync(() => setRoute(shown));
    };

    const onPopState = () => {
      clearInterval(timer);
      const before = shown;
      show();
      if (shown === before || lastY[shown] === undefined) return;
      const top = lastY[shown];
      window.scrollTo({ top, behavior: 'instant' });
      requestAnimationFrame(() => window.scrollTo({ top, behavior: 'instant' }));
    };

    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest?.('a[href^="/"]');
      if (!link || link.target || link.hasAttribute('download')) return;

      e.preventDefault();
      clearInterval(timer);
      const url = new URL(link.href);
      const pageChanged = routeFromPath(url.pathname) !== routeFromPath(window.location.pathname);
      if (url.href !== window.location.href) window.history.pushState(null, '', url);
      if (pageChanged) {
        show();
        // Keyboard and screen-reader users continue from the new page, not from the old link
        document.getElementById('main-content')?.focus({ preventScroll: true });
      }
      const behavior = pageChanged ? 'instant' : 'auto'; // 'auto' follows the CSS scroll-behavior
      if (url.hash.length > 1) timer = scrollToHash(url.hash, behavior);
      else window.scrollTo({ top: 0, behavior });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onClick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onClick);
    };
  }, []);

  return route;
}
