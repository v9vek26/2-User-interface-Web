import { useEffect } from 'react';

const revealSelector = [
  '.olv-feature-hero',
  '.olv-section-heading',
  '.olv-card',
  '.memory-card',
  '.olv-feature-card',
  '.olv-universe-room',
  '.olv-universe-moment',
  '.olv-dashboard-universe-callout',
  '.olv-chat-message',
].join(',');

const interactiveSelector = [
  '.olv-card-hover',
  '.olv-feature-card',
  '.olv-dashboard-universe-callout',
  '.olv-login-card',
].join(',');

function isMotionEnabled(): boolean {
  return document.documentElement.dataset.motion !== 'calm'
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function MotionEffects({ pathname }: { pathname: string }) {
  useEffect(() => {
    const root = document.documentElement;

    const onPointerMove = (event: PointerEvent) => {
      if (!isMotionEnabled()) return;
      const x = event.clientX / Math.max(window.innerWidth, 1);
      const y = event.clientY / Math.max(window.innerHeight, 1);
      root.style.setProperty('--pointer-x', `${(x * 100).toFixed(2)}%`);
      root.style.setProperty('--pointer-y', `${(y * 100).toFixed(2)}%`);
      root.style.setProperty('--pointer-nx', (x - 0.5).toFixed(3));
      root.style.setProperty('--pointer-ny', (y - 0.5).toFixed(3));
    };

    const onInteractiveMove = (event: PointerEvent) => {
      if (!isMotionEnabled() || event.pointerType === 'touch') return;
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(interactiveSelector);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(rect.width, 1)));
      const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(rect.height, 1)));
      target.style.setProperty('--glow-x', `${(px * 100).toFixed(1)}%`);
      target.style.setProperty('--glow-y', `${(py * 100).toFixed(1)}%`);
      target.style.setProperty('--tilt-x', `${((0.5 - py) * 5.5).toFixed(2)}deg`);
      target.style.setProperty('--tilt-y', `${((px - 0.5) * 6.5).toFixed(2)}deg`);
      target.classList.add('olv-pointer-active');
    };

    const onPointerOut = (event: PointerEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(interactiveSelector);
      if (!target) return;
      const related = event.relatedTarget as Node | null;
      if (related && target.contains(related)) return;
      target.classList.remove('olv-pointer-active');
      target.style.removeProperty('--tilt-x');
      target.style.removeProperty('--tilt-y');
    };

    const onPress = (event: PointerEvent) => {
      if (!isMotionEnabled()) return;
      const button = (event.target as HTMLElement | null)?.closest<HTMLElement>('button, a');
      if (!button) return;
      const rect = button.getBoundingClientRect();
      button.style.setProperty('--press-x', `${event.clientX - rect.left}px`);
      button.style.setProperty('--press-y', `${event.clientY - rect.top}px`);
      button.classList.remove('olv-press-bloom');
      void button.offsetWidth;
      button.classList.add('olv-press-bloom');
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointermove', onInteractiveMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut, { passive: true });
    document.addEventListener('pointerdown', onPress, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointermove', onInteractiveMove);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('pointerdown', onPress);
    };
  }, []);

  useEffect(() => {
    if (!isMotionEnabled()) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(revealSelector));
    nodes.forEach((node, index) => {
      node.classList.add('olv-reveal-target');
      node.style.setProperty('--reveal-order', String(index % 8));
    });

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          (entry.target as HTMLElement).classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
