import { AlertCircle, Bug, PanelTop, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePageTitle } from '@/app/page-title';
import { navigate } from '@/app/router';
import { ParseError } from '@/lib/parse/dom';
import { reportIssueUrl } from '@/lib/repo';

export function PageHeader({
  title,
  pageTitle,
  emoji,
  description,
  actions,
}: {
  title: string;
  /** Titre de l'onglet et du fil d'Ariane quand il diffère du titre affiché (ex. accueil personnalisé). */
  pageTitle?: string;
  /** Décoration après le titre ; absente du titre de l'onglet et des lecteurs d'écran. */
  emoji?: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  usePageTitle(pageTitle ?? title);
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {title}
          {emoji && (
            <span aria-hidden className="ml-2 inline-block">
              {emoji}
            </span>
          )}
        </h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Ouvre un ticket GitHub pré-rempli avec le contexte de l'erreur (l'utilisateur relit avant d'envoyer). */
export function ReportIssueButton({ error }: { error: unknown }) {
  return (
    <Button variant="ghost" size="sm" asChild>
      <a href={reportIssueUrl(error)} target="_blank" rel="noopener noreferrer">
        <Bug /> Signaler le problème
      </a>
    </Button>
  );
}

export function PageError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Impossible de charger cette page</AlertTitle>
      <AlertDescription>
        <p>{error instanceof Error ? error.message : String(error)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw /> Réessayer
            </Button>
          )}
          {error instanceof ParseError && (
            <Button variant="outline" size="sm" onClick={() => navigate(location.pathname + location.search, { classic: true, replace: true })}>
              <PanelTop /> Ouvrir avec l’interface d’origine
            </Button>
          )}
          <ReportIssueButton error={error} />
        </div>
      </AlertDescription>
    </Alert>
  );
}

/** Classes communes aux grilles de cartes de synthèse (accueil, absences). */
export const KPI_GRID =
  'reveal-list grid gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs dark:*:data-[slot=card]:bg-card max-sm:gap-3 max-sm:*:data-[slot=card]:gap-3 max-sm:*:data-[slot=card]:py-4 max-sm:[&_[data-slot=card-header]]:px-4 max-sm:[&_[data-slot=card-footer]]:px-4';

type SkeletonVariant = 'dashboard' | 'table' | 'calendar' | 'cards';

function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-64 max-w-full" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
  );
}

/** Squelette dont la forme suit celle de la page : évite les sauts de mise en page au chargement. */
export function PageSkeleton({ variant = 'dashboard', kpis = 4 }: { variant?: SkeletonVariant; kpis?: number }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-busy="true" aria-label="Chargement de la page">
      <HeaderSkeleton />
      {variant === 'dashboard' && (
        <>
          <div className={kpis === 3 ? 'grid gap-4 sm:grid-cols-3' : 'grid grid-cols-2 gap-4 xl:grid-cols-4'}>
            {Array.from({ length: kpis }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </>
      )}
      {variant === 'table' && (
        <>
          <div className="flex gap-3">
            <Skeleton className="h-9 w-full max-w-sm" />
            <Skeleton className="h-9 w-48" />
          </div>
          <div className="overflow-hidden rounded-xl border">
            <Skeleton className="h-10 rounded-none" />
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 border-t p-3">
                <Skeleton className="size-2.5 rounded-full" />
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="ml-auto hidden h-4 w-1/5 md:block" />
                <Skeleton className="h-6 w-24" />
              </div>
            ))}
          </div>
        </>
      )}
      {variant === 'calendar' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="overflow-hidden rounded-xl border">
            <div className="flex items-center gap-2 border-b p-3">
              <Skeleton className="h-8 w-28" />
              <Skeleton className="ml-auto h-8 w-64 max-w-[50%]" />
            </div>
            <div className="grid grid-cols-5 gap-px p-2">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-[420px]" />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-52 rounded-xl" />
          </div>
        </div>
      )}
      {variant === 'cards' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      )}
    </div>
  );
}
