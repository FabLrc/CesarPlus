import { attr, text } from './dom';

export interface LoginData {
  /** Cible du POST d'origine (Symfony `form_login`). */
  action: string;
  usernameField: string;
  passwordField: string;
  /** Jeton CSRF, URL de retour… : renvoyés tels quels. */
  hidden: { name: string; value: string }[];
  /** Connexion Microsoft (compte école), si proposée. */
  microsoft?: { href: string; icon?: string; label: string };
  resetHref?: string;
  /** Messages d'erreur affichés par la page (identifiants invalides…). */
  errors: string[];
}

export function parseLogin(doc: Document): LoginData {
  const password = doc.querySelector<HTMLInputElement>('form input[type="password"]');
  const form = password?.closest('form');
  const username = form?.querySelector<HTMLInputElement>('input[type="text"], input[type="email"]');
  const microsoft = form?.querySelector('a[href*="microsoftonline"]');

  // Les popups SweetAlert (`role="alert"` en mode toast) sont relayées par `useSiteAlerts` :
  // leur texte brut mêlerait le message aux libellés des boutons (« × … OKNoCancel »).
  const errors = [...doc.querySelectorAll('.alert, [role="alert"], .invalid-feedback, .text-danger')]
    .filter((el) => !el.closest('.swal2-container'))
    .filter((el) => !form?.contains(el) || el.closest('.alert, [role="alert"]'))
    .map(text)
    .filter(Boolean);

  return {
    action: form?.getAttribute('action') || '/connexion',
    usernameField: username?.getAttribute('name') ?? '_username',
    passwordField: password?.getAttribute('name') ?? '_password',
    hidden: [...(form?.querySelectorAll<HTMLInputElement>('input[type="hidden"][name]') ?? [])].map((input) => ({
      name: input.name,
      value: input.getAttribute('value') ?? '',
    })),
    microsoft: microsoft
      ? {
          href: microsoft.getAttribute('href') ?? '',
          icon: attr(microsoft.querySelector('img'), 'src'),
          label: text(microsoft),
        }
      : undefined,
    resetHref: doc.querySelector('a[href*="reinitialisation"]')?.getAttribute('href') ?? undefined,
    errors: [...new Set(errors)],
  };
}
