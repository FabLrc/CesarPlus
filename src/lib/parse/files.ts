import { attr, ParseError, text } from './dom';

export interface FileLink {
  name: string;
  href: string;
}

export interface FileGroup {
  title: string;
  files: FileLink[];
  /** Message affiché par César à la place des fichiers (« Aucun fichier », …). */
  note?: string;
  /** Le groupe propose un dépôt, une suppression ou une génération : géré dans l'interface d'origine. */
  interactive: boolean;
}

export interface FileSection {
  title: string;
  groups: FileGroup[];
  note?: string;
}

export interface FilesData {
  tabs: { label: string; href: string; active: boolean }[];
  sections: FileSection[];
}

const FILE_LINK = 'a[href*="/uploads/"], a[href*="fichier"], a[download]';

function fileName(link: Element, group: Element): string {
  const own = text(link);
  if (own) return own;
  const row = link.closest('.d-flex.align-items-center') ?? group;
  return attr(row.querySelector('[title]'), 'title') || text(row.querySelector('.text-truncate'));
}

/** Remonte du titre `h3` jusqu'à l'enfant direct du bloc de section : c'est le conteneur du groupe. */
function groupContainer(h3: Element, sectionBody: Element): Element {
  let el = h3;
  while (el.parentElement && el.parentElement !== sectionBody) el = el.parentElement;
  return el;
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
    const groups = [...body.querySelectorAll('h3')].map((h3) => {
      const group = groupContainer(h3, body);
      const seen = new Set<string>();
      const files: FileLink[] = [];
      for (const link of group.querySelectorAll(FILE_LINK)) {
        const href = link.getAttribute('href');
        if (!href || seen.has(href)) continue;
        seen.add(href);
        files.push({ name: fileName(link, group), href });
      }
      return {
        title: text(h3),
        files,
        note: text(group.querySelector('.bd-callout')) || undefined,
        interactive: Boolean(group.querySelector('input[type="file"], button[data-action*="delete"], button[data-live-action-param]')),
      };
    });
    return {
      title: text(heading),
      groups,
      note: groups.length ? undefined : text(body.querySelector('p.text-muted')) || undefined,
    };
  });

  return { tabs, sections };
}
