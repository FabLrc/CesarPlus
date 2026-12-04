import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Eraser, LoaderCircle, PenLine, RotateCw } from 'lucide-react';
import {
  type ComponentProps,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { toast } from 'sonner';
import { withBase, withoutBase } from '@/app/base';
import { loadPage, scheduleQuery, SessionExpiredError, siteFetch } from '@/app/data';
import { navigate } from '@/app/router';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { Lesson } from '@/lib/parse/schedule';
import {
  liveComponentBody,
  parseSignature,
  type SignaturePage,
  SignatureUnavailableError,
} from '@/lib/parse/signature';
import { ParseError } from '@/lib/parse/dom';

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

function signatureHref(lesson: Lesson): string {
  return `/mes-cours/${lesson.id}/emargement`;
}

type LoadedSignature = SignaturePage & { href: string };

async function loadSignature(lesson: Lesson): Promise<LoadedSignature> {
  const href = signatureHref(lesson);
  try {
    const doc = await loadPage(href);
    return { ...parseSignature(doc, href), href };
  } catch (error) {
    // Une fenêtre d'émargement close répond 403 : ce n'est pas une panne de César+.
    if (error instanceof Error && /répondu 403/.test(error.message)) throw new SignatureUnavailableError();
    throw error;
  }
}

export function SignatureButton({ lesson, ...props }: { lesson: Lesson } & ComponentProps<typeof Button>) {
  return (
    <Button {...props} onClick={() => setSigning(lesson)}>
      <PenLine /> Émarguer maintenant
    </Button>
  );
}

function SignaturePad({
  page,
  onChange,
}: {
  page: LoadedSignature;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const inked = useRef(false);
  const width = page.canvas.width ?? 300;
  const height = page.canvas.height ?? 150;

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#111827';
    context.clearRect(0, 0, canvas.width, canvas.height);
    inked.current = false;
  }, []);

  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const start = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    const position = point(event);
    if (!canvas || !context || !position) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    drawing.current = true;
    inked.current = true;
    context.beginPath();
    context.moveTo(position.x, position.y);
    context.lineTo(position.x + 0.01, position.y);
    context.stroke();
  };

  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = ref.current?.getContext('2d');
    const position = point(event);
    if (!context || !position) return;
    event.preventDefault();
    context.lineTo(position.x, position.y);
    context.stroke();
  };

  const finish = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = ref.current;
    onChange(inked.current && canvas ? canvas.toDataURL('image/png') : '');
  };

  const clear = () => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    inked.current = false;
    onChange('');
  };

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={ref}
        width={width}
        height={height}
        role="img"
        aria-label="Zone de signature manuscrite"
        aria-describedby={`signature-help-${page.href}`}
        tabIndex={0}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        className="block w-full max-w-full touch-none rounded-md border bg-white shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-white"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`signature-help-${page.href}`} className="text-xs text-muted-foreground">
          Dessinez avec la souris, le doigt ou le stylet. Le tracé est enregistré en image PNG.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={clear}>
          <Eraser /> Effacer
        </Button>
      </div>
    </div>
  );
}

/** Alternative accessible : génère une signature manuscrite stylisée à partir du nom saisi. */
function TypedSignaturePad({
  page,
  name,
  onNameChange,
  onChange,
}: {
  page: LoadedSignature;
  name: string;
  onNameChange: (value: string) => void;
  onChange: (value: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputId = useId();
  const width = page.canvas.width ?? 300;
  const height = page.canvas.height ?? 150;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    const value = name.trim();
    if (!value) {
      onChange('');
      return;
    }

    context.fillStyle = '#111827';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    let fontSize = Math.floor(canvas.height * 0.34);
    const maxWidth = canvas.width * 0.9;
    context.font = `italic 600 ${fontSize}px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive`;
    while (fontSize > 12 && context.measureText(value).width > maxWidth) {
      fontSize -= 2;
      context.font = `italic 600 ${fontSize}px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive`;
    }
    context.fillText(value, canvas.width / 2, canvas.height / 2, maxWidth);
    onChange(canvas.toDataURL('image/png'));
  }, [name, onChange]);

  return (
    <div className="flex flex-col gap-3">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        role="img"
        aria-label="Aperçu de la signature dactylographiée"
        className="block w-full max-w-full rounded-md border bg-white shadow-xs dark:bg-white"
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium">
          Nom et prénom
        </label>
        <Input
          id={inputId}
          value={name}
          onChange={(event) => onNameChange(event.currentTarget.value)}
          placeholder="Prénom Nom"
          autoComplete="name"
        />
        <p className="text-xs text-muted-foreground">
          La signature est générée à partir de ce nom. Elle remplace le tracé manuel.
        </p>
      </div>
    </div>
  );
}

function responseErrors(doc: Document): string[] {
  return [
    ...new Set(
      [...doc.querySelectorAll('.invalid-feedback, .alert-danger, .form-error-message')]
        .map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        .filter(Boolean),
    ),
  ];
}

function navigateTo(url: string, href: string) {
  const target = new URL(url, location.href);
  const pathname = withoutBase(target.pathname);
  if (pathname.startsWith('/connexion')) {
    location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
    return;
  }
  if (target.origin !== location.origin) {
    location.assign(target.href);
    return;
  }
  if (pathname + target.search === href) return;
  navigate(pathname + target.search, { replace: true });
}

function SignatureSheet({ page, onSuccess }: { page: LoadedSignature; onSuccess: () => void }) {
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [typedName, setTypedName] = useState('');
  const [signature, setSignature] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const changeMode = (next: 'draw' | 'type') => {
    setMode(next);
    setSignature('');
    setError(undefined);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!signature) return;
    setPending(true);
    setError(undefined);

    const target = page.target;
    let action: string;
    let body: FormData;
    let headers: Record<string, string>;
    if (target.kind === 'live') {
      action = `${target.url}/${encodeURIComponent(target.action)}`;
      body = liveComponentBody(target, signature);
      headers = {
        Accept: 'application/vnd.live-component+html',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Live-Url': withoutBase(location.pathname) + location.search,
      };
    } else {
      action = target.action;
      body = new FormData();
      for (const field of target.hidden) body.append(field.name, field.value);
      body.append(target.fieldName, signature);
      headers = { Accept: 'text/html' };
    }

    try {
      const response = await siteFetch(action, {
        method: 'POST',
        credentials: 'same-origin',
        body,
        headers,
      });

      const finalUrl = new URL(response.url);
      if (withoutBase(finalUrl.pathname).startsWith('/connexion')) {
        location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
        throw new SessionExpiredError();
      }
      if (response.status === 403 || response.status === 419) throw new SignatureUnavailableError();

      const redirect = response.headers.get('X-Live-Redirect') ?? response.headers.get('Location');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (!response.ok) {
        const messages = responseErrors(doc);
        throw new Error(messages.join('\n') || `César a répondu ${response.status} à l’enregistrement.`);
      }
      const messages = responseErrors(doc);
      if (messages.length > 0) throw new Error(messages.join('\n'));

      if (redirect) navigateTo(redirect, page.href);
      else if (response.redirected) navigateTo(response.url, page.href);
      toast.success('Présence émargée.');
      onSuccess();
    } catch (cause) {
      if (cause instanceof SignatureUnavailableError) {
        toast.error(cause.message);
        onSuccess();
      } else if (cause instanceof SessionExpiredError) {
        setError(cause.message);
      } else {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-medium">{page.message}</p>
        {page.details.map((detail) => (
          <p key={detail} className="text-muted-foreground">
            {detail}
          </p>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Mode de signature">
        <Button
          type="button"
          size="sm"
          variant={mode === 'draw' ? 'default' : 'outline'}
          aria-pressed={mode === 'draw'}
          onClick={() => changeMode('draw')}
        >
          Dessiner
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === 'type' ? 'default' : 'outline'}
          aria-pressed={mode === 'type'}
          onClick={() => changeMode('type')}
        >
          Saisir au clavier
        </Button>
      </div>

      {mode === 'draw' ? (
        <SignaturePad page={page} onChange={setSignature} />
      ) : (
        <TypedSignaturePad page={page} name={typedName} onNameChange={setTypedName} onChange={setSignature} />
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>La signature n’a pas pu être enregistrée</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button type="submit" disabled={!signature || pending}>
          {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : <PenLine />}
          Enregistrer
        </Button>
      </div>
    </form>
  );
}

export function SignatureDialog() {
  const lesson = useSigning();
  const queryClient = useQueryClient();

  const close = useCallback(() => {
    setSigning(undefined);
    // Après la signature (ou une fenêtre expirée), le statut affiché doit être relu.
    void queryClient.invalidateQueries({ queryKey: ['page', '/'] });
    void queryClient.invalidateQueries({ queryKey: scheduleQuery.queryKey });
    if (lesson) void queryClient.invalidateQueries({ queryKey: ['signature', lesson.id] });
  }, [lesson, queryClient]);

  const page = useQuery({
    queryKey: ['signature', lesson?.id],
    queryFn: () => loadSignature(lesson!),
    enabled: Boolean(lesson),
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (page.error instanceof SignatureUnavailableError) {
      toast.error(page.error.message);
      close();
    }
  }, [page.error, close]);

  return (
    <Dialog open={Boolean(lesson)} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Signez votre présence</DialogTitle>
          <DialogDescription>
            Dessinez votre signature ou saisissez votre nom, puis cliquez sur « Enregistrer ».
          </DialogDescription>
        </DialogHeader>

        {page.isPending && (
          <div role="status" className="flex min-h-48 items-center justify-center gap-2 rounded-lg border bg-muted/30">
            <LoaderCircle className="size-5 text-muted-foreground motion-safe:animate-spin" aria-hidden />
            <span className="text-sm text-muted-foreground">Chargement de l’émargement…</span>
          </div>
        )}

        {page.isError && !(page.error instanceof SignatureUnavailableError) && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>Impossible de charger l’émargement</AlertTitle>
            <AlertDescription>
              <p>{page.error instanceof Error ? page.error.message : String(page.error)}</p>
              {page.error instanceof ParseError && (
                <p className="mt-1">La structure de la page d’émargement a peut-être changé.</p>
              )}
              <Button className="mt-3" size="sm" variant="outline" onClick={() => page.refetch()}>
                <RotateCw /> Réessayer
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {page.data && <SignatureSheet key={page.data.href} page={page.data} onSuccess={close} />}
      </DialogContent>
    </Dialog>
  );
}
