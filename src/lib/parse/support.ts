import { attr, clean, parseJsonAttr, ParseError, text } from './dom';

/* ------------------------------------------------------------------ *
 * Demandes de support
 * ------------------------------------------------------------------ */

export interface SupportOption {
  value: string;
  label: string;
}

export type SupportColumnKind = 'subject' | 'type' | 'status' | 'date' | 'text';

export interface SupportColumn {
  key: string;
  label: string;
  kind: SupportColumnKind;
}

export interface SupportRequestRow {
  id: string;
  href?: string;
  /** Texte de chaque cellule, dans l'ordre des colonnes. */
  cells: string[];
  subject: string;
  type?: string;
  status?: string;
  /** Horodatage lu dans la colonne de date, si elle est reconnue. */
  createdAt?: number;
}

export interface SupportListData {
  title: string;
  types: SupportOption[];
  searchPlaceholder?: string;
  /** Message affiché par César à la place du tableau (« Veuillez appliquer les filtres… »). */
  note?: string;
  columns: SupportColumn[];
  rows: SupportRequestRow[];
}

export type SupportFieldType = 'text' | 'email' | 'select' | 'textarea' | 'hidden';

export interface SupportField {
  type: SupportFieldType;
  name: string;
  id?: string;
  label: string;
  value: string;
  placeholder?: string;
  required: boolean;
  disabled: boolean;
  maxLength?: number;
  options?: SupportOption[];
}

export interface SupportFormData {
  title: string;
  intro?: string;
  action: string;
  method: 'post';
  /** Champs du formulaire Symfony, dans l'ordre du document. */
  fields: SupportField[];
  submitLabel: string;
  cancelHref: string;
  files: {
    /** Nom exact du champ (`support_request[files][__name__]`). */
    field: string;
    label: string;
    help?: string;
    extensions: string[];
    maxSizeMb?: number;
  };
}

const FILTER_COLUMN: [RegExp, SupportColumnKind][] = [
  [/date|cré|créé|création|modifi|maj/i, 'date'],
  [/^type|catégorie/i, 'type'],
  [/statut|état/i, 'status'],
  [/objet|sujet|titre|demande|libellé/i, 'subject'],
];

/** « 12/03/2026 », « 12/03/26 14:30 » ou « 2026-03-12 » → horodatage local. */
function parseDate(value: string): number | undefined {
  const slash = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[ T](\d{1,2}):(\d{2}))?/.exec(value);
  if (slash) {
    const day = Number(slash[1]);
    const month = Number(slash[2]);
    const rawYear = Number(slash[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    if (day && month && year) {
      return new Date(year, month - 1, day, Number(slash[4] ?? 0), Number(slash[5] ?? 0)).getTime();
    }
  }
  const iso = /(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(value);
  if (!iso) return undefined;
  const year = Number(iso[1]);
  const month = Number(iso[2]);
  const day = Number(iso[3]);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day, Number(iso[4] ?? 0), Number(iso[5] ?? 0)).getTime();
}

/**
 * Liste des demandes de support. Les lignes ne sont présentes que si César les a rendues dans le
 * document (après filtrage) : le tableau est alors relu tel quel, sans requête supplémentaire.
 */
export function parseSupportList(doc: Document): SupportListData {
  const main = doc.querySelector('main');
  const title = text(main?.querySelector('.pagetitle h1'));
  if (!main || !title) throw new ParseError('Demandes de support', 'le tableau des demandes');

  const typeSelect = main.querySelector<HTMLSelectElement>('select[name*="requestType"]');
  const types: SupportOption[] = (typeSelect ? [...typeSelect.options] : [])
    .filter((option) => option.value !== '')
    .map((option) => ({ value: option.value, label: text(option) || option.value }));

  const search = main.querySelector<HTMLInputElement>('input[name*="searchText"]');
  const note = text(main.querySelector('#supportRequestListNoSearch')) || undefined;

  const table = main.querySelector('table');
  const headers = [...(table?.querySelectorAll('thead th') ?? [])].map((th) => text(th));
  const bodyRows = [...(table?.querySelectorAll('tbody tr') ?? [])].filter(
    (tr) => tr.querySelectorAll(':scope > td').length > 0,
  );
  const cellCount = Math.max(headers.length, ...bodyRows.map((tr) => tr.querySelectorAll(':scope > td').length), 0);

  const columns: SupportColumn[] = Array.from({ length: cellCount }, (_, index) => {
    const label = headers[index] || `Colonne ${index + 1}`;
    const kind = FILTER_COLUMN.find(([pattern]) => pattern.test(label))?.[1] ?? 'text';
    return { key: `col-${index}`, label, kind };
  });
  const typeIndex = columns.findIndex((column) => column.kind === 'type');
  const statusIndex = columns.findIndex((column) => column.kind === 'status');
  const dateIndex = columns.findIndex((column) => column.kind === 'date');
  const subjectIndex = columns.findIndex((column) => column.kind === 'subject');

  const rows: SupportRequestRow[] = bodyRows.map((tr, index) => {
    const cellElements = [...tr.querySelectorAll(':scope > td')];
    const cells = cellElements.map((cell) => text(cell));
    const link = (subjectIndex >= 0 ? cellElements[subjectIndex] : undefined)?.querySelector('a[href]') ??
      tr.querySelector('a[href]');
    const type = typeIndex >= 0 ? cells[typeIndex] : undefined;
    return {
      id:
        attr(tr, 'data-id') ??
        attr(tr, 'data-support-request-id') ??
        attr(link, 'href') ??
        `row-${index}`,
      href: safeHref(attr(link, 'href')),
      cells,
      subject: (subjectIndex >= 0 ? cells[subjectIndex] : cells[0]) || `Demande ${index + 1}`,
      type: type
        ? types.find(
            (option) =>
              option.label.toLowerCase() === clean(type).toLowerCase() ||
              option.value.toLowerCase() === clean(type).toLowerCase(),
          )?.value ?? type
        : undefined,
      status: statusIndex >= 0 ? cells[statusIndex] : undefined,
      createdAt: dateIndex >= 0 ? parseDate(cells[dateIndex] ?? '') : undefined,
    };
  });

  return {
    title,
    types,
    searchPlaceholder: attr(search, 'placeholder'),
    note,
    columns,
    rows,
  };
}

function fieldLabel(element: Element, form: Element): string {
  const id = element.getAttribute('id');
  if (id) {
    const label = [...form.querySelectorAll('label')].find((candidate) => candidate.getAttribute('for') === id);
    if (label) return text(label);
  }
  return clean(element.getAttribute('aria-label')) || clean(element.getAttribute('placeholder'));
}

function formFields(form: Element): SupportField[] {
  const fields: SupportField[] = [];
  for (const element of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    'input[name], select[name], textarea[name]',
  )) {
    const name = element.getAttribute('name');
    if (!name) continue;
    if (element instanceof HTMLInputElement && ['file', 'submit', 'reset', 'button'].includes(element.type)) continue;

    const disabled = element.hasAttribute('disabled');
    const required = element.hasAttribute('required');
    const label = fieldLabel(element, form) || name;
    const common = {
      name,
      id: element.getAttribute('id') ?? undefined,
      label,
      required,
      disabled,
      value: element.value,
    };

    if (element instanceof HTMLSelectElement) {
      fields.push({
        ...common,
        type: 'select',
        options: [...element.options]
          .filter((option) => option.value !== '')
          .map((option) => ({ value: option.value, label: text(option) || option.value })),
      });
    } else if (element instanceof HTMLTextAreaElement) {
      fields.push({
        ...common,
        type: 'textarea',
        placeholder: element.getAttribute('placeholder') ?? undefined,
        maxLength: element.maxLength > 0 ? element.maxLength : undefined,
      });
    } else if (element.type === 'hidden') {
      fields.push({ ...common, type: 'hidden' });
    } else {
      fields.push({
        ...common,
        type: element.type === 'email' ? 'email' : 'text',
        placeholder: element.getAttribute('placeholder') ?? undefined,
        maxLength: element.maxLength > 0 ? element.maxLength : undefined,
      });
    }
  }
  return fields;
}

function fileFieldName(form: Element, prototypeElement: Element | null): string {
  const prototype = prototypeElement?.getAttribute('data-prototype');
  if (prototype) {
    const parsed = new DOMParser().parseFromString(prototype, 'text/html');
    const name = parsed.querySelector('input[type="file"][name]')?.getAttribute('name');
    if (name) return name;
  }
  const input = form.querySelector<HTMLInputElement>('input[type="file"][name]');
  return input?.getAttribute('name') ?? 'support_request[files][__name__]';
}

/** Formulaire de création : identité affichée mais désactivée, champs et jeton Symfony conservés. */
export function parseSupportForm(doc: Document, href: string): SupportFormData {
  const form = doc.querySelector('main form[name="support_request"]') ?? doc.querySelector('main form[enctype*="multipart"]');
  if (!form) throw new ParseError('Formulaire de support', 'le formulaire de demande');

  const fields = formFields(form);
  const fileContainer = form.querySelector('[data-prototype], [data-form-collection-target="collectionContainer"]');
  const helpId = attr(fileContainer, 'aria-describedby');
  const help = (helpId ? doc.getElementById(helpId) : null) ?? fileContainer?.nextElementSibling ?? null;
  const helpText = text(help) || undefined;
  const extensions = [
    ...new Set(
      [...(helpText ?? '').matchAll(/\.([a-z0-9]{2,5})/gi)].map((match) => (match[1] ?? '').toLowerCase()).filter(Boolean),
    ),
  ];
  const maxSizeMb = /(\d+(?:[.,]\d+)?)\s*(?:Mo|MB|Mio)/i.exec(helpText ?? '')?.[1]?.replace(',', '.');

  return {
    title: text(doc.querySelector('main .pagetitle h1')) || 'Formulaire de support',
    intro: text(form.closest('.card')?.querySelector('.alert')) || undefined,
    action: safeHref(form.getAttribute('action')?.trim() || href) ?? href,
    method: 'post',
    fields,
    submitLabel: text(form.querySelector('button[type="submit"]')) || 'Enregistrer',
    cancelHref: safeHref(attr(form.querySelector('a[href]'), 'href')) ?? '/demandes-de-support',
    files: {
      field: fileFieldName(form, fileContainer),
      label: text(form.querySelector('fieldset legend')) || 'Fichiers',
      help: helpText,
      extensions: extensions.length ? extensions : ['jpg', 'png', 'docx', 'pdf'],
      maxSizeMb: maxSizeMb ? Number(maxSizeMb) : undefined,
    },
  };
}

/* ------------------------------------------------------------------ *
 * Actualités (Editor.js)
 * ------------------------------------------------------------------ */

export type RichNode =
  | { kind: 'text'; text: string }
  | { kind: 'break' }
  | { kind: 'strong'; children: RichNode[] }
  | { kind: 'em'; children: RichNode[] }
  | { kind: 'underline'; children: RichNode[] }
  | { kind: 'strike'; children: RichNode[] }
  | { kind: 'code'; children: RichNode[] }
  | { kind: 'mark'; children: RichNode[] }
  | { kind: 'sup' | 'sub'; children: RichNode[] }
  | { kind: 'link'; href: string; external: boolean; children: RichNode[] };

export interface NewsListItem {
  content: RichNode[];
  children: NewsListItem[];
}

export type NewsBlock =
  | { type: 'paragraph'; content: RichNode[] }
  | { type: 'heading'; level: 2 | 3 | 4; content: RichNode[] }
  | { type: 'list'; ordered: boolean; items: NewsListItem[] }
  | { type: 'quote'; content: RichNode[]; caption?: string }
  | { type: 'image'; src: string; alt: string; caption?: string }
  | { type: 'code'; code: string }
  | { type: 'table'; rows: RichNode[][][]; withHeadings: boolean }
  | { type: 'checklist'; items: { content: RichNode[]; checked: boolean }[] }
  | { type: 'warning'; title: string; content: RichNode[] }
  | { type: 'divider' };

export interface NewsData {
  title: string;
  blocks: NewsBlock[];
}

const DROPPED_TAGS: Record<string, true> = {
  SCRIPT: true,
  STYLE: true,
  IFRAME: true,
  OBJECT: true,
  EMBED: true,
  FORM: true,
  INPUT: true,
  BUTTON: true,
  META: true,
  LINK: true,
};
type RichMarkKind = 'strong' | 'em' | 'underline' | 'strike' | 'code' | 'mark' | 'sup' | 'sub';

const MARK_TAGS: Record<string, RichMarkKind> = {
  B: 'strong',
  STRONG: 'strong',
  I: 'em',
  EM: 'em',
  U: 'underline',
  S: 'strike',
  DEL: 'strike',
  CODE: 'code',
  MARK: 'mark',
  SUP: 'sup',
  SUB: 'sub',
};

/** Lien sûr : http(s), mailto, tel, ancre ou chemin absolu du site. Jamais `javascript:` ni `data:`. */
export function safeHref(value: string | undefined): string | undefined {
  const href = clean(value);
  if (!href || /[\u0000-\u001f\u007f\\]/.test(href) || href.startsWith('//')) return undefined;
  if (href.startsWith('/') || href.startsWith('#')) return href;
  try {
    const url = new URL(href, 'https://cesar.invalid/');
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return href;
  } catch {
    return undefined;
  }
  return undefined;
}

/** Source d'image sûre : http(s) ou chemin absolu du site. */
export function safeMediaSrc(value: string | undefined): string | undefined {
  const src = clean(value);
  if (!src || /[\u0000-\u001f\u007f\\]/.test(src) || src.startsWith('//')) return undefined;
  if (src.startsWith('/')) return src;
  try {
    const url = new URL(src, 'https://cesar.invalid/');
    return url.protocol === 'http:' || url.protocol === 'https:' ? src : undefined;
  } catch {
    return undefined;
  }
}

function isExternal(href: string): boolean {
  if (!/^https?:/i.test(href)) return false;
  if (typeof location === 'undefined') return true;
  try {
    return new URL(href, location.href).origin !== location.origin;
  } catch {
    return true;
  }
}

function markNode(kind: RichMarkKind, children: RichNode[]): RichNode {
  switch (kind) {
    case 'strong':
      return { kind: 'strong', children };
    case 'em':
      return { kind: 'em', children };
    case 'underline':
      return { kind: 'underline', children };
    case 'strike':
      return { kind: 'strike', children };
    case 'code':
      return { kind: 'code', children };
    case 'mark':
      return { kind: 'mark', children };
    case 'sup':
      return { kind: 'sup', children };
    case 'sub':
      return { kind: 'sub', children };
  }
  throw new Error(`Type de texte inconnu : ${kind}`);
}

function richNodes(parent: Node): RichNode[] {
  const nodes: RichNode[] = [];
  for (const node of parent.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent ?? '';
      if (value) nodes.push({ kind: 'text', text: value });
      continue;
    }
    if (!(node instanceof Element) || DROPPED_TAGS[node.tagName]) continue;
    if (node.tagName === 'BR') {
      nodes.push({ kind: 'break' });
      continue;
    }
    if (node.tagName === 'A') {
      const children = richNodes(node);
      const href = safeHref(node.getAttribute('href') ?? undefined);
      if (href) nodes.push({ kind: 'link', href, external: isExternal(href), children });
      else nodes.push(...children);
      continue;
    }
    const kind = MARK_TAGS[node.tagName];
    if (kind) {
      nodes.push(markNode(kind, richNodes(node)));
      continue;
    }
    nodes.push(...richNodes(node));
  }
  return nodes;
}

/** Convertit le HTML inline d'Editor.js en arbre React sûr (aucun HTML injecté). */
export function parseRichText(html: string | undefined): RichNode[] {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
  return richNodes(doc.body);
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function listItems(value: unknown): NewsListItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const item = asRecord(raw) ?? {};
    return {
      content: parseRichText(asString(item.content)),
      children: listItems(item.items),
    };
  });
}

function editorBlocks(blocks: unknown): NewsBlock[] {
  if (!Array.isArray(blocks)) return [];
  return blocks.flatMap((raw): NewsBlock[] => {
    const block = asRecord(raw);
    const data = asRecord(block?.data) ?? {};
    const type = asString(block?.type);
    const content = parseRichText(asString(data.text));
    switch (type) {
      case 'paragraph':
        return content.length ? [{ type: 'paragraph', content }] : [];
      case 'header':
      case 'heading': {
        const level = Number(data.level);
        return content.length
          ? [{ type: 'heading', level: level === 3 || level === 4 ? level : 2, content }]
          : [];
      }
      case 'list':
        return [{ type: 'list', ordered: data.style === 'ordered', items: listItems(data.items) }];
      case 'quote':
        return content.length
          ? [{ type: 'quote', content, caption: asString(data.caption) || undefined }]
          : [];
      case 'delimiter':
        return [{ type: 'divider' }];
      case 'image': {
        const file = asRecord(data.file);
        const src = safeMediaSrc(asString(file?.url) ?? asString(data.url));
        if (!src) return [];
        return [
          {
            type: 'image',
            src,
            alt: clean(asString(data.caption)),
            caption: asString(data.caption) || undefined,
          },
        ];
      }
      case 'code':
        return [{ type: 'code', code: asString(data.code) ?? textOf(content) }];
      case 'table': {
        const rows = Array.isArray(data.content)
          ? data.content.map((row) => (Array.isArray(row) ? row.map((cell) => parseRichText(String(cell))) : []))
          : [];
        return rows.length ? [{ type: 'table', rows, withHeadings: Boolean(data.withHeadings) }] : [];
      }
      case 'checklist': {
        const items = Array.isArray(data.items)
          ? data.items.map((rawItem) => {
              const item = asRecord(rawItem) ?? {};
              return { content: parseRichText(asString(item.text)), checked: Boolean(item.checked) };
            })
          : [];
        return items.length ? [{ type: 'checklist', items }] : [];
      }
      case 'warning':
        return [{ type: 'warning', title: asString(data.title) ?? '', content: parseRichText(asString(data.message)) }];
      // `raw`, `embed`, `attaches`… ne sont pas rendus : ils peuvent contenir du HTML ou une iframe arbitraire.
      default:
        return [];
    }
  });
}

function textOf(nodes: RichNode[]): string {
  return nodes
    .map((node) => {
      if (node.kind === 'text') return node.text;
      if (node.kind === 'break') return '\n';
      return textOf(node.children);
    })
    .join('');
}

function domList(element: Element): NewsBlock {
  const walk = (list: Element): NewsListItem[] =>
    [...list.children]
      .filter((child) => child.tagName === 'LI')
      .map((li) => {
        const nested = [...li.children].find((child) => child.tagName === 'UL' || child.tagName === 'OL');
        const content = parseRichText(nested ? li.innerHTML.replace(nested.outerHTML, '') : li.innerHTML);
        return { content, children: nested ? walk(nested) : [] };
      });
  return { type: 'list', ordered: element.tagName === 'OL', items: walk(element) };
}

/** Repli quand Editor.js n'est pas présent : le HTML rendu est converti sans être réinjecté. */
function fallbackBlocks(root: Element): NewsBlock[] {
  const blocks: NewsBlock[] = [];
  for (const element of root.children) {
    const tag = element.tagName;
    if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
      const level = tag === 'H3' ? 3 : tag === 'H4' ? 4 : 2;
      const content = parseRichText(element.innerHTML);
      if (content.length) blocks.push({ type: 'heading', level, content });
    } else if (tag === 'P') {
      const content = parseRichText(element.innerHTML);
      if (content.length) blocks.push({ type: 'paragraph', content });
    } else if (tag === 'UL' || tag === 'OL') {
      blocks.push(domList(element));
    } else if (tag === 'BLOCKQUOTE') {
      const content = parseRichText(element.innerHTML);
      if (content.length) blocks.push({ type: 'quote', content });
    } else if (tag === 'IMG') {
      const src = safeMediaSrc(attr(element, 'src'));
      if (src) blocks.push({ type: 'image', src, alt: attr(element, 'alt') ?? '' });
    } else if (tag === 'HR') {
      blocks.push({ type: 'divider' });
    } else if (tag === 'TABLE') {
      const rows = [...element.querySelectorAll('tr')].map((tr) =>
        [...tr.querySelectorAll('th, td')].map((cell) => parseRichText(cell.innerHTML)),
      );
      if (rows.length) blocks.push({ type: 'table', rows, withHeadings: Boolean(element.querySelector('thead th')) });
    } else if (tag === 'FIGURE') {
      const src = safeMediaSrc(attr(element.querySelector('img'), 'src'));
      const caption = text(element.querySelector('figcaption')) || undefined;
      if (src) blocks.push({ type: 'image', src, alt: caption ?? '', caption });
    } else if (!['SCRIPT', 'STYLE', 'DIV'].includes(tag)) {
      blocks.push(...fallbackBlocks(element));
    }
  }
  return blocks;
}

/** Article d'actualité : titre + blocs Editor.js (texte, liens, listes, médias sûrs). */
export function parseNews(doc: Document): NewsData {
  const main = doc.querySelector('main');
  if (!main) throw new ParseError('Page d’actualité', 'le contenu de l’article');
  const title = text(main.querySelector('.pagetitle h1')) || text(doc.querySelector('h1'));
  if (!title) throw new ParseError('Page d’actualité', 'le titre de l’article');

  const editor = main.querySelector('[data-controller~="editorjs"]');
  const valueHolder = editor?.matches('[data-value]') ? editor : (editor?.querySelector('[data-value]') ?? main.querySelector('[data-value*="blocks"]'));
  const payload = parseJsonAttr<{ blocks?: unknown }>(valueHolder ?? null, 'data-value');
  const blocks = payload ? editorBlocks(payload.blocks) : [];
  const fallback = blocks.length ? blocks : fallbackBlocks(editor?.parentElement ?? main.querySelector('.card-body') ?? main);

  return { title, blocks: fallback };
}
