import { attr, clean, ParseError, text } from './dom';

export interface CourseFile {
  kind: 'file';
  id: string;
  name: string;
  href: string;
  owner: string;
  addedAt: string;
}

export interface CourseFolder {
  kind: 'folder';
  id: string;
  name: string;
  owner: string;
  addedAt: string;
  children: CourseDocument[];
}

export type CourseDocument = CourseFile | CourseFolder;

export interface CourseSubmission {
  id: string;
  name: string;
  createdAt: string;
  href: string;
  deleteToken?: string;
}

export interface CourseUpload {
  action: string;
  fileField: string;
  fields: { name: string; value: string }[];
  extensions: string[];
  maxSizeMb?: number;
}

export interface CourseHomework {
  id: string;
  title: string;
  owner: string;
  groups: string;
  status: string;
  open: boolean;
  description: string;
  attachments: CourseFile[];
  submissions: CourseSubmission[];
  upload?: CourseUpload;
}

export interface CourseTeacher {
  name: string;
  email: string;
}

export interface CourseDetailData {
  title: string;
  rootFolderId: string;
  groups: string;
  teachers: CourseTeacher[];
  documents: CourseDocument[];
  documentSort: { name?: string; owner?: string; addedAt?: string };
  documentPages: { label: string; href: string; active: boolean }[];
  homework: CourseHomework[];
  evaluations: { label: string; href?: string }[];
}

const DATE_PATTERN = /\b\d{2}\/\d{2}\/\d{2}\s+\d{2}:\d{2}\b/;

function parseFile(element: Element): CourseFile {
  const link = element.querySelector('a[href*="/uploads/"]');
  return {
    kind: 'file',
    id: attr(element, 'data-file') ?? '',
    name: attr(element, 'data-file-name') || text(element.querySelector('.pepalfile-document-file')),
    href: attr(link, 'href') ?? '',
    owner: text(element.querySelector('.pepalfile-document-user')),
    addedAt: DATE_PATTERN.exec(text(element))?.[0] ?? '',
  };
}

function parseDocuments(frame: Element): CourseDocument[] {
  const roots: CourseDocument[] = [];
  const folders = new Map<string, CourseFolder>();

  for (const element of frame.querySelectorAll('[data-folder]')) {
    const id = attr(element, 'data-folder');
    if (!id) continue;
    const folder: CourseFolder = {
      kind: 'folder',
      id,
      name: attr(element.querySelector('[data-folder-name]'), 'data-folder-name') || text(element.querySelector('.pepalfile-document-folder')),
      owner: text(element.querySelector(':scope > .accordion-header ~ .pepalfile-document-user')),
      addedAt: DATE_PATTERN.exec(text(element.querySelector(':scope > .accordion-header')?.parentElement ?? element))?.[0] ?? '',
      children: [],
    };
    folders.set(id, folder);
  }

  for (const element of frame.querySelectorAll('[data-folder]')) {
    const id = attr(element, 'data-folder');
    const folder = id ? folders.get(id) : undefined;
    if (!folder) continue;
    const parent = attr(element, 'data-parent');
    const siblings = parent ? folders.get(parent)?.children : undefined;
    if (siblings) siblings.push(folder);
    else roots.push(folder);
  }

  for (const element of frame.querySelectorAll('[data-file]')) {
    const file = parseFile(element);
    const parent = element.closest('[data-folder]')?.getAttribute('data-folder');
    const siblings = parent ? folders.get(parent)?.children : undefined;
    if (siblings) siblings.push(file);
    else roots.push(file);
  }

  return roots;
}

function cardByHeader(root: Element, heading: string): Element | undefined {
  return [...root.querySelectorAll('.card')].find((card) => text(card.querySelector(':scope > .card-header')) === heading);
}

function parseUpload(form: Element | null): CourseUpload | undefined {
  if (!form) return undefined;
  const help = text(form.querySelector('.form-help'));
  const extensions = /Extensions autorisées\s*:\s*(.*?)\s*-\s*Taille maximale/i.exec(help)?.[1];
  const maxSize = /Taille maximale autorisée\s*:\s*(\d+)M/i.exec(help)?.[1];
  return {
    action: attr(form, 'action') ?? '',
    fileField: attr(form.querySelector('input[type="file"][name]'), 'name') ?? 'multiple_upload_files[file][]',
    fields: [...form.querySelectorAll('input[type="hidden"][name]')].map((input) => ({
      name: input.getAttribute('name') ?? '',
      value: input.getAttribute('value') ?? '',
    })),
    extensions: extensions?.split(',').map((extension) => extension.trim().toLowerCase()).filter(Boolean) ?? [],
    maxSizeMb: maxSize ? Number(maxSize) : undefined,
  };
}

function parseAttachmentRow(row: Element): CourseFile {
  const cells = [...row.querySelectorAll(':scope > td')];
  const href = attr(row.querySelector('a[href*="/uploads/"]'), 'href') ?? '';
  return {
    kind: 'file',
    id: /\/uploads\/[^/]+\/([0-9a-f-]+)\./i.exec(href)?.[1] ?? '',
    name: text(cells[0]),
    href,
    owner: text(cells[2]),
    addedAt: text(cells[1]),
  };
}

function parseHomework(frame: Element): CourseHomework {
  const item = frame.querySelector(':scope > [data-exercice-id], :scope > [data-teacher--course--edit-exercice-exercice-id-value]') ?? frame;
  const id = frame.id.replace(/^event-homework-/, '');
  const button = item.querySelector(':scope > .accordion-header .accordion-button');
  const heading = text(button);
  const status = [...(button?.querySelectorAll('span') ?? [])].map(text).find((value) => /Dépôt (?:ouvert|fermé)/.test(value)) ?? '';
  const form = item.querySelector('form[name="multiple_upload_files"]');
  const description = text(cardByHeader(item, 'Description')?.querySelector(':scope > .card-body'));
  const documents = cardByHeader(item, 'Fichiers joints par le formateur');

  return {
    id,
    title: text(button?.querySelector('.h6')),
    owner: /Propriétaire\s*:\s*(.*?)(?:Groupes planning|$)/.exec(heading)?.[1]?.trim() ?? '',
    groups: /Groupes planning\s*:\s*(.*?)(?:Dépôt|$)/.exec(heading)?.[1]?.trim() ?? '',
    status: clean(status.replace(/jusqu'a\s+/i, "jusqu’à ")),
    open: Boolean(form),
    description: description === 'Aucune description' ? '' : description,
    attachments: [
      ...(documents?.querySelectorAll('[data-file]') ?? []),
      ...(documents?.querySelectorAll('tbody tr') ?? []),
    ]
      .filter((element) => element.matches('[data-file]') || element.querySelector('a[href*="/uploads/"]'))
      .map((element) => (element.matches('[data-file]') ? parseFile(element) : parseAttachmentRow(element))),
    submissions: [...item.querySelectorAll('[id^="files-render-"] tbody tr')].map((row) => {
      const cells = [...row.querySelectorAll(':scope > td')];
      const link = row.querySelector('a[href*="/uploads/"]');
      const href = attr(link, 'href') ?? '';
      const deleteButton = row.querySelector('button[data-file-id]');
      return {
        id: attr(deleteButton, 'data-file-id') ?? /\/uploads\/[^/]+\/([0-9a-f-]+)\./i.exec(href)?.[1] ?? '',
        name: text(cells[0]),
        createdAt: text(cells[1]),
        href,
        deleteToken: attr(deleteButton, 'data-csrf-token'),
      };
    }),
    upload: parseUpload(form),
  };
}

export function parseCourse(doc: Document): CourseDetailData {
  const heading = doc.querySelector('main .pagetitle h1');
  const documentFrame = doc.querySelector('#teacher_documents');
  if (!heading || !documentFrame) throw new ParseError('Détail du cours', 'les documents de cours');

  const info = doc.querySelector('main > .card > p');
  let groupText = '';
  for (const node of info?.childNodes ?? []) {
    if (node.nodeName === 'BR') break;
    groupText += node.textContent ?? '';
  }
  const homeworkRoot = doc.querySelector('#my_course_exercices');
  const evaluationHeading = [...doc.querySelectorAll('main h5.card-title')].find((h) => text(h) === 'Évaluations');
  const evaluationBody = evaluationHeading?.closest('.card-body')?.querySelector(':scope > .row');
  const evaluationLinks = [...(evaluationBody?.querySelectorAll('a[href]') ?? [])].map((link) => ({
    label: text(link),
    href: attr(link, 'href'),
  }));
  const sortLinks = [...documentFrame.querySelectorAll('a.sortable[title]')];
  const sortHref = (title: string) => attr(sortLinks.find((link) => text(link) === title), 'href');

  return {
    title: text(heading).replace(/^Mes cours\s*-\s*/i, ''),
    rootFolderId: attr(documentFrame.closest('[data-container-folder]'), 'data-container-folder') ?? '',
    groups: clean(groupText).replace(/^Groupes planning\s*:\s*/i, ''),
    teachers: [...(info?.querySelectorAll('a[href^="mailto:"]') ?? [])].map((link) => ({
      name: clean(link.previousSibling?.textContent)
        .replace(/^Formateurs\s*:\s*/i, '')
        .replace(/^,\s*/, '')
        .replace(/[-,]\s*$/, '')
        .trim(),
      email: attr(link, 'href')?.replace(/^mailto:/, '') ?? text(link),
    })),
    documents: parseDocuments(documentFrame),
    documentSort: { name: sortHref('Nom'), owner: sortHref('Propriétaire'), addedAt: sortHref('Ajouté le') },
    documentPages: [...documentFrame.querySelectorAll('.pagination a[href]')].map((link) => ({
      label: text(link) || attr(link, 'aria-label') || attr(link, 'title') || 'Page',
      href: attr(link, 'href') ?? '',
      active: attr(link, 'aria-current') === 'page' || link.parentElement?.classList.contains('active') === true,
    })),
    homework: [...(homeworkRoot?.querySelectorAll(':scope turbo-frame[id^="event-homework-"]') ?? [])].map(parseHomework),
    evaluations:
      evaluationLinks.length > 0
        ? evaluationLinks
        : text(evaluationBody)
          ? [{ label: text(evaluationBody) }]
          : [],
  };
}
