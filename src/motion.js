import { useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';

const root = document.documentElement;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canMove = () => !reduced.matches && !root.hasAttribute('data-paused');

// Only animate on entry. Content stays visible without the observer or during fast navigation.
export function useReveals(pathname) {
  useLayoutEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (canMove()) entry.target.classList.add('arriving');
      }
    }, { rootMargin: '0px 0px 24px 0px' });
    document.querySelectorAll(
      '.selection-header, .features li, .selection nav a, .bio > *, .work-inner .project-card, ' +
      '.design-gallery figure, .campaign-art'
    ).forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname]);
}

// Keep React's commit inside the browser's before/after snapshots.
export function transition(kind, update, button) {
  if (!canMove() || !document.startViewTransition || root.dataset.transition) {
    update();
    return;
  }
  if (button) {
    const { right, top, height } = button.getBoundingClientRect();
    root.style.setProperty('--origin', `${right - height / 2}px ${top + height / 2}px`);
  }
  root.dataset.transition = kind;
  const change = document.startViewTransition(() => flushSync(update));
  change.finished.finally(() => {
    delete root.dataset.transition;
    root.style.removeProperty('--origin');
  });
}

export function tilt(event) {
  if (!canMove() || event.pointerType === 'touch') return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  card.style.setProperty('--pitch', (0.5 - y) * 8 + 'deg');
  card.style.setProperty('--yaw', (x - 0.5) * 9 + 'deg');
  card.style.setProperty('--shine', `${x * 100}% ${y * 100}%`);
}
