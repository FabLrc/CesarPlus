import { attr, parseJsonAttr, ParseError, text } from './dom';

export interface FileLink {
  name: string;
  href: string;
}

export interface FileUpload {
  action: string;
  typologyReference: string;
  fileUser?: string;
  fileOwner?: string;
  /** `data-file-id-to-replace` / `data-event-lesson-schedule` de l'input : le contrôleur de César les relaie tels quels. */
  fileToReplace?: string;
  eventLessonSchedule?: string;
  extensions: string[];
  maxSizeMb?: number;
}

export interface PersonalFile {
  id: string;
  name: string;
  href: string;
}

export interface PersonalFileGroup {
  kind: 'personal';
  title: string;
  file?: PersonalFile;
  /** Jeton propre au bouton de suppression (différent de celui du formulaire de dépôt). */
  deleteToken?: string;
  upload: FileUpload;
}

export interface ReadonlyFileGroup {
  kind: 'files';
  title: string;
  files: FileLink[];
  note?: string;
}

/** Composant Symfony UX Live « Student:Files:… » : l'action ouvre la génération de l'attestation. */
export interface LiveComponent {
  name: string;
  url: string;
  props: Record<string, unknown>;
  action: string;
  buttonLabel: string;
}

export interface LiveDialog {
  title?: string;
  paragraphs: string[];
  links: FileLink[];
  actions: { label: string; action: string }[];
}

export interface CertificateGroup {
  kind: 'certificate';
  title: string;
  note?: string;
  /** Absent quand César affiche seulement une indisponibilité (aucun bouton). */
  component?: LiveComponent;
}

export type FileGroup = PersonalFileGroup | ReadonlyFileGroup | CertificateGroup;

export interface FileSection {
  title: string;
  groups: FileGroup[];
  note?: string;
}

export interface FilesData {
  tabs: { label: string; href: string; active: boolean }[];
  sections: FileSection[];
}

/** Endpoint confirmé du contrôleur dropzone pour un dépôt `pepal_file` simple. */
export const PERSONAL_FILE_UPLOAD = '/fichiers/upload';

/** Remonte du titre `h3` jusqu'à l'enfant direct du bloc de section : c'est le conteneur du groupe. */
function groupContainer(h3: Element, sectionBody: Element): Element {
  let el = h3;
  while (el.parentElement && el.parentElement !== sectionBody) el = el.parentElement;
  return el;
}

function uploadConstraints(group: Element): { extensions: string[]; maxSizeMb?: number } {
  const help = text(group.querySelector('.form-help'));
  const extensions = /Extensions autorisées\s*:\s*(.*?)\s*(?:<br|Taille maximale|$)/i.exec(help)?.[1];
  const maxSize = /Taille maximale autorisée\s*:\s*(\d+)M/i.exec(help)?.[1];
  return {
    extensions: extensions?.split(',').map((extension) => extension.trim().toLowerCase()).filter(Boolean) ?? [],
    maxSizeMb: maxSize ? Number(maxSize) : undefined,
  };
}

function parsePersonalGroup(h3: Element, group: Element): PersonalFileGroup | undefined {
  const form = group.querySelector('form[name="pepal_file"]');
  if (!form) return undefined;

  const input = form.querySelector('input[type="file"][name]');
  const wrapper = form.querySelector('[data-wrapper-file]');
  const link = wrapper?.querySelector('a[href]') ?? form.querySelector('a[href]');
  const deleteButton = form.querySelector('button[data-file-id]');
  const href = attr(link, 'href') ?? '';
  const id =
    attr(wrapper, 'data-wrapper-file') ??
    attr(deleteButton, 'data-file-id') ??
    /\/uploads\/[^/]+\/([0-9a-f-]+)\.[a-z0-9]+/i.exec(href)?.[1] ??
    '';

  return {
    kind: 'personal',
    title: text(h3),
    file: href
      ? {
          id,
          name:
            text(link) ||
            attr(wrapper?.querySelector('[title]'), 'title') ||
            text(wrapper?.querySelector('.text-truncate')) ||
            text(h3),
          href,
        }
      : undefined,
    deleteToken: attr(deleteButton, 'data-csrf-token'),
    upload: {
      action: attr(form, 'action') ?? PERSONAL_FILE_UPLOAD,
      typologyReference: attr(input, 'data-typology-reference') ?? '',
      fileUser: attr(input, 'data-file-user'),
      fileOwner: attr(input, 'data-file-owner'),
      fileToReplace: attr(input, 'data-file-id-to-replace'),
      eventLessonSchedule: attr(input, 'data-event-lesson-schedule'),
      ...uploadConstraints(group),
    },
  };
}

function linkName(link: Element, group: Element): string {
  const own = text(link);
  if (own && !/^Télécharger$/i.test(own)) return own;
  const row = link.closest('.d-flex') ?? group;
  return attr(row.querySelector('[title]'), 'title') || text(row.querySelector('.text-truncate')) || text(group.querySelector('h3'));
}

function parseReadonlyGroup(h3: Element, group: Element): ReadonlyFileGroup {
  const seen = new Set<string>();
  const files: FileLink[] = [];
  for (const link of group.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href') ?? '';
    if (!href || seen.has(href)) continue;
    if (!/\/uploads\/|disposition=attachment/.test(href)) continue;
    seen.add(href);
    files.push({ name: linkName(link, group), href });
  }
  return {
    kind: 'files',
    title: text(h3),
    files,
    note: text(group.querySelector('.bd-callout')) || undefined,
  };
}

function parseCertificateGroup(h3: Element, group: Element): CertificateGroup {
  const live = group.querySelector('[data-controller~="live"][data-live-url-value]');
  const button = group.querySelector('button[data-live-action-param], button[data-action-name]');
  const url = attr(live, 'data-live-url-value');
  const note = text(group.querySelector('.bd-callout')) || undefined;

  if (!live || !button || !url) return { kind: 'certificate', title: text(h3), note };

  return {
    kind: 'certificate',
    title: text(h3),
    note,
    component: {
      name: attr(live, 'data-live-name-value') ?? text(h3),
      url,
      props: parseJsonAttr<Record<string, unknown>>(live, 'data-live-props-value') ?? {},
      action: attr(button, 'data-live-action-param') ?? attr(button, 'data-action-name') ?? 'openModal',
      buttonLabel: text(button) || 'Générer une attestation',
    },
  };
}

export function parseFiles(doc: Document): FilesData {
  if (!doc.querySelector('main h2')) throw new ParseError('Mes fichiers', 'les sections de fichiers');
  const tabs = [...doc.querySelectorAll('main .nav-pills a.nav-link')].map((a) => ({
    label: text(a),
    href: a.getAttribute('href') ?? '',
    active: (a.getAttribute('class') ?? '').includes('active'),
  }));

  const sections = [...doc.querySelectorAll('main h2')].map((heading) => {
    const body = heading.parentElement as Element;
    const title = text(heading);
    const groups = [...body.querySelectorAll('h3')].map((h3) => {
      const group = groupContainer(h3, body);
      const personal = parsePersonalGroup(h3, group);
      if (personal) return personal;
      if (group.querySelector('[data-controller~="live"]')) return parseCertificateGroup(h3, group);
      return parseReadonlyGroup(h3, group);
    });
    return {
      title,
      groups,
      note: groups.length ? undefined : text(body.querySelector('p.text-muted')) || undefined,
    } satisfies FileSection;
  });

  return { tabs, sections };
}
