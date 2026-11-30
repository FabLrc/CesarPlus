import { ParseError, text } from './dom';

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
}

export function parseAbsences(doc: Document): AbsencesData {
  if (!doc.querySelector('#studentsList, #anticipated_absences_list')) throw new ParseError('Mes absences', 'le tableau des absences');
  const rows = [...doc.querySelectorAll('#studentsList tbody tr')]
    .filter((tr) => tr.querySelectorAll(':scope > td').length >= 6)
    .map((tr) => {
      const cells = [...tr.querySelectorAll(':scope > td')];
      const link = cells[1]?.querySelector('a[href]');
      const [date = '', ...time] = text(cells[1]).split(' ');
      return {
        id: tr.querySelector('[data-id]')?.getAttribute('data-id') ?? text(cells[1]),
        date,
        time: time.join(' '),
        href: link?.getAttribute('href') ?? undefined,
        nature: text(cells[2]),
        duration: text(cells[3]),
        subject: text(cells[4]),
        status: text(cells[5]),
        canJustify: Boolean(cells[6]?.querySelector('[data-submit-confirm-route-content-value*="justificative"]')),
      };
    });

  // Encadré récapitulatif : deux blocs « Durée cumulée / Dont non justifiées » puis « Total : … ».
  const summaryCard = doc.querySelector('.card.bg-primary .card-body');
  const blocks = [...(summaryCard?.querySelectorAll(':scope > div') ?? [])];
  const strongs = (block: Element | undefined) => [...(block?.querySelectorAll('strong') ?? [])].map(text);
  const [absTotal, absUnjustified] = strongs(blocks[0]);
  const [latTotal, latUnjustified] = strongs(blocks[1]);
  const total = text(blocks[2]).replace(/^Total\s*:\s*/i, '') || undefined;

  const anticipatedList = doc.querySelector('#anticipated_absences_list .d-flex.flex-column');
  return {
    title: text(doc.querySelector('main .pagetitle h1')) || 'Mes absences',
    rows,
    summary: {
      absences: { total: absTotal, unjustified: absUnjustified },
      lateness: { total: latTotal, unjustified: latUnjustified },
      total,
    },
    anticipated: [...(anticipatedList?.children ?? [])].map(text).filter(Boolean),
  };
}
