import { useQueries } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { loadPage } from '@/app/data';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { NewsItem } from '@/lib/parse/home';
import { parseNews } from '@/lib/parse/support';
import { cn } from '@/lib/utils';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Carrousel d'actualités : défilement horizontal natif (scroll-snap, donc tactile et clavier),
 * flèches et pastilles. Pas de défilement automatique.
 */
export function NewsCarousel({ items }: { items: NewsItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const titles = useQueries({
    queries: items.map((item) => ({
      queryKey: ['news-title', item.href],
      queryFn: async () => parseNews(await loadPage(item.href)).title,
      enabled: !item.external,
      staleTime: 10 * 60_000,
      retry: false,
    })),
  });

  const goTo = (target: number) => {
    const el = track.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(items.length - 1, target));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  };

  return (
    <Card role="region" aria-roledescription="carrousel" aria-label="Actualités">
      <CardHeader>
        <CardTitle>Actualités</CardTitle>
        <CardAction className="flex items-center gap-1">
          <span className="mr-1 text-xs text-muted-foreground tabular-nums" aria-hidden>
            {index + 1} / {items.length}
          </span>
          <Button variant="outline" size="icon" className="size-7" aria-label="Actualité précédente" disabled={index === 0} onClick={() => goTo(index - 1)}>
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-7"
            aria-label="Actualité suivante"
            disabled={index === items.length - 1}
            onClick={() => goTo(index + 1)}
          >
            <ChevronRight />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div
          ref={track}
          onScroll={(event) => {
            const el = event.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => {
            let title = titles[i]?.data;
            if (!title && item.external) {
              try {
                title = new URL(item.href).hostname;
              } catch {
                // URL externe illisible : le libellé numéroté reste disponible.
              }
            }
            const label = title ?? `Actualité ${i + 1} sur ${items.length}`;
            return (
              <a
                key={item.href}
                href={item.href}
                target={item.external ? '_blank' : undefined}
                rel={item.external ? 'noreferrer' : undefined}
                role="group"
                aria-roledescription="diapositive"
                aria-label={`${label}${item.external ? ' (nouvel onglet)' : ''}`}
                className="block w-full shrink-0 snap-center overflow-hidden rounded-lg border transition hover:opacity-90"
              >
                <img src={item.image} alt="" className="aspect-video w-full object-cover" loading="lazy" />
              </a>
            );
          })}
        </div>
        <div className="-mb-1 flex justify-center">
          {items.map((item, i) => (
            <button
              key={item.href}
              type="button"
              aria-label={`Aller à l’actualité ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => goTo(i)}
              className="group/dot flex size-6 items-center justify-center"
            >
              <span
                aria-hidden
                className={cn(
                  'size-2 rounded-full transition-colors',
                  i === index ? 'bg-brand' : 'bg-muted-foreground/30 group-hover/dot:bg-muted-foreground/60',
                )}
              />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
