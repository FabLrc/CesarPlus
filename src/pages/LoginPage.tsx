import { AlertCircle, LoaderCircle } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Logo } from '@/components/logo';
import { ShaderBackground } from '@/components/shader-background';
import { ThemeToggle } from '@/components/theme-toggle';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/spotlight-card';
import { CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { LoginData } from '@/lib/parse/login';

/** Les messages de César (SweetAlert) sont repris dans nos notifications ; l'original reste masqué. */
function useSiteAlerts() {
  useEffect(() => {
    const seen = new WeakSet<Element>();
    const relay = (container: Element) => {
      if (seen.has(container)) return;
      seen.add(container);
      // SweetAlert remplit son contenu juste après l'insertion dans le DOM.
      setTimeout(() => {
        const message = [...container.querySelectorAll('.swal2-title, .swal2-html-container')]
          .map((el) => el.textContent?.trim())
          .filter(Boolean)
          .join(' — ');
        if (!message) return;
        if (container.querySelector('.swal2-success')) toast.success(message);
        else if (container.querySelector('.swal2-info, .swal2-question')) toast.info(message);
        else toast.error(message);
      }, 50);
    };
    for (const container of document.querySelectorAll('.swal2-container')) relay(container);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.matches('.swal2-container')) relay(node);
        }
      }
    });
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
  }, []);
}

export function LoginPage({ data }: { data: LoginData }) {
  const [pending, setPending] = useState(false);
  useSiteAlerts();

  // Retour arrière depuis le cache du navigateur : le formulaire redevient utilisable.
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  // Envoi natif (POST + redirection) : le site garde la main sur l'authentification et le jeton CSRF.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const field = event.currentTarget.elements.namedItem(data.usernameField);
    if (field instanceof HTMLInputElement) field.value = field.value.trim();
    setPending(true);
  };

  return (
    <div className="relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-background p-4">
      <ShaderBackground interactive />
      <div className="absolute inset-0 -z-10 bg-background/20" aria-hidden />
      <ThemeToggle className="absolute top-4 right-4" />

      <div className="page-enter flex w-full max-w-sm flex-col gap-6">
        <a href="/" aria-label="César+ — accueil" className="mx-auto text-[#031d1e] dark:text-white">
          <Logo className="h-16 w-auto" />
        </a>

        <SpotlightCard className="shadow-xs">
          <CardHeader className="text-center">
            <h1 className="text-xl leading-none font-semibold">Connexion</h1>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {data.errors.map((message) => (
              <Alert key={message} variant="destructive">
                <AlertCircle />
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            ))}

            <form method="post" action={data.action} onSubmit={onSubmit} className="flex flex-col gap-4">
              {data.hidden.map((field) => (
                <input key={field.name} type="hidden" name={field.name} defaultValue={field.value} />
              ))}
              <div className="flex flex-col gap-2">
                <label htmlFor="cesar-plus-username" className="text-sm font-medium">
                  Identifiant
                </label>
                <Input
                  id="cesar-plus-username"
                  name={data.usernameField}
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  autoFocus
                />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="cesar-plus-password" className="text-sm font-medium">
                  Mot de passe
                </label>
                <Input id="cesar-plus-password" name={data.passwordField} type="password" autoComplete="current-password" required />
              </div>
              <Button type="submit" disabled={pending}>
                {pending && <LoaderCircle className="animate-spin" />} Connexion
              </Button>
            </form>

            {data.microsoft && (
              <>
                <div className="flex items-center gap-3 text-xs text-muted-foreground uppercase">
                  <span className="h-px flex-1 bg-border" />
                  ou
                  <span className="h-px flex-1 bg-border" />
                </div>
                <Button variant="outline" asChild>
                  <a href={data.microsoft.href}>
                    {data.microsoft.icon && <img src={data.microsoft.icon} alt="" className="size-4" />}
                    {data.microsoft.label || 'Connexion avec votre email école'}
                  </a>
                </Button>
              </>
            )}
          </CardContent>
        </SpotlightCard>

        {data.resetHref && (
          <a href={data.resetHref} className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Mot de passe oublié ?
          </a>
        )}
      </div>
    </div>
  );
}
