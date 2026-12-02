import { attr, ParseError, parseJsonAttr, text } from './dom';

/**
 * César nomme ses routes dans les formulaires `submit-confirm` au lieu d'écrire l'URL.
 * Seule route observée pour ce contrat ; toute autre route est signalée plutôt que devinée.
 */
export const ABSENCE_JUSTIFICATION_PATHS: Record<string, string> = {
  pepal_core_absences_and_lateness_add_justificative: '/absences-et-retards/mes-absences/ajout-justificatif',
};

export interface AbsenceJustificationTarget {
  /** Nom de route Symfony porté par le formulaire de la ligne (ou du bouton global). */
  routeName: string;
  /** Absences pré-sélectionnées ; vide pour le bouton global, rempli par la sélection cliente. */
  absences: string[];
  title: string;
}

export interface AbsenceRow {
  id: string;
  date: string;
  time: string;
  href?: string;
  nature: string;
  duration: string;
  subject: string;
  status: string;
  /** Une action « Ajouter un justificatif » est proposée par César sur cette ligne. */
  canJustify: boolean;
  /** Contrat exact du formulaire de la ligne, rejoué dans la modale native. */
  justification?: AbsenceJustificationTarget;
}

export interface AbsenceJustification {
  id: string;
  nature: string;
  date: string;
  subject: string;
}

export interface AbsenceJustificationForm {
  title: string;
  /** URL réellement interrogée en GET (route + absences[]). */
  url: string;
  /** Cible du POST : l'URL du formulaire, ou celle de la modale quand `action` est vide. */
  action: string;
  fileField: string;
  fields: { name: string; value: string }[];
  extensions: string[];
  maxSizeMb?: number;
  absences: AbsenceJustification[];
}

export interface AbsencesData {
  title: string;
  rows: AbsenceRow[];
  summary: {
    absences: { total?: string; unjustified?: string };
    lateness: { total?: string; unjustified?: string };
    total?: string;
  };
  anticipated: string[];
  /** Bouton global de César : `absences` est rempli par la sélection de l'utilisateur. */
  globalJustification?: AbsenceJustificationTarget;
}

function readJustificationTarget(form: Element | null): AbsenceJustificationTarget | undefined {
  const routeName = attr(form, 'data-submit-confirm-route-content-value');
  if (!form || !routeName) return undefined;
  const params = parseJsonAttr<{ absences?: unknown }>(form, 'data-submit-confirm-route-params-value');
  const absences = Array.isArray(params?.absences)
    ? params.absences.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  return {
    routeName,
    absences,
    title: attr(form, 'data-submit-confirm-title-value') ?? 'Ajouter un justificatif',
  };
}

function parseSummary(doc: Document) {
  // Encadré récapitulatif : deux blocs « Durée cumulée / Dont non justifiées » puis « Total : … ».
  const summaryCard = doc.querySelector('.card.bg-primary .card-body');
  const blocks = [...(summaryCard?.querySelectorAll(':scope > div') ?? [])];
  const strongs = (block: Element | undefined) => [...(block?.querySelectorAll('strong') ?? [])].map(text);
  const [absTotal, absUnjustified] = strongs(blocks[0]);
  const [latTotal, latUnjustified] = strongs(blocks[1]);
  const total = text(blocks[2]).replace(/^Total\s*:\s*/i, '') || undefined;
  return {
    absences: { total: absTotal, unjustified: absUnjustified },
    lateness: { total: latTotal, unjustified: latUnjustified },
    total,
  };
}

export function parseAbsences(doc: Document): AbsencesData {
  if (!doc.querySelector('#studentsList, #anticipated_absences_list')) {
    throw new ParseError('Mes absences', 'le tableau des absences');
  }

  const rows = [...doc.querySelectorAll('#studentsList tbody tr')]
    .filter((tr) => tr.querySelectorAll(':scope > td').length >= 6)
    .map((tr) => {
      const cells = [...tr.querySelectorAll(':scope > td')];
      const link = cells[1]?.querySelector('a[href]');
      const [date = '', ...time] = text(cells[1]).split(' ');
      const checkbox = tr.querySelector('input[type="checkbox"][data-id]');
      const form = cells[6]?.querySelector('form[data-controller~="submit-confirm"]') ?? null;
      const justification = readJustificationTarget(form);
      return {
        id: attr(checkbox, 'data-id') ?? text(cells[1]),
        date,
        time: time.join(' '),
        href: attr(link, 'href'),
        nature: text(cells[2]),
        duration: text(cells[3]),
        subject: text(cells[4]),
        status: text(cells[5]),
        canJustify: Boolean(justification),
        justification,
      } satisfies AbsenceRow;
    });

  const anticipatedList = doc.querySelector('#anticipated_absences_list .d-flex.flex-column');
  // Le bouton global porte `absences: []` : César le remplit avec les cases cochées avant le GET.
  const globalForm =
    doc.querySelector('.actions-container form[data-controller~="submit-confirm"]') ??
    doc.querySelector('form[data-submit-confirm-route-content-value*="justificative"]');

  return {
    title: text(doc.querySelector('main .pagetitle h1')) || 'Mes absences',
    rows,
    summary: parseSummary(doc),
    anticipated: [...(anticipatedList?.children ?? [])].map(text).filter(Boolean),
    globalJustification: readJustificationTarget(globalForm),
  };
}

/** Lit le fragment de modale renvoyé par la route de dépôt (contenu SweetAlert, sans <html>). */
export function parseJustificationForm(doc: Document, url: string): AbsenceJustificationForm {
  const form = doc.querySelector('form[name="add_justificative"]');
  if (!form) throw new ParseError('Ajouter un justificatif', 'le formulaire de dépôt');

  const fileInput = form.querySelector('input[type="file"][name]');
  const fileField = attr(fileInput, 'name');
  if (!fileField) throw new ParseError('Ajouter un justificatif', 'le champ de fichier');

  const help = text(form.querySelector('.form-help'));
  const extensions = /Extensions autorisées\s*:\s*(.*?)\s*(?:<br|Taille maximale|$)/i.exec(help)?.[1];
  const maxSize = /Taille maximale autorisée\s*:\s*(\d+)M/i.exec(help)?.[1];

  const action = attr(form, 'action');
  const table = doc.querySelector('table[data-absence-ids]');
  const absences = [...(table?.querySelectorAll('tbody tr') ?? [])].map((row) => {
    const cells = [...row.querySelectorAll(':scope > td')];
    return {
      id: attr(row, 'data-absence-id') ?? attr(table, 'data-absence-ids') ?? '',
      nature: text(cells[0]),
      date: text(cells[1]),
      subject: text(cells[2]),
    } satisfies AbsenceJustification;
  });
  const tableIds = attr(table, 'data-absence-ids')?.split(/[\s,]+/).filter(Boolean) ?? [];
  absences.forEach((absence, index) => {
    if (!absence.id) absence.id = tableIds[index] ?? tableIds[0] ?? '';
  });

  return {
    title: text(doc.querySelector('.swal2-title')) || attr(form, 'name') || 'Ajouter un justificatif',
    url,
    action: action ? new URL(action, url).href : url,
    fileField,
    fields: [...form.querySelectorAll('input[type="hidden"][name]')].map((input) => ({
      name: input.getAttribute('name') ?? '',
      value: input.getAttribute('value') ?? '',
    })),
    extensions: extensions?.split(',').map((extension) => extension.trim().toLowerCase()).filter(Boolean) ?? [],
    maxSizeMb: maxSize ? Number(maxSize) : undefined,
    absences,
  };
}
