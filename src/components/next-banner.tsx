import { isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { capitalizeWords, formatDate, formatHours, formatRange, formatTime, splitSubject } from '@/lib/format';
import { isSignatureOpen, type Lesson } from '@/lib/parse/schedule';
import { SignatureButton } from './signature-dialog';

/** Bouton clair posé sur le fond plein du bandeau. */
const ON_BRAND_BUTTON = 'bg-white text-(--banner) hover:bg-white/90';

const BANNER =
  'next-banner relative isolate overflow-hidden rounded-2xl bg-(--banner) p-6 text-white sm:p-8';

/** « 42 min », « 1 h 09 », « 3 j » : le temps avant `ms`, au plus gros grain utile. */
function untilLabel(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return formatHours(minutes / 60);
  return `${Math.round(minutes / (24 * 60))} j`;
}

/**
 * Bandeau d'accueil de la peau « Douce » : le cours en cours ou le suivant, son émargement s'il est ouvert.
 * Remplace le bloc de synthèse « Prochain cours » de la peau classique.
 * `empty` : titre quand aucune séance n'est connue (aucun cours, chargement, erreur).
 */
export function NextBanner({
  lesson,
  now,
  empty,
  onSelect,
}: {
  lesson?: Lesson;
  now: number;
  empty: string;
  onSelect: (lesson: Lesson) => void;
}) {
  if (!lesson) {
    return (
      <section aria-label="Prochain cours" className={BANNER}>
        <h2 className="text-2xl font-semibold sm:text-3xl">{empty}</h2>
      </section>
    );
  }

  const ongoing = lesson.start <= now;
  // Séance terminée dont la fenêtre d'émargement est encore ouverte (le formateur peut la relancer).
  const ended = lesson.end <= now;
  const signing = isSignatureOpen(lesson, now);
  const { code, label } = splitSubject(lesson.subjectName);
  const where = [lesson.rooms[0]?.split(' · ')[0], lesson.teachers.map(capitalizeWords).join(', ')].filter(Boolean);
  const progress = Math.min(100, Math.max(0, Math.round(((now - lesson.start) / (lesson.end - lesson.start)) * 100)));
  const kicker = ended
    ? 'À émarger'
    : ongoing
      ? 'En cours'
      : isSameDay(lesson.start, now)
        ? 'Prochain cours'
        : `Prochain cours · ${formatDate(lesson.start, 'EEEE d MMMM')}`;
  const pill = ended
    ? `jusqu’à ${formatTime(lesson.signatureDeadline ?? lesson.end)}`
    : ongoing
      ? `reste ${untilLabel(lesson.end - now)}`
      : `dans ${untilLabel(lesson.start - now)}`;

  return (
    <section aria-label={kicker} className={BANNER}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-white/90 first-letter:uppercase">{kicker}</p>
        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-sm font-semibold tabular-nums">{pill}</span>
      </div>
      <h2 className="mt-2 max-w-2xl text-2xl leading-tight font-semibold sm:text-3xl">
        {code && <span className="mr-2 font-mono text-base font-medium text-white/90">{code}</span>}
        {label}
      </h2>
      <p className="mt-2 text-white/90 tabular-nums">{[formatRange(lesson.start, lesson.end), ...where].join(' · ')}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {signing && <SignatureButton lesson={lesson} size="lg" className={ON_BRAND_BUTTON} />}
        <Button
          size="lg"
          variant="ghost"
          onClick={() => onSelect(lesson)}
          className={signing ? 'bg-white/15 text-white hover:bg-white/25 hover:text-white' : ON_BRAND_BUTTON}
        >
          Voir la séance
        </Button>
      </div>
      {ongoing && !ended && (
        <div
          role="progressbar"
          aria-label="Avancement de la séance"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/20"
        >
          <div className="h-full rounded-full bg-white transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${progress}%` }} />
        </div>
      )}
    </section>
  );
}
