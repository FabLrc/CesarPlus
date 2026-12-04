import { useQuery } from '@tanstack/react-query';
import { withBase, withoutBase } from './base';
import { loadPage, SessionExpiredError, siteFetch } from './data';
import { clean } from '@/lib/parse/dom';
import {
  type NewsData,
  parseNews,
  parseSupportForm,
  parseSupportList,
  type SupportFormData,
} from '@/lib/parse/support';

export const SUPPORT_LIST_HREF = '/demandes-de-support';
export const SUPPORT_NEW_HREF = '/demandes-de-support/nouveau';

/** Liste des demandes. Les lignes ne sont présentes que si César les a rendues dans la page. */
export function useSupportRequests() {
  return useQuery({
    queryKey: ['page', SUPPORT_LIST_HREF],
    queryFn: async () => parseSupportList(await loadPage(SUPPORT_LIST_HREF)),
  });
}

/** Formulaire d'origine : champs, options, jeton CSRF et contraintes de fichiers. */
export function useSupportForm() {
  return useQuery({
    queryKey: ['page', SUPPORT_NEW_HREF],
    queryFn: async () => parseSupportForm(await loadPage(SUPPORT_NEW_HREF), SUPPORT_NEW_HREF),
  });
}

export function useNewsPage(href: string) {
  return useQuery<NewsData>({
    queryKey: ['page', href],
    queryFn: async () => parseNews(await loadPage(href)),
  });
}

export interface SupportDraft {
  values: Record<string, string>;
  files: File[];
}

export interface SupportSubmission {
  message: string;
  /** URL vers laquelle César a redirigé après l'enregistrement. */
  href: string;
}

/** Contrôles identiques à l'aide affichée par César, avant l'envoi. */
export function validateSupportFiles(files: File[], form: SupportFormData): string[] {
  const { extensions, maxSizeMb } = form.files;
  const errors: string[] = [];
  for (const file of files) {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (extensions.length && !extensions.includes(extension)) {
      errors.push(`« ${file.name} » n’est pas au format autorisé (${extensions.map((value) => `.${value}`).join(', ')}).`);
    }
    if (maxSizeMb !== undefined && file.size > maxSizeMb * 1024 * 1024) {
      errors.push(`« ${file.name} » dépasse ${maxSizeMb} Mo.`);
    }
  }
  return errors;
}

function serverErrors(doc: Document): string[] {
  const form = doc.querySelector('form[name="support_request"]');
  if (!form) return [];
  return [
    ...new Set(
      [...form.querySelectorAll('.invalid-feedback, .form-error-message, .text-danger, .alert-danger, [role="alert"]')]
        .filter((element) => !element.closest('.swal2-container'))
        .map((element) => clean(element.textContent))
        .filter(Boolean),
    ),
  ];
}

/** POST multipart du formulaire d'origine ; les champs désactivés (identité) ne sont pas renvoyés. */
export async function submitSupportRequest(form: SupportFormData, draft: SupportDraft): Promise<SupportSubmission> {
  const body = new FormData();
  for (const field of form.fields) {
    if (field.disabled) continue;
    body.set(field.name, draft.values[field.name] ?? field.value);
  }
  draft.files.forEach((file, index) => {
    const field = form.files.field.includes('__name__')
      ? form.files.field.replace('__name__', String(index))
      : `${form.files.field}[${index}]`;
    body.append(field, file, file.name);
  });

  const response = await siteFetch(form.action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'text/html' },
    body,
  });

  const finalUrl = new URL(response.url, location.href);
  if (withoutBase(finalUrl.pathname).startsWith('/connexion')) {
    location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
    throw new SessionExpiredError();
  }

  const html = await response.text();
  const result = new DOMParser().parseFromString(html, 'text/html');
  const errors = serverErrors(result);
  if (!response.ok || errors.length > 0) {
    throw new Error(errors.join('\n') || `César a refusé la demande (${response.status}).`);
  }

  const formPath = withoutBase(new URL(form.action, location.href).pathname);
  if (withoutBase(finalUrl.pathname) === formPath) {
    throw new Error('César a renvoyé le formulaire sans confirmation.');
  }

  return {
    message: clean(result.querySelector('.alert-success')?.textContent) || 'Demande de support envoyée.',
    href: withoutBase(finalUrl.pathname) + finalUrl.search,
  };
}
