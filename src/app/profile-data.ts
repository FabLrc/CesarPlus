import { useQuery } from '@tanstack/react-query';
import { withBase, withoutBase } from './base';
import { loadPage, queryClient, SessionExpiredError, siteFetch } from './data';
import {
  formFields,
  type ProfileForm,
  parseProfileDocument,
} from '@/lib/parse/profile';

export function useProfilePage(pathname: string) {
  return useQuery({
    queryKey: ['profile', pathname],
    queryFn: async () => parseProfileDocument(await loadPage(pathname), pathname),
  });
}

export type ProfileFormValue = string | boolean | string[] | File | undefined;

function collectBody(form: ProfileForm, values: Record<string, ProfileFormValue>): URLSearchParams | FormData {
  const entries: [string, string][] = [];
  const files: [string, File][] = [];
  const add = (name: string, value: string) => entries.push([name, value]);

  for (const field of form.hidden) {
    if (!field.disabled) add(field.name, field.value);
  }
  for (const field of formFields(form)) {
    if (field.disabled) continue;
    const value = values[field.name];
    switch (field.kind) {
      case 'checkbox':
        if (value === true) add(field.name, field.value || 'on');
        break;
      case 'radio':
        if (value === field.value) add(field.name, field.value);
        break;
      case 'file':
        if (value instanceof File) files.push([field.name, value]);
        break;
      case 'select':
        if (field.multiple && Array.isArray(value)) {
          for (const entry of value) add(field.name, entry);
        } else if (typeof value === 'string' && !field.multiple) {
          add(field.name, value);
        }
        break;
      default:
        if (typeof value === 'string') add(field.name, value);
    }
  }
  if (form.submitName) add(form.submitName, form.submitValue ?? form.submitLabel);

  const body = files.length > 0 ? new FormData() : new URLSearchParams();
  for (const [name, value] of entries) body.append(name, value);
  if (body instanceof FormData) for (const [name, file] of files) body.append(name, file, file.name);
  return body;
}

interface MutationPayload {
  message?: string;
  errors?: unknown;
  success?: { message?: string } | { message?: string }[];
  error?: { message?: string };
}

function payloadMessages(payload: MutationPayload): string[] {
  const messages: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === 'string') messages.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') {
      if ('message' in value && typeof value.message === 'string') messages.push(value.message);
      else Object.values(value).forEach(collect);
    }
  };
  collect(payload.errors);
  if (payload.message) messages.push(payload.message);
  if (payload.error?.message) messages.push(payload.error.message);
  return [...new Set(messages)];
}

/** Messages d'erreur que Symfony réaffiche dans la page renvoyée par le POST. */
function serverErrors(doc: Document): string[] {
  const selectors =
    '.alert-danger, .invalid-feedback, .form-error-message, .form-errors, .has-error .help-block, .text-danger, form ul > li';
  const messages = [...doc.querySelectorAll(selectors)]
    .map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    .filter(Boolean);
  return [...new Set(messages)];
}

export async function submitProfileForm(
  form: ProfileForm,
  values: Record<string, ProfileFormValue>,
): Promise<string> {
  const body = collectBody(form, values);
  const response = await siteFetch(form.action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'text/html, application/json',
      ...(body instanceof URLSearchParams ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body,
  });
  if (withoutBase(new URL(response.url).pathname).startsWith('/connexion')) {
    location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
    throw new SessionExpiredError();
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    const payload = (await response.json()) as MutationPayload;
    const messages = payloadMessages(payload);
    if (!response.ok || payload.error) throw new Error(messages.join('\n') || `César a répondu ${response.status}.`);
    const success = Array.isArray(payload.success) ? payload.success : [payload.success];
    return payload.message ?? (success.map((entry) => entry?.message).filter(Boolean).join('\n') || 'Modifications enregistrées.');
  }

  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const errors = serverErrors(doc);
  if (errors.length > 0) throw new Error(errors.join('\n'));
  if (!response.ok) throw new Error(`César a répondu ${response.status} pour ${form.action}.`);
  return doc.querySelector('.alert-success')?.textContent?.replace(/\s+/g, ' ').trim() || 'Modifications enregistrées.';
}

interface UploadPayload {
  success?: { title?: string; message?: string };
  error?: { message?: string };
}

/** Envoi de la photo de profil : route utilisée par le contrôleur Stimulus de César. */
export async function uploadProfilePicture(file: File, fileUserId?: string): Promise<string> {
  const body = new FormData();
  body.append('file', file, file.name);
  body.append('fileTypologyReference', 'waiting-identity-picture');
  if (fileUserId) body.append('fileUser', fileUserId);
  const response = await siteFetch('/fichiers/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    body,
  });
  if (withoutBase(new URL(response.url).pathname).startsWith('/connexion')) {
    location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(withoutBase(location.pathname) + location.search)}`);
    throw new SessionExpiredError();
  }
  let payload: UploadPayload;
  try {
    payload = (await response.json()) as UploadPayload;
  } catch {
    throw new Error(`César a répondu ${response.status} sans confirmation exploitable.`);
  }
  if (!response.ok || payload.error) {
    throw new Error(payload.error?.message ?? `César a refusé la photo (${response.status}).`);
  }
  return payload.success?.message ?? 'Photo de profil envoyée.';
}

/** Relit la sous-page après une écriture : jetons CSRF et valeurs affichées changent. */
export async function refreshProfilePage(pathname: string): Promise<void> {
  await queryClient.refetchQueries({ queryKey: ['profile', pathname] });
}
