import { useQueryClient } from '@tanstack/react-query';
import { PenLine } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { scheduleQuery, useHome } from '@/app/data';
import { useLocation } from '@/app/router';
import { Button } from '@/components/ui/button';
import { useNow } from '@/hooks/use-now';
import { formatRange, formatTime } from '@/lib/format';
import { isSignatureOpen } from '@/lib/parse/schedule';
import { SubjectTitle, signatureHref } from './lesson';

function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Bandeau affiché sur toutes les pages tant qu'un émargement attend la signature de l'étudiant. */
export function SignatureAlert() {
  const home = useHome();
  const now = useNow(1000);
  const { pathname } = useLocation();
  const queryClient = useQueryClient();

  // En quittant la page d'émargement, le statut affiché doit refléter la signature.
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    if (previous.current.endsWith('/emargement')) {
      void queryClient.invalidateQueries({ queryKey: ['page', '/'] });
      void queryClient.invalidateQueries({ queryKey: scheduleQuery.queryKey });
    }
    previous.current = pathname;
  }, [pathname, queryClient]);

  const lesson = home.data?.today.find((l) => isSignatureOpen(l, now));
  if (!lesson?.signatureDeadline || pathname === signatureHref(lesson)) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 shadow-sm sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
          <span className="absolute inset-0 rounded-full bg-amber-500/60 motion-safe:animate-ping" aria-hidden />
          <PenLine className="relative size-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-amber-900 dark:text-amber-100">Émargement ouvert : signez votre présence</p>
          <p className="text-sm text-amber-900/80 dark:text-amber-100/80">
            <SubjectTitle name={lesson.subjectName} /> · {formatRange(lesson.start, lesson.end)}
          </p>
          <p className="text-sm text-amber-900/80 dark:text-amber-100/80">
            Jusqu’à {formatTime(lesson.signatureDeadline)}
            {/* Décompte visuel seulement : une région `alert` le relirait chaque seconde. */}
            <span aria-hidden>
              {' '}
              · encore <span className="font-semibold tabular-nums">{formatCountdown(lesson.signatureDeadline - now)}</span>
            </span>
          </p>
        </div>
      </div>
      <Button asChild size="lg" className="bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-amber-950 dark:hover:bg-amber-400">
        <a href={signatureHref(lesson)}>
          <PenLine /> Émarger maintenant
        </a>
      </Button>
    </div>
  );
}
