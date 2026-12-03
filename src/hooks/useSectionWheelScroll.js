import { useEffect } from 'react';

const SECTION_SELECTOR = 'section[id], footer.swiss-footer';
const ANIMATION_MS = 640;
const COOLDOWN_MS = 180;
const EDGE_TOLERANCE_PX = 24;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getHeaderHeight() {
  const header = document.querySelector('.swiss-header');
  return header ? header.getBoundingClientRect().height : 72;
}

function hasScrollableParent(target, deltaY) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
      if (deltaY < 0 && el.scrollTop > 1) return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Smoothly glides to the next/previous section on mouse-wheel scroll.
 * Tall sections still scroll naturally internally until their top/bottom edge is reached.
 */
export function useSectionWheelScroll() {
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;

    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return undefined;

    let rafId = 0;
    let lockUntil = 0;

    const animateScrollTo = (targetY) => {
      if (rafId) cancelAnimationFrame(rafId);

      const startY = window.scrollY;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const clampedTarget = Math.min(maxScroll, Math.max(0, targetY));
      const distance = clampedTarget - startY;

      if (Math.abs(distance) < 4) return;

      const startTime = performance.now();
      lockUntil = Date.now() + ANIMATION_MS + COOLDOWN_MS;

      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / ANIMATION_MS);
        window.scrollTo({ top: startY + distance * easeInOutCubic(progress), behavior: 'instant' });
        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          rafId = 0;
        }
      };

      rafId = requestAnimationFrame(step);
    };

    const handleWheel = (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (document.body.style.overflow === 'hidden') return;
      if (hasScrollableParent(e.target, e.deltaY)) return;

      // Absorb residual wheel/trackpad momentum while gliding between sections
      if (Date.now() < lockUntil) {
        e.preventDefault();
        return;
      }

      if (Math.abs(e.deltaY) < 12) return;

      const sections = Array.from(document.querySelectorAll(SECTION_SELECTOR));
      if (sections.length < 2) return;

      const dir = e.deltaY > 0 ? 1 : -1;
      const headerH = getHeaderHeight();
      const probeY = headerH + 40;

      let currentIdx = sections.findIndex((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= probeY && r.bottom > probeY;
      });
      if (currentIdx === -1) {
        currentIdx = sections.reduce((best, el, idx) => {
          const dist = Math.abs(el.getBoundingClientRect().top - headerH);
          const bestDist = Math.abs(sections[best].getBoundingClientRect().top - headerH);
          return dist < bestDist ? idx : best;
        }, 0);
      }

      const currentRect = sections[currentIdx].getBoundingClientRect();

      // Let tall sections scroll internally before snapping past them
      if (dir > 0 && currentRect.bottom > window.innerHeight + EDGE_TOLERANCE_PX) return;
      if (dir < 0 && currentRect.top < headerH - EDGE_TOLERANCE_PX) return;

      const nextIdx = currentIdx + dir;
      if (nextIdx < 0 || nextIdx >= sections.length) return;

      e.preventDefault();

      const nextEl = sections[nextIdx];
      const nextTop = nextIdx === 0
        ? 0
        : window.scrollY + nextEl.getBoundingClientRect().top - headerH;

      animateScrollTo(nextTop);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', handleWheel);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);
}
