/**
 * Données fictives de la démo. Aucune valeur ne provient de César : identité, matières,
 * notes, absences et fichiers sont inventés pour la présentation publique.
 */

export const NOW = Date.now();

export function jsonAttr(value: unknown): string {
  return JSON.stringify(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function svgDataUri(label: string, from: string, to: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
    <rect width="96" height="96" rx="48" fill="url(#g)"/>
    <text x="48" y="58" font-family="system-ui,sans-serif" font-size="30" font-weight="600" fill="white" text-anchor="middle">${label}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const STUDENT = {
  userId: '0f0f0f0f-1111-4111-8111-111111111111',
  registrationId: '1a1a1a1a-2222-4222-8222-222222222222',
  firstName: 'Camille',
  lastName: 'Moreau',
  name: 'Camille Moreau',
  username: 'etu.cmoreau',
  email: 'camille.moreau@cesar.example',
  phone: '06 12 34 56 78',
  program: 'M2 Développement logiciel',
  group: 'Groupe A',
  avatar: svgDataUri('CM', '#0f766e', '#0ea5e9'),
};

export interface Subject {
  id: string;
  code: string;
  name: string;
  teacher: string;
  teacherEmail: string;
  room: string;
  plannedHours: number;
}

export const SUBJECTS: Subject[] = [
  {
    id: 'a1b2c3d4-1111-4111-8111-111111111111',
    code: 'E42',
    name: 'E42 Optimisations performances backend',
    teacher: 'Nadia Benali',
    teacherEmail: 'nadia.benali@cesar.example',
    room: 'B204',
    plannedHours: 60,
  },
  {
    id: 'a1b2c3d4-2222-4222-8222-222222222222',
    code: 'E31',
    name: 'E31 Architecture cloud',
    teacher: 'Yann Lefèvre',
    teacherEmail: 'yann.lefevre@cesar.example',
    room: 'A112',
    plannedHours: 45,
  },
  {
    id: 'a1b2c3d4-3333-4333-8333-333333333333',
    code: 'E27',
    name: 'E27 Sécurité applicative',
    teacher: 'Sofia Haddad',
    teacherEmail: 'sofia.haddad@cesar.example',
    room: 'B310',
    plannedHours: 30,
  },
  {
    id: 'a1b2c3d4-4444-4444-8444-444444444444',
    code: 'E18',
    name: 'E18 Gestion de projet agile',
    teacher: 'Marc Dubois',
    teacherEmail: 'marc.dubois@cesar.example',
    room: 'C101',
    plannedHours: 25,
  },
  {
    id: 'a1b2c3d4-5555-4555-8555-555555555555',
    code: 'E09',
    name: 'E09 Anglais professionnel',
    teacher: 'Emma Clarke',
    teacherEmail: 'emma.clarke@cesar.example',
    room: 'D204',
    plannedHours: 20,
  },
];

const TUTOR = {
  name: 'Yann Lefèvre',
  email: 'yann.lefevre@cesar.example',
  phone: '01 23 45 67 89',
  avatar: svgDataUri('YL', '#7c3aed', '#db2777'),
};

const COMPANY_TUTOR = {
  name: 'Sarah Nguyen',
  email: 'sarah.nguyen@atlas.example',
  phone: '06 98 76 54 32',
  avatar: svgDataUri('SN', '#b45309', '#f59e0b'),
};

export const LIVE_LESSON_ID = 'b1b2c3d4-6666-4666-8666-666666666666';

const LESSON_IDS = [
  'b1b2c3d4-0001-4001-8001-000000000001',
  'b1b2c3d4-0002-4002-8002-000000000002',
  'b1b2c3d4-0003-4003-8003-000000000003',
  'b1b2c3d4-0004-4004-8004-000000000004',
  'b1b2c3d4-0005-4005-8005-000000000005',
  'b1b2c3d4-0006-4006-8006-000000000006',
];

function monday(at: number): Date {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

function weekAt(at: number, day: number, hour: number, minute = 0): number {
  const date = monday(at);
  date.setDate(date.getDate() + day);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
}

function localDateTime(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

export function weekday(ms: number): string {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(ms);
}

export function dayMonth(ms: number): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(ms);
}

export function shortDate(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${String(date.getFullYear()).slice(-2)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function rawLesson(subject: Subject, id: string, start: number, end: number, live = false) {
  const [firstName = '', ...lastName] = subject.teacher.split(' ');
  return {
    uuid: id,
    startDate: start,
    endDate: end,
    remote: false,
    lessonType: 'Séance de cours',
    lessonStatus: 'Actif',
    cancelDesc: null,
    description: live
      ? '<p>Atelier encadré : préparez votre rendu et émarguez votre présence.</p>'
      : `<p>${subject.name} — apportez votre ordinateur.</p>`,
    teachers: [{ firstName, lastName: lastName.join(' ') }],
    rooms: [{ name: subject.room, building: { name: 'Campus Rivoli' } }],
    schoolSubject: { uuid: subject.id, name: subject.name },
    planningGroups: [
      {
        name: STUDENT.group,
        schoolSubjectLines: [
          { hours: subject.plannedHours, schoolSubject: { uuid: subject.id, name: subject.name } },
        ],
      },
    ],
    attendanceSheet: live
      ? {
          attendanceSheetLines: [
            {
              planningGroupSubscription: { studentRegistration: { uuid: STUDENT.registrationId } },
              signature: null,
              attendanceWithoutSignature: false,
              signingOff: true,
              createdAt: NOW,
            },
          ],
        }
      : null,
    teamsOnlineMeetingUrl: null,
  };
}

export const LESSONS = [
  rawLesson(SUBJECTS[0]!, LESSON_IDS[0]!, weekAt(NOW, 0, 9), weekAt(NOW, 0, 12)),
  rawLesson(SUBJECTS[1]!, LESSON_IDS[1]!, weekAt(NOW, 0, 14), weekAt(NOW, 0, 17)),
  rawLesson(SUBJECTS[2]!, LESSON_IDS[2]!, weekAt(NOW, 1, 9), weekAt(NOW, 1, 11)),
  rawLesson(SUBJECTS[0]!, LESSON_IDS[3]!, weekAt(NOW, 2, 9), weekAt(NOW, 2, 12, 30)),
  rawLesson(SUBJECTS[3]!, LESSON_IDS[4]!, weekAt(NOW, 3, 14), weekAt(NOW, 3, 17)),
  rawLesson(SUBJECTS[4]!, LESSON_IDS[5]!, weekAt(NOW, 4, 9), weekAt(NOW, 4, 11)),
  // Séance volontairement en cours : la démo montre le bandeau et la modale d'émargement.
  rawLesson(SUBJECTS[0]!, LIVE_LESSON_ID, NOW - 15 * 60_000, NOW + 8 * 3_600_000, true),
].sort((a, b) => a.startDate - b.startDate);

export const HOMEWORK = [
  {
    id: 'homework-1',
    title: 'Rendu du projet — API de réservation',
    due: NOW + 2 * 86_400_000,
    description: 'Déposer le dépôt Git et le rapport de performance.',
  },
  {
    id: 'homework-2',
    title: 'Étude de cas — sécurité applicative',
    due: NOW + 4 * 86_400_000,
    description: 'Analyser les failles du scénario fourni.',
  },
  {
    id: 'homework-3',
    title: 'Présentation — architecture cloud',
    due: NOW + 7 * 86_400_000,
    description: 'Préparer 10 diapositives et la démonstration.',
  },
];

const RAW_HOMEWORK = HOMEWORK.map((homework) => ({
  id: homework.id,
  title: homework.title,
  type: 'event_home_work',
  date: localDateTime(homework.due),
  description: `<p>${homework.description}</p>`,
}));

export function calendarMarkup(view: 'day' | 'year', title: string): string {
  return `<div class="card"><div class="card-body"><h5>${title}</h5>
    <div data-controller="tui-calendar" data-tui-calendar-target="calendar"
      data-tui-calendar-config-value="${jsonAttr({ defaultView: view, isReadOnly: true })}"
      data-tui-calendar-school-subjects-value="[]"
      data-tui-calendar-event-lesson-schedules-value="${jsonAttr(LESSONS)}"
      data-tui-calendar-event-others-value="${jsonAttr(RAW_HOMEWORK)}"
      data-tui-calendar-student-registration-value="${jsonAttr({ uuid: STUDENT.registrationId })}"
      data-tui-calendar-time-server-value="${Math.floor(NOW / 1000)}"
      data-tui-calendar-max-time-attendance-value="480"></div>
  </div></div>`;
}

export interface PersonDemo {
  title: string;
  name: string;
  email: string;
  phone?: string;
  program?: string;
  group?: string;
  avatar: string;
  badge?: string;
}

export function personCard(person: PersonDemo): string {
  return `<div class="card"><div class="card-body">
    <h5>${person.title}</h5>
    <p class="fw-bold">${person.name}</p>
    <img class="rounded-circle" src="${person.avatar}" alt="" width="96" height="96">
    <p><i class="bi bi-envelope"></i> <a href="mailto:${person.email}">${person.email}</a></p>
    ${person.phone ? `<p><i class="bi bi-phone"></i> <a href="tel:${person.phone.replace(/\s+/g, '')}">${person.phone}</a></p>` : ''}
    ${person.program ? `<p><i class="bi bi-book"></i> ${person.program}</p>` : ''}
    ${person.group ? `<p><i class="bi bi-briefcase"></i> ${person.group}</p>` : ''}
    ${person.badge ? `<span class="badge bg-success">${person.badge}</span>` : ''}
  </div></div>`;
}

export const PEOPLE = {
  student: personCard({
    title: 'Étudiant',
    name: STUDENT.name,
    email: STUDENT.email,
    phone: STUDENT.phone,
    program: STUDENT.program,
    group: STUDENT.group,
    avatar: STUDENT.avatar,
    badge: 'Alternance',
  }),
  schoolTutor: personCard({
    title: 'Tuteur école',
    name: TUTOR.name,
    email: TUTOR.email,
    phone: TUTOR.phone,
    program: 'Référent pédagogique',
    avatar: TUTOR.avatar,
  }),
  companyTutor: personCard({
    title: 'Maître d’apprentissage',
    name: COMPANY_TUTOR.name,
    email: COMPANY_TUTOR.email,
    phone: COMPANY_TUTOR.phone,
    program: 'Atlas Systems',
    group: 'Tutrice en entreprise',
    avatar: COMPANY_TUTOR.avatar,
  }),
};

export const NEWS = [
  {
    id: 'c1b2c3d4-7777-4777-8777-777777777777',
    title: 'Le laboratoire cloud ouvre ses portes',
    image: svgDataUri('CLOUD', '#0ea5e9', '#6366f1'),
    paragraphs: [
      'Le nouveau laboratoire cloud est disponible pour tous les étudiants en M2. Vous y trouverez des environnements Kubernetes et des jeux de données pour vos projets.',
      'Une permanence est organisée chaque jeudi de 14 h à 17 h en salle A112.',
    ],
  },
  {
    id: 'c1b2c3d4-8888-4888-8888-888888888888',
    title: 'Semaine des métiers : appel à volontaires',
    image: svgDataUri('MÉTIERS', '#f59e0b', '#ef4444'),
    paragraphs: [
      'La semaine des métiers aura lieu du 15 au 19 décembre. Les étudiants peuvent présenter leur alternance sur un stand.',
      'Inscriptions auprès du bureau des relations entreprises avant le 10 décembre.',
    ],
  },
];

export const SUPPORT_TYPES = [
  { value: 'technical', label: 'Problème technique' },
  { value: 'scolarite', label: 'Scolarité' },
  { value: 'stage', label: 'Alternance / stage' },
];
