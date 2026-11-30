import { attr, findCardByTitle, ParseError, text } from './dom';
import { type BookletPhase, type Person, parseBooklet, parsePersonByTitle } from './people';
import { type Lesson, parseCalendar } from './schedule';

export interface NewsItem {
  href: string;
  image: string;
  external: boolean;
}

export interface HomeData {
  today: Lesson[];
  homework: { day: string; date: string; title: string }[];
  booklet: BookletPhase[];
  news: NewsItem[];
  absences: { total?: string; lateness?: string; lastUnjustified?: { date: string; label: string } };
  tutor?: Person;
}

export function parseHome(doc: Document): HomeData {
  const calendar = parseCalendar(doc);
  if (!calendar) throw new ParseError('Accueil', 'le calendrier du jour');
  const homeworkCard = findCardByTitle(doc, /devoirs/i);
  const homework: HomeData['homework'] = [];
  for (const dateCol of homeworkCard?.querySelectorAll('.col-4') ?? []) {
    const [day, date] = [...dateCol.querySelectorAll(':scope > div > div')].map(text);
    homework.push({ day: day ?? '', date: date ?? '', title: text(dateCol.nextElementSibling) });
  }

  const absencesCard = findCardByTitle(doc, 'Absences');
  const rows = [...(absencesCard?.querySelectorAll('.d-flex.justify-content-between') ?? [])].map((row) =>
    [...row.querySelectorAll('p')].map(text),
  );
  const lastLink = absencesCard?.querySelector('a[href*="absences"]');
  const lastSpans = [...(lastLink?.querySelectorAll('span') ?? [])].map(text);

  return {
    today: calendar.lessons,
    homework,
    booklet: parseBooklet(doc),
    news: [...doc.querySelectorAll('.swiper-slide a[href]')].map((a) => ({
      href: a.getAttribute('href') ?? '',
      image: attr(a.querySelector('img'), 'src') ?? '',
      external: a.getAttribute('target') === '_blank',
    })),
    absences: {
      total: rows[0]?.[1],
      lateness: rows[1]?.[1],
      lastUnjustified: lastSpans.length ? { date: lastSpans[0] ?? '', label: lastSpans[1] ?? '' } : undefined,
    },
    tutor: parsePersonByTitle(doc, /tuteur/i),
  };
}
