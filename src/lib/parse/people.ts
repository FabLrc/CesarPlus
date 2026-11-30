import { parseFrenchMonth } from '../format';
import { attr, clean, findCardByTitle, readEmail, text } from './dom';

export type InfoKind =
  | 'email'
  | 'phone'
  | 'training'
  | 'group'
  | 'contract'
  | 'id'
  | 'company'
  | 'dates'
  | 'address'
  | 'job'
  | 'other';

export interface InfoLine {
  kind: InfoKind;
  value: string;
  href?: string;
}

export interface Badge {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}

export interface Person {
  name: string;
  href?: string;
  avatar?: string;
  teamsUrl?: string;
  info: InfoLine[];
  badges: Badge[];
  action?: { label: string; href: string };
}

export interface BookletPhase {
  title: string;
  description?: string;
  href?: string;
  when?: string;
  /** Période lue dans `when` (jour de début, fin de journée de fin), si les dates sont reconnues. */
  period?: { start: number; end: number };
  download?: string;
  actions: { label: string; href: string }[];
}

const ICON_KINDS: [string, InfoKind][] = [
  ['bi-envelope', 'email'],
  ['bi-phone', 'phone'],
  ['bi-book', 'training'],
  ['bi-card-checklist', 'contract'],
  ['bi-file-person', 'id'],
  ['bi-buildings', 'company'],
  ['bi-clipboard', 'dates'],
  ['bi-geo', 'address'],
];

function kindOf(icon: Element, index: number, all: Element[]): InfoKind {
  const cls = icon.getAttribute('class') ?? '';
  const found = ICON_KINDS.find(([c]) => cls.split(/\s+/).includes(c));
  if (found) return found[1];
  if (cls.includes('bi-briefcase')) {
    // Fiche étudiant : la 1re mallette est le groupe ; chez le maître d'apprentissage c'est le poste.
    return all.slice(0, index).some((i) => (i.getAttribute('class') ?? '').includes('bi-buildings')) ? 'job' : 'group';
  }
  return 'other';
}

/** Valeur associée à une icône Bootstrap : texte du `<p>` parent, sinon le nœud texte suivant. */
function valueOf(icon: Element): { value: string; href?: string; container: Element } {
  const parent = icon.parentElement;
  if (parent && parent.tagName === 'P') {
    const link = parent.querySelector('a[href^="tel:"]');
    return { value: text(parent), href: link?.getAttribute('href') ?? undefined, container: parent };
  }
  let node = icon.nextSibling;
  while (node && node.nodeType === 3 && !clean(node.textContent)) node = node.nextSibling;
  return { value: node && node.nodeType === 3 ? clean(node.textContent) : '', container: icon };
}

/** Carte « personne » de César (étudiant, tuteur école, maître d'apprentissage). */
export function parsePersonCard(card: Element | undefined): Person | undefined {
  if (!card) return undefined;
  const nameEl = card.querySelector('p.fw-bold');
  const icons = [...card.querySelectorAll('i.bi, i[class*="bi-"]')].filter(
    (i) => !(i.getAttribute('class') ?? '').includes('bi-microsoft-teams'),
  );
  const info: InfoLine[] = [];
  icons.forEach((icon, index) => {
    const kind = kindOf(icon, index, icons);
    const { value, href, container } = valueOf(icon);
    if (kind === 'email') {
      const email = readEmail(container);
      if (email) info.push({ kind, value: email, href: `mailto:${email}` });
      return;
    }
    if (!value) return;
    info.push({ kind, value, href: href ?? (kind === 'phone' ? `tel:${value.replace(/\s+/g, '')}` : undefined) });
  });
  const action = card.querySelector('a.btn[href]:not([href*="teams.microsoft.com"])');
  return {
    name: text(nameEl),
    href: attr(nameEl?.querySelector('a'), 'href'),
    avatar: attr(card.querySelector('img'), 'src'),
    teamsUrl: attr(card.querySelector('a[href*="teams.microsoft.com"]'), 'href'),
    info,
    badges: [...card.querySelectorAll('.badge:not(.btn)')].map((b) => {
      const cls = b.getAttribute('class') ?? '';
      const tone: Badge['tone'] = cls.includes('success')
        ? 'success'
        : cls.includes('warning')
          ? 'warning'
          : cls.includes('danger')
            ? 'danger'
            : 'neutral';
      return { label: text(b), tone };
    }),
    action: action ? { label: text(action), href: action.getAttribute('href') ?? '' } : undefined,
  };
}

export function parsePersonByTitle(root: ParentNode, title: string | RegExp): Person | undefined {
  return parsePersonCard(findCardByTitle(root, title));
}

/**
 * « Le mercredi 2 décembre 2026 » ou « Entre le 1 sept. et le 6 nov. 2026 » → bornes en ms.
 * Dans la plage, le début hérite du mois et de l'année de la fin quand ils sont omis.
 */
export function parsePhasePeriod(when: string | undefined): BookletPhase['period'] {
  if (!when) return undefined;
  const read = (part: string) => {
    const match = /(\d{1,2})(?:\s+(\p{L}+\.?))?(?:\s+(\d{4}))?/u.exec(part);
    if (!match) return undefined;
    return {
      day: Number(match[1]),
      month: match[2] ? parseFrenchMonth(match[2]) : undefined,
      year: match[3] ? Number(match[3]) : undefined,
    };
  };
  const [first = '', second] = when.split(/\s+et\s+/);
  const end = read(second ?? first);
  if (end?.month === undefined || end.year === undefined) return undefined;
  const endDate = new Date(end.year, end.month, end.day, 23, 59, 59, 999);
  if (second === undefined) return { start: new Date(end.year, end.month, end.day).getTime(), end: endDate.getTime() };
  const begin = read(first);
  if (!begin) return undefined;
  let start = new Date(begin.year ?? end.year, begin.month ?? end.month, begin.day);
  if (begin.year === undefined && start > endDate) start = new Date(end.year - 1, begin.month ?? end.month, begin.day);
  return { start: start.getTime(), end: endDate.getTime() };
}

/** Phases du livret d'apprentissage (accueil et fiche étudiant). */
export function parseBooklet(root: ParentNode): BookletPhase[] {
  return [...root.querySelectorAll('.booklet [data-controller~="booklet--adjust-text-color"]')].map((item) => {
    const heading = item.querySelector('.card-title');
    const download = item.querySelector('.context-menu > a.icon[href]:not([href="#"])');
    const when = text(item.querySelector('.card-text')) || undefined;
    return {
      title: text(heading),
      description: attr(heading, 'data-bs-title'),
      href: attr(heading?.querySelector('a'), 'href'),
      when,
      period: parsePhasePeriod(when),
      download: attr(download, 'href'),
      actions: [...item.querySelectorAll('.dropdown-menu a.dropdown-item[href]')].map((a) => ({
        label: text(a),
        href: a.getAttribute('href') ?? '',
      })),
    };
  });
}
