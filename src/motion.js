import { useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';

const root = document.documentElement;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const canMove = () => !reduced.matches && !root.hasAttribute('data-paused');
let activeTransition;

// Animate live content so links, controls and rolling dice remain interactive throughout.
export function pageMotion(phase) {
  const container = document.getElementById('root');
  if (!canMove() || !container?.animate) return;
  if (phase === 'leave') {
    return container.animate([{ opacity: getComputedStyle(container).opacity }, { opacity: .3 }],
      { duration: 105, easing: 'ease-in', fill: 'forwards' });
  }
  return container.animate([{ opacity: .3 }, { opacity: 1 }],
    { duration: 265, easing: 'cubic-bezier(.2,.75,.23,1)' });
}

// Only animate on entry. Content stays visible without the observer or during fast navigation.
export function useReveals(pathname) {
  useLayoutEffect(() => {
    if (!pathname || !canMove() || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (canMove()) entry.target.classList.add('arriving');
      }
    }, { rootMargin: '0px 0px 24px 0px' });
    document.querySelectorAll(
      '.selection-header, .features li, .selection nav a, .bio > *, .work-inner .project-card, ' +
      '.design-gallery figure, .campaign-link, .work-shortcuts, .tail-demo, .footer-inner, .reports-heading, .cv-info'
    ).forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname]);
}

// Keep React's commit inside the browser's before/after snapshots.
export function transition(kind, update, button) {
  activeTransition?.skipTransition();
  if (!canMove() || !document.startViewTransition) {
    update();
    return;
  }
  if (button) {
    const { right, top, height } = button.getBoundingClientRect();
    root.style.setProperty('--origin', `${right - height / 2}px ${top + height / 2}px`);
  }
  root.dataset.transition = kind;
  const change = document.startViewTransition(() => flushSync(update));
  activeTransition = change;
  const finish = () => change.skipTransition();
  document.addEventListener('pointerdown', finish, true);
  document.addEventListener('keydown', finish, true);
  change.finished.finally(() => {
    document.removeEventListener('pointerdown', finish, true);
    document.removeEventListener('keydown', finish, true);
    if (activeTransition !== change) return;
    activeTransition = null;
    delete root.dataset.transition;
    root.style.removeProperty('--origin');
  });
}

export function resetTilt(card) {
  card?.style.removeProperty('--pitch');
  card?.style.removeProperty('--yaw');
  card?.style.removeProperty('--shine');
}

export function tilt(event) {
  const card = event.currentTarget;
  if (!canMove() || event.pointerType === 'touch') {
    resetTilt(card);
    return;
  }
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  card.style.setProperty('--pitch', (0.5 - y) * 8 + 'deg');
  card.style.setProperty('--yaw', (x - 0.5) * 9 + 'deg');
  card.style.setProperty('--shine', `${x * 100}% ${y * 100}%`);
}
