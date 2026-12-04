import { keepPreviousData, QueryClient, queryOptions, useQuery } from '@tanstack/react-query';
import { withBase, withoutBase } from './base';
import { parseAbsences } from '@/lib/parse/absences';
import { parseCourse, type CourseUpload } from '@/lib/parse/course';
import { parseCourses, type CoursesPagination } from '@/lib/parse/courses';
import { ParseError } from '@/lib/parse/dom';
import { parseGrades } from '@/lib/parse/grades';
import { parseHome } from '@/lib/parse/home';
import { type Lesson, parseCalendar } from '@/lib/parse/schedule';
import { parseStudent } from '@/lib/parse/student';
import { assignSubjectColors } from '@/lib/subject-colors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60_000,
      // L'emploi du temps pèse plusieurs Mo : pas de rechargement à chaque retour sur l'onglet.
      refetchOnWindowFocus: false,
      // Une page dont la structure a changé ne se corrigera pas en la relisant.
      retry: (count, error) => count < 1 && !(error instanceof ParseError),
    },
  },
});

let initial: { href: string; doc: Document } | undefined;

/** Le document chargé par le navigateur sert la première requête de la même page (pas de double chargement). */
export function setInitialDocument(href: string, doc: Document) {
  initial = { href, doc };
}

export class SessionExpiredError extends Error {
  constructor() {
    super('Session César expirée');
  }
}

declare global {
  /** Firefox : fenêtre de la page vue depuis le content script. Absente de Chrome. */
  var content: Pick<Window, 'fetch'> | undefined;
}

/**
 * Requête vers César telle que la page l'enverrait. Dans un content script Firefox, le `fetch` global
 * ne résout pas les chemins relatifs et part sans l'en-tête `Origin` de la page : `content.fetch` est
 * celui de la page. Chrome n'a pas `content` et son `fetch` se comporte déjà ainsi.
 */
export function siteFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = new URL(withBase(path), location.href).href;
  // `window.content` peut aussi désigner un élément `id="content"` de la page : on vérifie la méthode.
  return typeof globalThis.content?.fetch === 'function' ? globalThis.content.fetch(url, init) : fetch(url, init);
}

/** Session César perdue : on renvoie vers la connexion, sous le préfixe d'hébergement s'il y en a un. */
function sessionExpired(response: Response): boolean {
  if (!withoutBase(new URL(response.url).pathname).startsWith('/connexion')) return false;
  const referer = withoutBase(location.pathname) + location.search;
  location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(referer)}`);
  return true;
}

/**
 * Messages lisibles d'une réponse JSON de dépôt. Une erreur Symfony brute
 * (`{type, title, status, detail}`) ne livre que son `detail` : l'URL RFC et le titre générique n'aident pas.
 */
export function payloadMessages(payload: unknown, messages: string[] = []): string[] {
  if (typeof payload === 'string') messages.push(payload);
  else if (Array.isArray(payload)) payload.forEach((entry) => payloadMessages(entry, messages));
  else if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.type === 'string' && typeof record.detail === 'string') {
      messages.push(record.detail);
      return messages;
    }
    if (typeof record.message === 'string') messages.push(record.message);
    if (typeof record.error === 'string') messages.push(record.error);
    for (const [key, value] of Object.entries(record)) {
      if (key !== 'message' && key !== 'error') payloadMessages(value, messages);
    }
  }
  return messages;
}

export async function loadPage(href: string): Promise<Document> {
  if (initial?.href === href) {
    const { doc } = initial;
    initial = undefined;
    return doc;
  }
  const response = await siteFetch(href, { credentials: 'same-origin', headers: { Accept: 'text/html' } });
  if (sessionExpired(response)) throw new SessionExpiredError();
  if (!response.ok) throw new Error(`César a répondu ${response.status} pour ${href}`);
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}

/** Options partagées : la palette de commandes exporte le calendrier sans passer par la page. */
export const scheduleQuery = queryOptions({
  queryKey: ['page', '/emploi-du-temps'],
  queryFn: async () => {
    const schedule = parseCalendar(await loadPage('/emploi-du-temps'));
    if (!schedule) throw new ParseError('Emploi du temps', 'le calendrier');
    // Les séances sont triées par date : ordre d'apparition chronologique, puis matières sans séance.
    assignSubjectColors([...schedule.lessons.map((l) => l.subjectId), ...schedule.subjects.map((s) => s.id)]);
    return schedule;
  },
  staleTime: 10 * 60_000,
});

export function useSchedule() {
  return useQuery(scheduleQuery);
}

/** César ne prévient pas : un émargement ouvert pendant la séance ne reste signable que quelques minutes. */
const SIGNATURE_POLL_MS = 60_000;

/** Relit l'accueil chaque minute pendant les séances du jour, sinon attend le début de la prochaine. */
function homePollInterval(today: Lesson[] | undefined): number | false {
  const now = Date.now();
  const pending = today?.filter((l) => !l.cancelled && l.end > now) ?? [];
  if (pending.length === 0) return false;
  return Math.max(SIGNATURE_POLL_MS, Math.min(...pending.map((l) => l.start)) - now);
}

export function useHome() {
  return useQuery({
    queryKey: ['page', '/'],
    queryFn: async () => parseHome(await loadPage('/')),
    refetchInterval: (query) => homePollInterval(query.state.data?.today),
    // La relecture périodique s'arrête quand l'onglet est masqué : au retour, l'accueil est relu s'il a vieilli.
    refetchOnWindowFocus: true,
  });
}

/** Relit une page de la liste via l'action `goToPage` du LiveComponent de César. */
async function loadCoursesPage(pagination: CoursesPagination, page: number) {
  const body = new FormData();
  body.append(
    'data',
    JSON.stringify({
      props: pagination.live.props,
      updated: {},
      args: { page: String(page) },
    }),
  );
  const response = await siteFetch(`${pagination.live.url}/${encodeURIComponent(pagination.live.action)}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/vnd.live-component+html',
      'X-Requested-With': 'XMLHttpRequest',
      'X-Live-Url': withoutBase(location.pathname) + location.search,
    },
    body,
  });

  if (sessionExpired(response)) throw new SessionExpiredError();
  if (!response.ok) throw new Error(`César a refusé la page ${page} (${response.status}).`);
  return parseCourses(new DOMParser().parseFromString(await response.text(), 'text/html'));
}

export function useCourses(page = 1, pagination?: CoursesPagination, enabled = true) {
  return useQuery({
    queryKey: page === 1 ? ['page', '/mes-cours'] : ['page', '/mes-cours', page],
    queryFn: async () => (page === 1 ? parseCourses(await loadPage('/mes-cours')) : loadCoursesPage(pagination!, page)),
    enabled: enabled && (page === 1 || Boolean(pagination)),
    placeholderData: keepPreviousData,
  });
}

export function useCourse(href: string) {
  return useQuery({
    queryKey: ['page', href],
    queryFn: async () => parseCourse(await loadPage(href)),
  });
}

interface MutationPayload {
  message?: string;
  errors?: Record<string, unknown>;
  success?: { message?: string } | { message?: string }[];
  error?: { message?: string };
}

async function readMutationResponse(response: Response): Promise<MutationPayload> {
  if (sessionExpired(response)) throw new SessionExpiredError();
  let payload: MutationPayload;
  try {
    payload = (await response.json()) as MutationPayload;
  } catch {
    throw new Error(`César a répondu ${response.status} sans confirmation exploitable.`);
  }
  if (!response.ok || payload.error) {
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
    throw new Error([...new Set(messages)].join('\n') || `César a refusé la modification (${response.status}).`);
  }
  return payload;
}

export async function submitCourseHomework(upload: CourseUpload, files: File[]): Promise<string> {
  const body = new FormData();
  for (const field of upload.fields) body.append(field.name, field.value);
  for (const file of files) body.append(upload.fileField, file, file.name);
  const response = await siteFetch(upload.action, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-PepalJS-Header': 'POST', Accept: 'application/json' },
    body,
  });
  const payload = await readMutationResponse(response);
  const successes = Array.isArray(payload.success) ? payload.success : [payload.success];
  return payload.message ?? (successes.map((entry) => entry?.message).filter(Boolean).join('\n') || 'Rendu mis à jour.');
}

export async function deleteCourseSubmission(id: string, token: string): Promise<string> {
  const body = new FormData();
  body.append('_token', token);
  const response = await siteFetch(`/fichiers/${encodeURIComponent(id)}/supprimer`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-PepalJS-Header': 'POST', Accept: 'application/json' },
    body,
  });
  const payload = await readMutationResponse(response);
  const success = Array.isArray(payload.success) ? payload.success[0] : payload.success;
  return success?.message ?? 'Rendu supprimé.';
}

export function useAbsences() {
  return useQuery({
    queryKey: ['page', '/mes-absences'],
    queryFn: async () => parseAbsences(await loadPage('/mes-absences')),
  });
}

export function useStudent() {
  return useQuery({
    queryKey: ['page', '/fiche-etudiant'],
    queryFn: async () => parseStudent(await loadPage('/fiche-etudiant')),
  });
}


export function useGrades() {
  return useQuery({ queryKey: ['page', '/mes-notes'], queryFn: async () => parseGrades(await loadPage('/mes-notes')) });
}
