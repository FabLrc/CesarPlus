import { attr, ParseError, parseJsonAttr, text } from './dom';

export interface CourseRow {
  id: string;
  name: string;
  href: string;
  teachers: string[];
  group: string;
  ama: { label: string; href?: string };
}

export interface CoursesPagination {
  page: number;
  totalPages: number;
  live: {
    url: string;
    props: Record<string, unknown>;
    action: string;
  };
}

export interface CoursesData {
  rows: CourseRow[];
  /** Nombre total annoncé par César (« 24 résultat(s) ») ; rows ne contient que la page courante. */
  total: number;
  pagination?: CoursesPagination;
}

function parsePagination(doc: Document): CoursesPagination | undefined {
  const pagination = doc.querySelector('#myCourseListResults .pagination');
  const component = pagination?.closest('[data-live-name-value]');
  if (!pagination || !component) return undefined;

  const buttons = [...pagination.querySelectorAll('button[data-live-action-param="goToPage"]')];
  if (buttons.length === 0) return undefined;

  const active = pagination.querySelector('.active');
  const page = Number.parseInt(text(active), 10) || 1;
  const lastTitle = buttons
    .map((button) => button.getAttribute('data-bs-title') ?? button.getAttribute('title') ?? '')
    .find((title) => /Dernière page/i.test(title));
  const totalPages =
    Number(/(\d+)/.exec(lastTitle ?? '')?.[1]) ||
    Math.max(page, ...buttons.map((button) => Number.parseInt(text(button), 10)).filter(Number.isFinite));
  const url = attr(component, 'data-live-url-value');
  const props = parseJsonAttr<Record<string, unknown>>(component, 'data-live-props-value');
  const action = attr(buttons[0], 'data-live-action-param');
  if (!url || !props || !action) return undefined;

  return { page, totalPages, live: { url, props, action } };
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
  return {
    rows,
    total: Number.isFinite(total) ? total : rows.length,
    pagination: parsePagination(doc),
  };
}
