import { useQuery } from '@tanstack/react-query';
import { loadPage, SessionExpiredError, siteFetch } from '@/app/data';
import {
  ABSENCE_JUSTIFICATION_PATHS,
  type AbsenceJustificationForm,
  type AbsenceJustificationTarget,
  parseJustificationForm,
} from '@/lib/parse/absences';
import { ParseError } from '@/lib/parse/dom';

export const ABSENCES_QUERY_KEY = ['page', '/mes-absences'] as const;

/**
 * César charge la modale de dépôt en GET sur la route du formulaire, avec les absences
 * sélectionnées en paramètres `absences[]` (contrat du contrôleur `submit-confirm`).
 */
export function justificationUrl(target: AbsenceJustificationTarget): string {
  const path = ABSENCE_JUSTIFICATION_PATHS[target.routeName];
  if (!path) throw new ParseError('Mes absences', `la route ${target.routeName}`);
  const search = new URLSearchParams();
  for (const id of target.absences) search.append('absences[]', id);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export function useAbsenceJustification(target: AbsenceJustificationTarget | undefined) {
  return useQuery({
    queryKey: ['absence-justification', target?.routeName, target?.absences.join(',')],
    queryFn: async () => {
      if (!target) throw new Error('Aucune absence sélectionnée.');
      const href = justificationUrl(target);
      const doc = await loadPage(href);
      return parseJustificationForm(doc, new URL(href, location.href).href);
    },
    enabled: Boolean(target && target.absences.length > 0),
    staleTime: 0,
    gcTime: 0,
  });
}

function mutationError(response: Response, doc?: Document): Error {
  const messages = [...(doc?.querySelectorAll('.invalid-feedback, .form-error-message, .alert-danger, .swal2-validation-message') ?? [])]
    .map((element) => element.textContent?.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return new Error(
    [...new Set(messages)].join('\n') || `César a refusé le dépôt du justificatif (${response.status}).`,
  );
}

function payloadMessages(payload: unknown, messages: string[] = []): string[] {
  if (typeof payload === 'string') messages.push(payload);
  else if (Array.isArray(payload)) payload.forEach((entry) => payloadMessages(entry, messages));
  else if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === 'string') messages.push(record.message);
    if (typeof record.error === 'string') messages.push(record.error);
    for (const [key, value] of Object.entries(record)) {
      if (key !== 'message' && key !== 'error') payloadMessages(value, messages);
    }
  }
  return messages;
}

async function readSubmission(response: Response, fallback: string): Promise<string> {
  if (new URL(response.url).pathname.startsWith('/connexion')) {
    location.assign(`/connexion?referer=${encodeURIComponent(location.pathname)}`);
    throw new SessionExpiredError();
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`César a répondu ${response.status} sans confirmation exploitable.`);
    }
    const messages = [...new Set(payloadMessages(payload))];
    if (!response.ok) throw new Error(messages.join('\n') || `César a refusé le dépôt (${response.status}).`);
    return messages[0] ?? fallback;
  }

  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (!response.ok) throw mutationError(response, doc);
  const errors = [...doc.querySelectorAll('.invalid-feedback, .form-error-message, .alert-danger')].map((element) => element.textContent?.trim()).filter(Boolean);
  if (errors.length > 0) throw new Error([...new Set(errors)].join('\n'));
  return fallback;
}

export async function submitAbsenceJustification(form: AbsenceJustificationForm, file: File): Promise<string> {
  const body = new FormData();
  for (const field of form.fields) body.append(field.name, field.value);
  body.append(form.fileField, file, file.name);

  const response = await siteFetch(form.action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json, text/html;q=0.9',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body,
  });
  return readSubmission(response, 'Justificatif envoyé.');
}
