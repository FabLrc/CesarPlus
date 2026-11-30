import { type ComponentProps, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { Card } from './ui/card';

/**
 * Carte « spotlight » (inspirée de 21st.dev/@jahed/spotlight-card) : un halo et une bordure lumineuse
 * suivent le pointeur. Le style est dans `styles.css` (`.spotlight-card`), les coordonnées ci-dessous.
 * Un seul écouteur global alimente toutes les cartes, relatives à chacune pour rester exactes
 * même sous `transform` (le `background-attachment: fixed` de l'original ne le supporte pas).
 * À réserver aux cartes de synthèse et cliquables : le halo suggère une interaction.
 */
const cards = new Set<HTMLElement>();
let pointer: { x: number; y: number } | undefined;
let frame = 0;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function flush() {
  frame = 0;
  for (const el of cards) {
    if (!pointer) {
      el.style.removeProperty('--x');
      el.style.removeProperty('--y');
      continue;
    }
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--x', `${pointer.x - rect.left}px`);
    el.style.setProperty('--y', `${pointer.y - rect.top}px`);
  }
}

function schedule() {
  frame ||= requestAnimationFrame(flush);
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'touch' || reducedMotion.matches) return;
  pointer = { x: event.clientX, y: event.clientY };
  schedule();
}

function onPointerLeave() {
  pointer = undefined;
  schedule();
}

function register(el: HTMLElement): () => void {
  if (cards.size === 0) {
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    // Le défilement déplace les cartes sous un pointeur immobile.
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
  }
  cards.add(el);
  schedule();
  return () => {
    cards.delete(el);
    if (cards.size === 0) {
      document.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', schedule, { capture: true });
    }
  };
}

export function SpotlightCard({ className, ...props }: ComponentProps<typeof Card>) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? register(ref.current) : undefined), []);
  return <Card ref={ref} className={cn('spotlight-card', className)} {...props} />;
}
