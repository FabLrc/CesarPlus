import { attr, ParseError, text } from './dom';

export interface CourseRow {
  id: string;
  name: string;
  href: string;
  teachers: string[];
  group: string;
  ama: { label: string; href?: string };
}

export interface CoursesData {
  rows: CourseRow[];
  /** Nombre total annoncé par César (« 24 résultat(s) ») ; la liste n'en contient que la 1re page (50). */
  total: number;
}

export function parseCourses(doc: Document): CoursesData {
  if (!doc.querySelector('#courseList, #myCourseListResults')) throw new ParseError('Mes cours', 'la liste des cours');
  const rows = [...doc.querySelectorAll('#courseList tbody tr')].map((tr) => {
    const cells = [...tr.querySelectorAll(':scope > td')];
    const link = cells[0]?.querySelector('a[href]');
    const href = link?.getAttribute('href') ?? '';
    const amaCell = cells[3];
    return {
      id: href.split('/').filter(Boolean).pop() ?? href,
      name: text(link ?? cells[0]),
      href,
      teachers: text(cells[1]).split(/\s*,\s*/).filter(Boolean),
      group: text(cells[2]),
      ama: { label: text(amaCell), href: attr(amaCell?.querySelector('a'), 'href') },
    };
  });
  const totalText = text(doc.querySelector('#myCourseListResults small'));
  const total = Number.parseInt(totalText, 10);
  return { rows, total: Number.isFinite(total) ? total : rows.length };
}
