import { useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, PenLine } from 'lucide-react';
import { type ComponentProps, type SyntheticEvent, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { scheduleQuery } from '@/app/data';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Lesson } from '@/lib/parse/schedule';

/**
 * Séance en cours de signature. La modale vit à la racine de l'application : elle reste ouverte quand
 * le bouton qui l'a ouverte disparaît (fenêtre écoulée, statut relu après la signature, fiche fermée).
 */
let signing: Lesson | undefined;
const listeners = new Set<() => void>();

function setSigning(lesson: Lesson | undefined) {
  signing = lesson;
  for (const listener of listeners) listener();
}

function useSigning(): Lesson | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => signing,
  );
}

/** Page César de signature manuscrite ; dans une iframe, le garde n'en garde que le contenu. */
function signatureHref(lesson: Lesson): string {
  return `/mes-cours/${lesson.id}/emargement`;
}

export function SignatureButton({ lesson, ...props }: { lesson: Lesson } & ComponentProps<typeof Button>) {
  return (
    <Button {...props} onClick={() => setSigning(lesson)}>
      <PenLine /> Émarger maintenant
    </Button>
  );
}

/** Signature dans une modale, sur la page César d'origine (canevas et enregistrement intacts). */
export function SignatureDialog() {
  const lesson = useSigning();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);

  const close = () => {
    setSigning(undefined);
    setLoading(true);
    // Après la signature (ou une fenêtre expirée), le statut affiché doit être relu.
    void queryClient.invalidateQueries({ queryKey: ['page', '/'] });
    void queryClient.invalidateQueries({ queryKey: scheduleQuery.queryKey });
  };

  const onLoad = (event: SyntheticEvent<HTMLIFrameElement>) => {
    setLoading(false);
    let pathname: string | undefined;
    try {
      pathname = event.currentTarget.contentWindow?.location.pathname;
    } catch {
      // Autre origine : traité comme une redirection.
    }
    // César redirige quand l'émargement n'est plus possible (fenêtre close, session expirée…).
    if (lesson && pathname !== signatureHref(lesson)) {
      close();
      toast.error('L’émargement n’est plus disponible pour cette séance.');
    }
  };

  return (
    <Dialog open={Boolean(lesson)} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Signez votre présence</DialogTitle>
          <DialogDescription>Dessinez votre signature dans le cadre, puis cliquez sur « Enregistrer ».</DialogDescription>
        </DialogHeader>
        {lesson && (
          // Le contenu d'origine est clair : en thème sombre on l'adoucit, comme l'interface d'origine.
          <div aria-busy={loading} className="relative overflow-hidden rounded-lg border bg-white dark:brightness-90">
            {loading && (
              <div role="status" className="absolute inset-0 flex items-center justify-center bg-background/60">
                <LoaderCircle className="size-6 text-muted-foreground motion-safe:animate-spin" aria-hidden />
                <span className="sr-only">Chargement de l’émargement…</span>
              </div>
            )}
            <iframe
              src={signatureHref(lesson)}
              title="Émargement César"
              className="block h-[min(32rem,65svh)] w-full border-0"
              onLoad={onLoad}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
