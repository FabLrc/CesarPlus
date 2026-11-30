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

function toLesson(raw: RawLesson, studentRegistration: string | undefined): Lesson {
  const subject = raw.schoolSubject;
  const line = raw.attendanceSheet?.attendanceSheetLines?.find(
    (l) => l.planningGroupSubscription?.studentRegistration?.uuid === studentRegistration,
  );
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
    signature: line ? (line.signature?.signed ? 'signed' : 'unsigned') : 'none',
  };
}

/** Lit un calendrier `tui-calendar` (accueil : vue jour, emploi du temps : année complète). */
export function parseCalendar(doc: ParentNode): ScheduleData | undefined {
  const el = doc.querySelector('[data-controller~="tui-calendar"]');
  if (!el) return undefined;
  const registration = parseJsonAttr<{ uuid?: string }>(el, 'data-tui-calendar-student-registration-value')?.uuid;
  const rawLessons = parseJsonAttr<RawLesson[]>(el, 'data-tui-calendar-event-lesson-schedules-value') ?? [];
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
    lessons: rawLessons.map((l) => toLesson(l, registration)).sort((a, b) => a.start - b.start),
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
