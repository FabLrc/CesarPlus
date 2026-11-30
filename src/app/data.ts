import { QueryClient, queryOptions, useQuery } from '@tanstack/react-query';
import { parseAbsences } from '@/lib/parse/absences';
import { parseCourses } from '@/lib/parse/courses';
import { ParseError } from '@/lib/parse/dom';
import { parseFiles } from '@/lib/parse/files';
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
  const url = new URL(path, location.href).href;
  // `window.content` peut aussi désigner un élément `id="content"` de la page : on vérifie la méthode.
  return typeof globalThis.content?.fetch === 'function' ? globalThis.content.fetch(url, init) : fetch(url, init);
}

export async function loadPage(href: string): Promise<Document> {
  if (initial?.href === href) {
    const { doc } = initial;
    initial = undefined;
    return doc;
  }
  const response = await siteFetch(href, { credentials: 'same-origin', headers: { Accept: 'text/html' } });
  if (new URL(response.url).pathname.startsWith('/connexion')) {
    location.assign(`/connexion?referer=${encodeURIComponent(location.pathname)}`);
    throw new SessionExpiredError();
  }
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

export function useCourses(enabled = true) {
  return useQuery({
    queryKey: ['page', '/mes-cours'],
    queryFn: async () => parseCourses(await loadPage('/mes-cours')),
    enabled,
  });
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

export function useFiles() {
  return useQuery({
    queryKey: ['page', '/profil/fichiers'],
    queryFn: async () => parseFiles(await loadPage('/profil/fichiers')),
  });
}

export function useGrades() {
  return useQuery({ queryKey: ['page', '/mes-notes'], queryFn: async () => parseGrades(await loadPage('/mes-notes')) });
}
