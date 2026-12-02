import { attr, ParseError, pageTitle, text } from './dom';

export interface GradeCell {
  text: string;
  header: boolean;
  href?: string;
  colspan?: number;
  rowspan?: number;
}

export interface GradeRow {
  cells: GradeCell[];
}

export interface GradeTable {
  caption?: string;
  head: GradeRow[];
  body: GradeRow[];
}

export interface GradeAccordionItem {
  title: string;
  open: boolean;
  blocks: GradeBlock[];
}

export type GradeBlock =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'table'; table: GradeTable }
  | { kind: 'accordion'; items: GradeAccordionItem[] }
  | { kind: 'callout'; text: string };

export interface GradeAverage {
  label: string;
  value: string;
}

export interface GradeSelector {
  label: string;
  value: string;
  options: string[];
}

export interface GradesData {
  title: string;
  /** Message de César quand aucune note n'est publiée. */
  emptyMessage?: string;
  averages: GradeAverage[];
  selectors: GradeSelector[];
  blocks: GradeBlock[];
}

function cellOf(cell: Element): GradeCell {
  const link = cell.querySelector('a[href]');
  return {
    text: text(cell),
    header: cell.tagName === 'TH',
    href: attr(link, 'href'),
    colspan: Number(attr(cell, 'colspan')) || undefined,
    rowspan: Number(attr(cell, 'rowspan')) || undefined,
  };
}

function rowOf(row: Element): GradeRow {
  return { cells: [...row.children].filter((cell) => /^(TD|TH)$/.test(cell.tagName)).map(cellOf) };
}

function parseTable(table: Element): GradeTable {
  const caption = text(table.querySelector('caption')) || undefined;
  const headRows = [...table.querySelectorAll('thead tr')];
  const bodyRows = [...table.querySelectorAll('tbody tr, tfoot tr')];
  const allRows = [...table.querySelectorAll('tr')];
  let head = headRows.map(rowOf);
  let body = bodyRows.map(rowOf);
  if (head.length === 0) {
    // Lignes écrites directement sous `<table>` (sans thead/tbody).
    const declared = new Set([...headRows, ...bodyRows]);
    body = [...body, ...allRows.filter((row) => !declared.has(row)).map(rowOf)];
  }
  if (head.length === 0 && body.length === 0) {
    // Sans thead/tbody explicites, la première ligne de titres reste un en-tête.
    const rows = allRows.map(rowOf);
    if (rows[0]?.cells.some((cell) => cell.header)) {
      head = [rows[0]];
      body = rows.slice(1);
    } else {
      body = rows;
    }
  }
  return { caption, head, body };
}

function parseList(list: Element): GradeBlock {
  return {
    kind: 'list',
    ordered: list.tagName === 'OL',
    items: [...list.children].filter((item) => item.tagName === 'LI').map((item) => text(item)),
  };
}

function parseAccordion(element: Element, skip: Set<Element>): GradeBlock {
  const items: GradeAccordionItem[] = [];
  for (const item of element.querySelectorAll('.accordion-item')) {
    // Un accordéon imbriqué est traité dans le corps de son parent.
    if (item.closest('.accordion') !== element) continue;
    const header = item.querySelector('.accordion-header');
    const button = header?.querySelector('button');
    const collapse = item.querySelector('.accordion-collapse');
    const body = item.querySelector('.accordion-body') ?? collapse ?? item;
    items.push({
      title: text(button ?? header) || 'Détails',
      open: Boolean(collapse?.classList.contains('show')) || button?.getAttribute('aria-expanded') === 'true',
      blocks: parseBlocks(body, skip),
    });
  }
  return { kind: 'accordion', items };
}

const BLOCK_TAGS = 'h1,h2,h3,h4,h5,h6,p,table,ul,ol,form,section,select,.accordion,.bd-callout,.alert';

function parseBlocks(root: Element, skip: Set<Element>): GradeBlock[] {
  const blocks: GradeBlock[] = [];

  const visit = (parent: Element) => {
    for (const element of parent.children) {
      if (skip.has(element)) continue;
      if (element.matches('script,style,svg,button,label,noscript,template')) continue;
      if (element.matches('.accordion-header, .accordion-collapse.collapse:not(.show), select')) continue;

      if (element.matches('h1,h2,h3,h4,h5,h6')) {
        blocks.push({
          kind: 'heading',
          level: Number(element.tagName.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6,
          text: text(element),
        });
      } else if (element.matches('p')) {
        const value = text(element);
        if (value) blocks.push({ kind: 'paragraph', text: value });
      } else if (element.matches('table')) {
        blocks.push({ kind: 'table', table: parseTable(element) });
      } else if (element.matches('ul,ol')) {
        blocks.push(parseList(element));
      } else if (element.matches('.accordion')) {
        blocks.push(parseAccordion(element, skip));
      } else if (element.matches('.bd-callout,.alert')) {
        const value = text(element);
        if (value) blocks.push({ kind: 'callout', text: value });
      } else if (element.querySelector(BLOCK_TAGS)) {
        visit(element);
      } else {
        const value = text(element);
        if (value) blocks.push({ kind: 'paragraph', text: value });
      }
    }
  };

  visit(root);
  return blocks;
}

/** Éléments de moyenne les plus profonds (une carte de synthèse par moyenne). */
function findAverages(root: Element): { averages: GradeAverage[]; elements: Set<Element> } {
  const candidates = [...root.querySelectorAll('*')].filter((element) => {
    if (element.closest('table,.accordion')) return false;
    if (!/\d/.test(text(element))) return false;
    const label = `${element.getAttribute('class') ?? ''} ${element.getAttribute('data-average') ?? ''}`;
    if (/average|moyenne/i.test(label)) return true;
    return /^moyenne\b/i.test(text(element)) && text(element).length <= 120;
  });
  const elements = new Set(
    candidates.filter((element) => !candidates.some((other) => other !== element && element.contains(other))),
  );
  const averages: GradeAverage[] = [];
  for (const element of elements) {
    const raw = text(element);
    const separated = /^(.*?)\s*[:=]\s*(.+)$/.exec(raw);
    const numeric = /^(.*?[^\d.,/%])\s*(-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?(?:\s*%)?)$/.exec(raw);
    const label = separated?.[1]?.trim() || numeric?.[1]?.trim() || 'Moyenne';
    const value = separated?.[2]?.trim() || numeric?.[2]?.trim() || raw;
    if (value) averages.push({ label, value });
  }
  return { averages, elements };
}

function parseSelectors(root: Element, doc: Document): GradeSelector[] {
  const selectors: GradeSelector[] = [];
  for (const select of root.querySelectorAll('select')) {
    const id = attr(select, 'id');
    const label =
      (id ? text(doc.querySelector(`label[for="${id}"]`)) : '') ||
      attr(select, 'aria-label') ||
      text(select.closest('label')) ||
      text(select.previousElementSibling) ||
      'Sélection';
    const options = [...select.querySelectorAll('option')].filter((option) => text(option));
    const selected = [...select.querySelectorAll('option')].find((option) => option.hasAttribute('selected'));
    selectors.push({
      label,
      value: selected ? text(selected) : '',
      options: options.map((option) => text(option)),
    });
  }
  return selectors;
}

/**
 * Rend natif l'état vide et toutes les structures publiées par le composant de notes de César
 * (tableaux, accordéons, moyennes, sélecteurs). Les valeurs sont lues telles quelles ; aucune
 * moyenne n'est recalculée et aucune colonne n'est supposée.
 */
export function parseGrades(doc: Document): GradesData {
  const live =
    doc.querySelector('[data-live-name-value="StudentGradeScalesComponent"]') ??
    doc.querySelector('[data-live-name-value*="GradeScales"]');
  if (!live) throw new ParseError('Mes notes', 'le composant de notes');

  const { averages, elements: averageElements } = findAverages(live);
  const selectors = parseSelectors(live, doc);
  const blocks = parseBlocks(live, averageElements);
  const callout = live.querySelector('.bd-callout');
  const hasContent = blocks.some((block) => block.kind !== 'callout') || averages.length > 0 || selectors.length > 0;

  if (!hasContent) {
    if (callout) {
      return { title: pageTitle(doc), emptyMessage: text(callout), averages: [], selectors: [], blocks: [] };
    }
    throw new ParseError('Mes notes', 'les notes ou le message d’absence de note');
  }

  return { title: pageTitle(doc), averages, selectors, blocks };
}
