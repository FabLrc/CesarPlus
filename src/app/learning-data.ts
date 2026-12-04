import { useQuery } from '@tanstack/react-query';
import { withBase, withoutBase } from './base';
import { text } from '@/lib/parse/dom';
import { parseAma } from '@/lib/parse/ama';
import { parseBookletPage, type BookletPage } from '@/lib/parse/booklet';
import { loadPage, SessionExpiredError, siteFetch } from './data';

export function useAma(href: string) {
  return useQuery({ queryKey: ['page', href], queryFn: async () => parseAma(await loadPage(href), href) });
}

export function useBooklet(href: string) {
  return useQuery<BookletPage>({
    queryKey: ['page', href],
    queryFn: async () => parseBookletPage(await loadPage(href), href),
  });
}

export interface AmaSubmitResult {
  /** Page vers laquelle César redirige après l'enregistrement, si elle diffère. */
  redirect?: string;
}

export interface BookletSubmitResult {
  /** Page vers laquelle César redirige après l'enregistrement, si elle diffère. */
  redirect?: string;
}

function responseErrors(doc: Document): string[] {
  return [
    ...new Set(
      [
        ...doc.querySelectorAll('.invalid-feedback, .alert-danger, .form-error-message'),
      ]
        .map((element) => text(element))
        .filter(Boolean),
    ),
  ];
}

/**
 * POST d'un formulaire de livret, champ pour champ, avec les champs cachés et le jeton CSRF
 * relus dans la page. Les erreurs de validation retournées par César sont conservées.
 */
export async function submitBooklet(action: string, body: FormData): Promise<BookletSubmitResult> {
  const response = await siteFetch(action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'text/html' },
    body,
  });

  const finalUrl = new URL(response.url);
  if (withoutBase(finalUrl.pathname).startsWith('/connexion')) {
    location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
    throw new SessionExpiredError();
  }
  if (!response.ok) throw new Error(`César a répondu ${response.status} à l'envoi du livret.`);

  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const errors = responseErrors(doc);
  if (errors.length > 0) throw new Error(errors.join('\n'));

  const redirect = withoutBase(finalUrl.pathname) + finalUrl.search;
  return redirect === withoutBase(location.pathname) + location.search ? {} : { redirect };
}

/**
 * POST du formulaire d'appréciation, champ pour champ, avec le jeton CSRF lu dans la page.
 * César peut répondre par une redirection (suivie par `fetch`) ou par le formulaire rouvert :
 * ses erreurs de validation sont alors relues pour ne pas annoncer un succès trompeur.
 */
export async function submitAma(action: string, body: FormData): Promise<AmaSubmitResult> {
  const response = await siteFetch(action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'text/html' },
    body,
  });

  const finalUrl = new URL(response.url);
  if (withoutBase(finalUrl.pathname).startsWith('/connexion')) {
    location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
    throw new SessionExpiredError();
  }
  if (!response.ok) throw new Error(`César a répondu ${response.status} à l’envoi de l’appréciation.`);

  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const errors = responseErrors(doc);
  if (errors.length > 0) throw new Error(errors.join('\n'));

  const redirect = withoutBase(finalUrl.pathname) + finalUrl.search;
  return redirect === withoutBase(location.pathname) + location.search ? {} : { redirect };
}
