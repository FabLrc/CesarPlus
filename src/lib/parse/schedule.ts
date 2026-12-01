import { clean, parseJsonAttr } from './dom';

/** Forme brute des séances injectées par César dans `data-tui-calendar-event-lesson-schedules-value`. */
interface RawLesson {
  uuid: string;
  startDate: number;
  endDate: number;
  remote: boolean;
  lessonType?: string;
  lessonStatus?: string;
  cancelDesc?: string | null;
  description?: string | null;
  teachers?: { firstName?: string; lastName?: string }[];
  rooms?: { name?: string; building?: { name?: string } | null }[];
  schoolSubject?: { uuid: string; name: string } | null;
  planningGroups?: {
    name?: string;
    schoolSubjectLines?: { hours?: number; schoolSubject?: { uuid: string; name: string } }[];
  }[];
  attendanceSheet?: {
    attendanceSheetLines?: {
      planningGroupSubscription?: { studentRegistration?: { uuid?: string } };
      signature?: { signed?: boolean } | null;
      /** Présence validée par le formateur sans signature. */
      attendanceWithoutSignature?: boolean;
      /** La ligne attend une signature de l'étudiant. */
      signingOff?: boolean;
      /** Ouverture de l'émargement (ms, horloge du serveur). */
      createdAt?: number;
    }[];
  } | null;
  teamsOnlineMeetingUrl?: string | null;
}

interface RawOther {
  id: string;
  title?: string;
  type?: string;
  date?: string;
  description?: string | null;
}

export type Signature = 'signed' | 'unsigned' | 'none';

export interface Lesson {
  id: string;
  start: number;
  end: number;
  subjectId: string;
  subjectName: string;
  teachers: string[];
  rooms: string[];
  groups: string[];
  type?: string;
  status?: string;
  cancelled: boolean;
  cancelReason?: string;
  description?: string;
  remote: boolean;
  teamsUrl?: string;
  /** Statut d'émargement de l'étudiant connecté. */
  signature: Signature;
  /** Fin de la fenêtre d'émargement (ms, horloge locale) si l'étudiant doit encore signer. */
  signatureDeadline?: number;
}

export interface Homework {
  id: string;
  title: string;
  due: number;
  description?: string;
}

export interface SubjectPlan {
  id: string;
  name: string;
  plannedHours: number;
}

export interface ScheduleData {
  lessons: Lesson[];
  homework: Homework[];
  subjects: SubjectPlan[];
}

/** « 2026-12-02 23:00:00 » est une heure locale (Europe/Paris) sans fuseau. */
function parseLocalDateTime(value: string): number {
  const [date = '', time = '00:00:00'] = value.split(' ');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm, ss] = time.split(':').map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, ss ?? 0).getTime();
}

function stripTags(html: string): string {
  return clean(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
}

/** Fenêtre d'émargement et décalage d'horloge client − serveur, lus sur le calendrier. */
interface SigningWindow {
  maxMinutes: number;
  clockOffset: number;
}

function toLesson(raw: RawLesson, studentRegistration: string | undefined, signing: SigningWindow | undefined): Lesson {
  const subject = raw.schoolSubject;
  // Un émargement relancé par le formateur ajoute une nouvelle ligne : l'étudiant peut en avoir plusieurs.
  const lines = (raw.attendanceSheet?.attendanceSheetLines ?? []).filter(
    (l) => l.planningGroupSubscription?.studentRegistration?.uuid === studentRegistration,
  );
  const signed = lines.some((l) => l.signature?.signed || l.attendanceWithoutSignature);
  // Même règle que le calendrier de César, ligne par ligne : signature possible jusqu'à `createdAt` + délai maximal.
  const deadlines = signing
    ? lines
        .filter((l) => l.signingOff === true && !l.signature?.signed && !l.attendanceWithoutSignature && l.createdAt !== undefined)
        .map((l) => l.createdAt! + signing.maxMinutes * 60_000 + signing.clockOffset)
    : [];
  const cancelReason = clean(raw.cancelDesc) || undefined;
  const status = clean(raw.lessonStatus) || undefined;
  return {
    id: raw.uuid,
    start: raw.startDate,
    end: raw.endDate,
    subjectId: subject?.uuid ?? 'unknown',
    subjectName: clean(subject?.name) || 'Séance',
    teachers: (raw.teachers ?? []).map((t) => clean(`${t.firstName ?? ''} ${t.lastName ?? ''}`)).filter(Boolean),
    rooms: (raw.rooms ?? [])
      .map((r) => [clean(r.name), clean(r.building?.name)].filter(Boolean).join(' · '))
      .filter(Boolean),
    groups: (raw.planningGroups ?? []).map((g) => clean(g.name)).filter(Boolean),
    type: clean(raw.lessonType) || undefined,
    status,
    cancelled: Boolean(cancelReason) || (status !== undefined && status !== 'Actif'),
    cancelReason,
    description: raw.description ? stripTags(raw.description) || undefined : undefined,
    remote: raw.remote,
    teamsUrl: raw.teamsOnlineMeetingUrl || undefined,
    signature: lines.length === 0 ? 'none' : signed ? 'signed' : 'unsigned',
    signatureDeadline: deadlines.length > 0 ? Math.max(...deadlines) : undefined,
  };
}

/** Le bouton « Émarger » de César n'apparaît qu'une fois la séance commencée. */
export function isSignatureOpen(lesson: Lesson, now: number): boolean {
  return !lesson.cancelled && lesson.signatureDeadline !== undefined && lesson.start <= now && now < lesson.signatureDeadline;
}

/**
 * Build de test (`VITE_SIMULATE_SIGNATURE=1 bun run build`) : la séance en cours attend une signature
 * jusqu'à 5 minutes après le chargement de la page. Sans la variable, la simulation disparaît du build.
 */
const SIMULATED_DEADLINE = import.meta.env.VITE_SIMULATE_SIGNATURE ? Date.now() + 5 * 60_000 : undefined;

function simulateSignature(lesson: Lesson): Lesson {
  const now = Date.now();
  if (SIMULATED_DEADLINE === undefined || lesson.cancelled || lesson.start > now || now >= lesson.end) return lesson;
  return { ...lesson, signature: 'unsigned', signatureDeadline: SIMULATED_DEADLINE };
}

/** Lit un calendrier `tui-calendar` (accueil : vue jour, emploi du temps : année complète). */
export function parseCalendar(doc: ParentNode): ScheduleData | undefined {
  const el = doc.querySelector('[data-controller~="tui-calendar"]');
  if (!el) return undefined;
  const registration = parseJsonAttr<{ uuid?: string }>(el, 'data-tui-calendar-student-registration-value')?.uuid;
  const rawLessons = parseJsonAttr<RawLesson[]>(el, 'data-tui-calendar-event-lesson-schedules-value') ?? [];
  // Heure du serveur (s) au rendu de la page : le document vient d'être chargé quand on le lit.
  const serverTime = parseJsonAttr<number>(el, 'data-tui-calendar-time-server-value');
  const maxMinutes = parseJsonAttr<number>(el, 'data-tui-calendar-max-time-attendance-value');
  const signing =
    serverTime !== undefined && maxMinutes !== undefined ? { maxMinutes, clockOffset: Date.now() - serverTime * 1000 } : undefined;
  const rawOthers = parseJsonAttr<RawOther[]>(el, 'data-tui-calendar-event-others-value') ?? [];

  const subjects = new Map<string, SubjectPlan>();
  for (const lesson of rawLessons) {
    for (const group of lesson.planningGroups ?? []) {
      for (const line of group.schoolSubjectLines ?? []) {
        const subject = line.schoolSubject;
        if (!subject || subjects.has(subject.uuid)) continue;
        subjects.set(subject.uuid, {
          id: subject.uuid,
          name: clean(subject.name),
          plannedHours: line.hours ?? 0,
        });
      }
    }
  }

  return {
    lessons: rawLessons
      .map((l) => simulateSignature(toLesson(l, registration, signing)))
      .sort((a, b) => a.start - b.start),
    homework: rawOthers
      .filter((o) => o.type === 'event_home_work' && o.date)
      .map((o) => ({
        id: o.id,
        title: clean(o.title) || 'Devoir',
        due: parseLocalDateTime(o.date ?? ''),
        description: o.description ? stripTags(o.description) || undefined : undefined,
      }))
      .sort((a, b) => a.due - b.due),
    subjects: [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}
