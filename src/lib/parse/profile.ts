import { attr, clean, ParseError, readEmail, text } from './dom';

/** Sous-pages de /profil réécrites en natif. */
export type ProfilePageKind = 'profil' | 'preferences' | 'outils' | 'mot-de-passe' | 'demandes';

export function profilePageKind(pathname: string): ProfilePageKind | undefined {
  switch (pathname.replace(/\/+$/, '') || '/') {
    case '/profil':
      return 'profil';
    case '/profil/preferences':
      return 'preferences';
    case '/profil/outils-informatique':
      return 'outils';
    case '/profil/mot-de-passe':
      return 'mot-de-passe';
    case '/profil/demandes-de-changement':
      return 'demandes';
    default:
      return undefined;
  }
}

export interface ProfileTab {
  label: string;
  href: string;
  active: boolean;
}

export type ProfileFieldKind =
  | 'text'
  | 'email'
  | 'tel'
  | 'url'
  | 'password'
  | 'number'
  | 'date'
  | 'time'
  | 'checkbox'
  | 'radio'
  | 'select'
  | 'textarea'
  | 'file';

export interface ProfileFieldOption {
  value: string;
  label: string;
  selected: boolean;
  disabled: boolean;
  /** Option vide de César (« choisir ») : elle reste sélectionnable. */
  placeholder: boolean;
}

export interface ProfileFormField {
  kind: ProfileFieldKind;
  name: string;
  id: string;
  label: string;
  value: string;
  checked: boolean;
  required: boolean;
  disabled: boolean;
  readonly: boolean;
  multiple: boolean;
  /** Largeur d'origine (grille Bootstrap sur 12 colonnes), sans la reproduire à l'identique. */
  width: number;
  placeholder?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  step?: string;
  min?: string;
  max?: string;
  autocomplete?: string;
  accept?: string;
  rows?: number;
  options?: ProfileFieldOption[];
}

export type ProfileFormNode =
  | { kind: 'group'; legend: string; nodes: ProfileFormNode[] }
  | { kind: 'field'; field: ProfileFormField };

export interface ProfileForm {
  name: string;
  action: string;
  submitLabel: string;
  submitName?: string;
  submitValue?: string;
  hidden: ProfileFormField[];
  nodes: ProfileFormNode[];
  /** Consignes affichées avec le formulaire (ex. règles du mot de passe). */
  notes: string[];
}

const INPUT_KINDS: Record<string, ProfileFieldKind> = {
  text: 'text',
  email: 'email',
  tel: 'tel',
  url: 'url',
  password: 'password',
  number: 'number',
  date: 'date',
  time: 'time',
  checkbox: 'checkbox',
  radio: 'radio',
  file: 'file',
};

function numberAttr(el: Element, name: string): number | undefined {
  const raw = attr(el, name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function hasWord(el: Element, word: string): boolean {
  return (el.getAttribute('class') ?? '').split(/\s+/).includes(word);
}

/** Reprend la largeur Bootstrap de la colonne qui entoure le champ (dernier point de rupture déclaré). */
function fieldWidth(el: Element, form: Element): number {
  let node: Element | null = el;
  while (node && node !== form) {
    const className = node.getAttribute('class') ?? '';
    const sizes = [...className.matchAll(/(?:^|\s)col-(?:xl-|lg-|md-|sm-)?(\d+)(?=\s|$)/g)]
      .map((match) => Number(match[1]))
      .filter((size) => Number.isFinite(size));
    const last = sizes.at(-1);
    if (last !== undefined) return last;
    node = node.parentElement;
  }
  return 12;
}

function labelFor(el: Element, form: Element): string {
  const id = attr(el, 'id');
  if (id) {
    for (const label of form.querySelectorAll('label[for]')) {
      if (label.getAttribute('for') === id) return text(label);
    }
  }
  const wrapper = el.closest('.form-check, .form-floating, .input-group, .mb-3');
  const own = wrapper?.querySelector('label');
  return text(own) || attr(el, 'placeholder') || attr(el, 'name') || '';
}

function parseOptions(select: Element): ProfileFieldOption[] {
  return [...select.querySelectorAll('option')].map((option) => ({
    value: option.getAttribute('value') ?? '',
    label: text(option),
    selected: option.hasAttribute('selected'),
    disabled: option.hasAttribute('disabled'),
    placeholder: option.hasAttribute('data-placeholder'),
  }));
}

function parseField(el: Element, form: Element): ProfileFormField | undefined {
  const tag = el.tagName.toLowerCase();
  const base = {
    name: attr(el, 'name') ?? '',
    id: attr(el, 'id') ?? attr(el, 'name') ?? '',
    label: labelFor(el, form),
    required: el.hasAttribute('required') || hasWord(el, 'required'),
    disabled: el.hasAttribute('disabled'),
    readonly: el.hasAttribute('readonly'),
    width: fieldWidth(el, form),
  };
  if (tag === 'select') {
    const options = parseOptions(el);
    const selected = options.find((option) => option.selected);
    return {
      ...base,
      kind: 'select',
      value: selected?.value ?? '',
      checked: false,
      multiple: el.hasAttribute('multiple'),
      options,
    };
  }
  if (tag === 'textarea') {
    return {
      ...base,
      kind: 'textarea',
      value: el.textContent ?? '',
      checked: false,
      multiple: false,
      placeholder: usablePlaceholder(attr(el, 'placeholder')),
      maxLength: numberAttr(el, 'maxlength'),
      rows: numberAttr(el, 'rows'),
    };
  }
  const type = (attr(el, 'type') ?? 'text').toLowerCase();
  if (['submit', 'button', 'reset', 'image'].includes(type)) return undefined;
  if (type === 'hidden') {
    return {
      ...base,
      kind: 'text',
      value: attr(el, 'value') ?? '',
      checked: false,
      multiple: false,
      required: false,
    };
  }
  const kind = INPUT_KINDS[type] ?? 'text';
  return {
    ...base,
    kind,
    value: kind === 'file' ? '' : (attr(el, 'value') ?? ''),
    checked: el.hasAttribute('checked'),
    multiple: el.hasAttribute('multiple'),
    placeholder: usablePlaceholder(attr(el, 'placeholder')),
    pattern: attr(el, 'pattern'),
    minLength: numberAttr(el, 'minlength'),
    maxLength: numberAttr(el, 'maxlength'),
    step: attr(el, 'step'),
    min: attr(el, 'min'),
    max: attr(el, 'max'),
    autocomplete: attr(el, 'autocomplete'),
    accept: attr(el, 'accept'),
  };
}

function collectNodes(root: ParentNode, form: Element, hidden: ProfileFormField[], notes: string[]): ProfileFormNode[] {
  const nodes: ProfileFormNode[] = [];
  for (const child of root.children) {
    const tag = child.tagName.toLowerCase();
    if (tag === 'fieldset') {
      nodes.push({
        kind: 'group',
        legend: text(child.querySelector(':scope > legend')),
        nodes: collectNodes(child, form, hidden, notes),
      });
      continue;
    }
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      if (child.tagName.toLowerCase() === 'input' && (attr(child, 'type') ?? '').toLowerCase() === 'hidden') {
        const field = parseField(child, form);
        if (field) hidden.push(field);
        continue;
      }
      const field = parseField(child, form);
      if (field) nodes.push({ kind: 'field', field });
      continue;
    }
    if (tag === 'p') {
      const note = text(child);
      if (note) notes.push(note);
      continue;
    }
    if (tag === 'button' || tag === 'label' || tag === 'legend') continue;
    nodes.push(...collectNodes(child, form, hidden, notes));
  }
  return nodes;
}

/** Aplatit l'arbre du formulaire (hors champs cachés), dans l'ordre du DOM. */
export function formFields(form: ProfileForm): ProfileFormField[] {
  const fields: ProfileFormField[] = [];
  const walk = (nodes: ProfileFormNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'field') fields.push(node.field);
      else walk(node.nodes);
    }
  };
  walk(form.nodes);
  return fields;
}

function parseForm(form: Element, href: string): ProfileForm {
  const hidden: ProfileFormField[] = [];
  const notes: string[] = [];
  const nodes = collectNodes(form, form, hidden, notes);
  const button = form.querySelector('button[type="submit"], input[type="submit"]');
  const actionAttr = attr(form, 'action');
  return {
    name: attr(form, 'name') ?? '',
    action: actionAttr ?? href,
    submitLabel: text(button) || attr(button, 'value') || 'Enregistrer',
    submitName: attr(button, 'name'),
    submitValue: attr(button, 'value'),
    hidden,
    nodes,
    notes,
  };
}

function parseTabs(doc: Document): ProfileTab[] {
  return [...doc.querySelectorAll('main .nav-pills a.nav-link')].map((link) => ({
    label: text(link),
    href: link.getAttribute('href') ?? '',
    active: (link.getAttribute('class') ?? '').split(/\s+/).includes('active'),
  }));
}

function profileTitle(doc: Document, fallback: string): string {
  return text(doc.querySelector('main .pagetitle h1')) || fallback;
}

export interface ProfileIdentity {
  name: string;
  email?: string;
  phone?: string;
  avatar?: string;
  /** Identifiant du fichier utilisateur attendu par /fichiers/upload. */
  fileUserId?: string;
}

export interface ProfileData {
  kind: 'profil';
  title: string;
  tabs: ProfileTab[];
  identity: ProfileIdentity;
  form: ProfileForm;
}

export interface PreferencesData {
  kind: 'preferences';
  title: string;
  tabs: ProfileTab[];
  form: ProfileForm;
}

export interface WifiSecret {
  label: string;
  value: string;
  /** César masque le mot de passe derrière des points. */
  masked: boolean;
}

export interface ToolItem {
  label: string;
  value?: string;
  href?: string;
}

export interface ToolsData {
  kind: 'outils';
  title: string;
  tabs: ProfileTab[];
  wifi: WifiSecret[];
  tools: ToolItem[];
  assistance?: { text: string; href: string };
}

export interface PasswordData {
  kind: 'mot-de-passe';
  title: string;
  tabs: ProfileTab[];
  form: ProfileForm;
}

export interface ChangeRequestCell {
  value: string;
  href?: string;
  linkLabel?: string;
  tone?: 'success' | 'warning' | 'danger' | 'neutral';
}

export interface ChangeRequestRow {
  cells: ChangeRequestCell[];
}

export interface ChangeRequestsData {
  kind: 'demandes';
  title: string;
  tabs: ProfileTab[];
  headers: string[];
  rows: ChangeRequestRow[];
  count?: number;
  emptyMessage?: string;
}

export type ProfilePageData = ProfileData | PreferencesData | ToolsData | PasswordData | ChangeRequestsData;

function parseProfile(doc: Document, href: string): ProfileData {
  const formEl = doc.querySelector('form[name="profile"]');
  if (!formEl) throw new ParseError('Profil', 'le formulaire de profil');
  const frame = doc.querySelector('#profilePictureCard, main .col-xl-4 .card') ?? doc;
  const name = text(frame.querySelector('h1'));
  const emailBlock = [...frame.querySelectorAll('p')].find((p) => p.querySelector('.bi-envelope'));
  const phoneBlock = [...frame.querySelectorAll('p')].find((p) => p.querySelector('.bi-phone'));
  return {
    kind: 'profil',
    title: profileTitle(doc, 'Profil'),
    tabs: parseTabs(doc),
    identity: {
      name,
      email: emailBlock ? readEmail(emailBlock) : undefined,
      phone: phoneBlock ? text(phoneBlock) : undefined,
      avatar: attr(frame.querySelector('img.image-main, img.rounded-circle'), 'src'),
      fileUserId: attr(frame.querySelector('img[data-file-user]'), 'data-file-user'),
    },
    form: parseForm(formEl, href),
  };
}

function parsePreferences(doc: Document, href: string): PreferencesData {
  const formEl = doc.querySelector('form[name="user_settings"]');
  if (!formEl) throw new ParseError('Préférences', 'le formulaire des préférences');
  return {
    kind: 'preferences',
    title: profileTitle(doc, 'Mes préférences'),
    tabs: parseTabs(doc),
    form: parseForm(formEl, href),
  };
}

function parsePassword(doc: Document, href: string): PasswordData {
  const formEl = doc.querySelector('form[name="change_old_to_new_password"]');
  if (!formEl) throw new ParseError('Mot de passe', 'le formulaire de changement de mot de passe');
  return {
    kind: 'mot-de-passe',
    title: profileTitle(doc, 'Mon mot de passe'),
    tabs: parseTabs(doc),
    form: parseForm(formEl, href),
  };
}

/** César laisse parfois une clé de traduction brute (`field.new_password`) dans le placeholder. */
function usablePlaceholder(value: string | undefined): string | undefined {
  return value && !/^[a-z_]+(?:\.[a-z_]+)+$/i.test(value) ? value : undefined;
}

function headingByText(doc: Document, pattern: RegExp): Element | undefined {
  return [...doc.querySelectorAll('main h3, main h4')].find((heading) => pattern.test(text(heading)));
}

function ownText(el: Element): string {
  return clean(
    [...el.childNodes]
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent ?? '')
      .join(' '),
  );
}

/** Premier frère suivant du type donné, sans franchir le titre suivant. */
function nextSibling(heading: Element, tag: string): Element | undefined {
  for (let el = heading.nextElementSibling; el; el = el.nextElementSibling) {
    if (/^h[1-6]$/i.test(el.tagName)) return undefined;
    if (el.tagName.toLowerCase() === tag) return el;
  }
  return undefined;
}

function parseWifi(doc: Document): WifiSecret[] {
  const heading = headingByText(doc, /accès wifi/i);
  if (!heading) return [];
  const list = nextSibling(heading, 'ul');
  if (!list) return [];
  return [...list.querySelectorAll(':scope > li')].map((item) => {
    const secret = item.querySelector('[data-wifi-secret-value-value]');
    return {
      label: text(item.querySelector('strong')).replace(/\s*:\s*$/, ''),
      value: attr(secret, 'data-wifi-secret-value-value') ?? '',
      masked: Boolean(secret?.querySelector('code')),
    };
  });
}

function parseTools(doc: Document): ToolsData['tools'] {
  const heading = headingByText(doc, /^mes outils$/i);
  if (!heading) return [];
  const list = nextSibling(heading, 'ul');
  if (!list) return [];
  return [...list.querySelectorAll(':scope > li')].map((item) => {
    const link = item.querySelector('a[href]');
    const strong = item.querySelector('strong');
    const email = strong ? readEmail(strong) : undefined;
    const href = email
      ? `mailto:${email}`
      : link?.getAttribute('href')?.includes('/cdn-cgi/l/email-protection')
        ? undefined
        : link?.getAttribute('href');
    const label = ownText(item) || text(item);
    return {
      label,
      value: email ?? href ?? undefined,
      href: href ?? undefined,
    };
  });
}

function parseAssistance(doc: Document): ToolsData['assistance'] {
  const heading = headingByText(doc, /besoin d.assistance/i);
  const paragraph = heading ? nextSibling(heading, 'p') : undefined;
  if (!heading || !paragraph) return undefined;
  const link = paragraph.querySelector('a[href]');
  const href = link?.getAttribute('href');
  if (!href) return { text: text(paragraph), href: '' };
  return {
    text: ownText(paragraph) || text(paragraph).replace(text(link), '').trim(),
    href,
  };
}

function parseToolsPage(doc: Document, href: string): ToolsData {
  if (!headingByText(doc, /accès wifi/i)) throw new ParseError('Outils informatiques', 'le bloc d’accès WiFi');
  return {
    kind: 'outils',
    title: profileTitle(doc, 'Outils informatiques'),
    tabs: parseTabs(doc),
    wifi: parseWifi(doc),
    tools: parseTools(doc),
    assistance: parseAssistance(doc),
  };
}

function badgeTone(el: Element): ChangeRequestCell['tone'] {
  const className = el.getAttribute('class') ?? '';
  if (/bg-success|text-success|badge-success/.test(className)) return 'success';
  if (/bg-warning|text-warning|badge-warning/.test(className)) return 'warning';
  if (/bg-danger|text-danger|badge-danger/.test(className)) return 'danger';
  if (/bg-secondary|bg-info|text-muted/.test(className)) return 'neutral';
  return undefined;
}

function parseChangeRequests(doc: Document): ChangeRequestsData {
  const main = doc.querySelector('main');
  if (!main) throw new ParseError('Demandes de changement', 'le contenu de la page');
  const countText = text(main.querySelector('section small'));
  const countMatch = countText.match(/(\d+)\s*résultat/i);
  const countValue = countMatch?.[1];
  const count = countValue !== undefined ? Number(countValue) : undefined;
  const table = main.querySelector('section table');
  const base = {
    kind: 'demandes' as const,
    title: profileTitle(doc, 'Demandes de changement de profil'),
    tabs: parseTabs(doc),
    count,
  };
  if (!table) {
    const message = text(main.querySelector('section .card-body'));
    const legitimatelyEmpty = count === 0 || (!countMatch && /aucun/i.test(message));
    if (!legitimatelyEmpty) throw new ParseError('Demandes de changement', 'le tableau des demandes');
    return {
      ...base,
      headers: [],
      rows: [],
      emptyMessage: message || 'Aucune demande de changement de profil.',
    };
  }
  const headers = [...table.querySelectorAll('thead th')].map((th) => text(th));
  const rows = [...table.querySelectorAll('tbody tr')].map((row) => ({
    cells: [...row.querySelectorAll(':scope > td')].map((cell) => {
      const link = cell.querySelector('a[href]');
      const badge = cell.querySelector('.badge');
      return {
        value: text(cell),
        href: link?.getAttribute('href') ?? undefined,
        linkLabel: link ? text(link) : undefined,
        tone: badge ? badgeTone(badge) : undefined,
      };
    }),
  }));
  return {
    ...base,
    headers,
    rows,
    emptyMessage: rows.length === 0 ? 'Aucune demande de changement de profil.' : undefined,
  };
}

export function parseProfileDocument(doc: Document, pathname: string): ProfilePageData {
  switch (profilePageKind(pathname)) {
    case 'profil':
      return parseProfile(doc, pathname);
    case 'preferences':
      return parsePreferences(doc, pathname);
    case 'outils':
      return parseToolsPage(doc, pathname);
    case 'mot-de-passe':
      return parsePassword(doc, pathname);
    case 'demandes':
      return parseChangeRequests(doc);
    default:
      throw new ParseError('Profil', 'cette sous-page');
  }
}
