import { LoaderCircle, PanelTop, RotateCw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { withBase, withoutBase } from '@/app/base';
import { usePageTitle } from '@/app/page-title';
import { navigate } from '@/app/router';
import { nativePage } from '@/app/routes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { clean } from '@/lib/parse/dom';

/**
 * Page que César+ ne réécrit pas (formulaires, détails, support…) : elle est affichée dans une iframe
 * de même origine où le content script `guard` ne garde que le contenu. Les formulaires, dépôts de
 * fichiers et scripts d'origine fonctionnent donc tels quels.
 */
export function ClassicPage({ href }: { href: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  /** Dernière URL affichée par l'iframe : distingue une navigation interne d'un changement venu de César+. */
  const frameHref = useRef(href);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  usePageTitle(title);

  useEffect(() => {
    const frame = frameRef.current;
    if (frame && href !== frameHref.current) {
      frameHref.current = href;
      setLoading(true);
      frame.contentWindow?.location.replace(withBase(href));
    }
  }, [href]);

  const sync = () => {
    const frame = frameRef.current;
    let win: Window | null | undefined;
    try {
      win = frame?.contentWindow;
      void win?.location.pathname;
    } catch {
      return;
    }
    if (!win) return;
    const pathname = withoutBase(win.location.pathname);
    const current = pathname + win.location.search;
    if (pathname.startsWith('/connexion')) {
      window.location.reload();
      return;
    }
    frameHref.current = current;
    setTitle(
      clean(win.document.querySelector('main .pagetitle h1')?.textContent) ||
        clean(win.document.title.replace(/^Cesar\s*:\s*/i, '')),
    );
    setLoading(false);
    if (current !== withoutBase(location.pathname) + location.search) {
      // Un formulaire qui redirige vers une page réécrite (ex. après un dépôt) repasse en vue César+.
      if (nativePage(pathname)) navigate(current);
      else navigate(current, { classic: true, replace: true });
    }
  };

  const onLoad = () => {
    sync();
    try {
      // Turbo navigue dans l'iframe sans déclencher `load`.
      frameRef.current?.contentWindow?.document.addEventListener('turbo:load', sync);
    } catch {
      // Contenu d'une autre origine (lien externe ouvert dans l'iframe).
    }
  };

  const pathname = withoutBase(href.split('?')[0] ?? href);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{title || 'Chargement…'}</h1>
          <Badge variant="outline" className="gap-1 text-muted-foreground">
            <PanelTop /> Interface d’origine
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {nativePage(pathname) && (
            <Button size="sm" onClick={() => navigate(href)}>
              <Sparkles /> Vue César+
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setLoading(true);
              frameRef.current?.contentWindow?.location.reload();
            }}
          >
            <RotateCw /> Recharger
          </Button>
        </div>
      </div>
      {/* Le contenu d'origine est clair : en thème sombre on l'adoucit pour limiter la rupture. */}
      <div
        aria-busy={loading}
        className="relative flex min-h-[70svh] flex-1 overflow-hidden rounded-xl border bg-white shadow-xs dark:brightness-90"
      >
        {loading && (
          <div role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
            <LoaderCircle className="size-6 motion-safe:animate-spin text-muted-foreground" aria-hidden />
            <span className="sr-only">Chargement de la page…</span>
          </div>
        )}
        <iframe ref={frameRef} src={withBase(href)} title={title || 'César'} className="w-full flex-1 border-0" onLoad={onLoad} />
      </div>
    </div>
  );
}
