import { endOfWeek, isSameDay, startOfWeek } from 'date-fns';
import { ArrowRight, CalendarCheck, CalendarDays, CalendarX2, Clock, NotebookPen } from 'lucide-react';
import { useState } from 'react';
import { useHome, useSchedule } from '@/app/data';
import { useShell } from '@/app/shell-context';
import { useSkin } from '@/app/skin';
import { LessonRow, LessonSheet, SubjectTitle } from '@/components/lesson';
import { KPI_GRID, PageError, PageHeader, PageSkeleton } from '@/components/page';
import { NewsCarousel } from '@/components/news-carousel';
import { NextBanner } from '@/components/next-banner';
import { BookletTimeline, PersonContactButtons, PersonHeader } from '@/components/people';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { ShaderBackground } from '@/components/shader-background';
import { SpotlightCard } from '@/components/spotlight-card';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useNow } from '@/hooks/use-now';
import {
  capitalizeWords,
  formatDate,
  formatDateSmart,
  formatDay,
  formatDuration,
  formatHours,
  formatRange,
  plural,
  shortLongDate,
  stripLevel,
} from '@/lib/format';
import { isSignatureOpen, type Lesson } from '@/lib/parse/schedule';

const HOUR_MS = 3_600_000;

/** Lien étiré sur toute la carte (la carte est `relative`) ; l'anneau de focus suit les coins de la carte. */
const STRETCHED_LINK =
  'after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring';

/** Carte entièrement cliquable (lien étiré) : le survol d'un lien ou bouton interne met la carte en relief. */
const CLICKABLE_CARD =
  'relative transition-[border-color,box-shadow,translate] has-[a:hover,button:hover]:border-primary/50 has-[a:hover,button:hover]:shadow-md motion-safe:has-[a:hover,button:hover]:-translate-y-0.5';

const KPI_VALUE = 'text-xl font-semibold tabular-nums sm:text-2xl';

export function HomePage() {
  const home = useHome();
  const schedule = useSchedule();
  const shell = useShell();
  const now = useNow();
  const [selected, setSelected] = useState<Lesson>();
  // Peau « Douce » : le bandeau remplace le bloc de synthèse « Prochain cours ».
  const douce = useSkin().skin === 'douce';

  if (home.isPending) return <PageSkeleton />;
  if (home.isError) return <PageError error={home.error} onRetry={() => home.refetch()} />;
  const data = home.data;

  const firstName = capitalizeWords(shell.displayName.split(' ')[0] ?? '');
  const session = shell.sessions.find((s) => s.selected)?.label;
  const lessons = schedule.data?.lessons.filter((l) => !l.cancelled);
  const next = (lessons ?? data.today).find((l) => l.end > now && !l.cancelled);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 }).getTime();
  const week = lessons?.filter((l) => l.start >= weekStart && l.start <= weekEnd) ?? [];
  const weekHours = week.reduce((sum, l) => sum + (l.end - l.start) / HOUR_MS, 0);
  // Une séance en cours ne compte que pour la part qui reste.
  const weekRemaining = week.filter((l) => l.end > now).reduce((sum, l) => sum + (l.end - Math.max(l.start, now)) / HOUR_MS, 0);
  const homework = schedule.data?.homework.filter((h) => h.due > now);
  const lateness = data.absences.lateness;

  return (
    <>
      <PageHeader
        title={`Bonjour ${firstName}`}
        pageTitle="Accueil"
        emoji={douce ? undefined : '👋'}
        description={
          <span className="inline-block first-letter:uppercase">
            {formatDay(now)}
            {session && ` · Session ${session}`}
          </span>
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href="/emploi-du-temps">
              <CalendarDays /> Emploi du temps
            </a>
          </Button>
        }
      />

      {douce && (
        <NextBanner
          lesson={data.today.find((l) => isSignatureOpen(l, now)) ?? next}
          now={now}
          empty={schedule.isPending ? 'Chargement de l’emploi du temps…' : schedule.isError ? 'Emploi du temps indisponible' : 'Aucun cours prévu'}
          onSelect={setSelected}
        />
      )}

      <div className={`${KPI_GRID} ${douce ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 xl:grid-cols-4'}`}>
        {!douce && (
          <SpotlightCard className={`@container/card isolate overflow-hidden ${CLICKABLE_CARD}`}>
            {next && next.start <= now && <ShaderBackground className="opacity-40" />}
            <CardHeader>
              <CardDescription>Prochain cours</CardDescription>
              <CardTitle as="div" className={KPI_VALUE}>
                {next ? (next.start <= now ? 'En cours' : formatTimeOrDay(next.start, now)) : '—'}
              </CardTitle>
              <CardAction>
                <Clock className="size-4 text-muted-foreground" aria-hidden />
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1 text-xs sm:text-sm">
              {next ? (
                <button type="button" onClick={() => setSelected(next)} className={`flex w-full flex-col items-start gap-1 text-left ${STRETCHED_LINK}`}>
                  <SubjectTitle name={next.subjectName} className="line-clamp-1 font-medium" />
                  <span className="text-muted-foreground">
                    {formatRange(next.start, next.end)}
                    {next.rooms[0] && ` · ${next.rooms[0].split(' · ')[0]}`}
                  </span>
                </button>
              ) : (
                <span className="text-muted-foreground">
                  {schedule.isPending ? 'Chargement…' : schedule.isError ? 'Emploi du temps indisponible' : 'Aucun cours prévu'}
                </span>
              )}
            </CardFooter>
          </SpotlightCard>
        )}

        <SpotlightCard className={CLICKABLE_CARD}>
          <CardHeader>
            <CardDescription>Cette semaine</CardDescription>
            <CardTitle as="div" className={KPI_VALUE}>
              {schedule.isPending ? <Skeleton className="h-8 w-20" /> : schedule.isError ? '—' : formatHours(weekHours)}
            </CardTitle>
            <CardAction>
              <CalendarCheck className="size-4 text-muted-foreground" aria-hidden />
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs sm:text-sm">
            {schedule.isError ? (
              <>
                <span className="font-medium">Données indisponibles</span>
                <Button variant="outline" size="xs" className="relative z-10" onClick={() => schedule.refetch()}>
                  Réessayer
                </Button>
              </>
            ) : (
              <>
                <span className="font-medium">{plural(week.length, 'séance')}</span>
                <a href="/emploi-du-temps" className={`text-muted-foreground hover:underline ${STRETCHED_LINK}`}>
                  {formatHours(weekRemaining)} {weekRemaining > 1 ? 'restantes' : 'restante'}
                </a>
              </>
            )}
          </CardFooter>
        </SpotlightCard>

        <SpotlightCard className={CLICKABLE_CARD}>
          <CardHeader>
            <CardDescription>Absences cumulées</CardDescription>
            <CardTitle as="div" className={KPI_VALUE}>
              {formatDuration(data.absences.total, 'Aucune')}
            </CardTitle>
            <CardAction>
              <CalendarX2 className="size-4 text-muted-foreground" aria-hidden />
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs sm:text-sm">
            <span className="font-medium">
              {!lateness ? 'Retards : —' : /^aucun/i.test(lateness) ? lateness : `Retards : ${formatDuration(lateness)}`}
            </span>
            <a href="/mes-absences" className={`line-clamp-2 text-muted-foreground hover:underline ${STRETCHED_LINK}`}>
              {data.absences.lastUnjustified ? (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span>Dernière injustifiée : {shortLongDate(data.absences.lastUnjustified.date, now)}</span>
                  <StatusBadge tone="danger">À justifier</StatusBadge>
                </span>
              ) : (
                'Rien à justifier'
              )}
            </a>
          </CardFooter>
        </SpotlightCard>

        <SpotlightCard className={CLICKABLE_CARD}>
          <CardHeader>
            <CardDescription>Devoirs à rendre</CardDescription>
            <CardTitle as="div" className={KPI_VALUE}>
              {homework ? homework.length : data.homework.length}
            </CardTitle>
            <CardAction>
              <NotebookPen className="size-4 text-muted-foreground" aria-hidden />
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs sm:text-sm">
            <a
              href="/emploi-du-temps"
              className={`line-clamp-2 text-muted-foreground hover:underline ${STRETCHED_LINK}`}
            >
              {homework?.[0]
                ? `Prochain : ${formatDateSmart(homework[0].due, now, "EEE d MMM 'à' HH:mm")}`
                : data.homework[0]
                  ? `Prochain : ${data.homework[0].day} ${data.homework[0].date}`
                  : 'Rien à rendre'}
            </a>
          </CardFooter>
        </SpotlightCard>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="reveal-list flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Aujourd’hui</CardTitle>
              <CardDescription className="first-letter:uppercase">{formatDay(now)}</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm" asChild>
                  <a href="/emploi-du-temps">
                    Semaine <ArrowRight />
                  </a>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="px-3">
              {data.today.length > 0 ? (
                <div className="reveal-list flex flex-col gap-1">
                  {data.today.map((lesson) => (
                    <LessonRow key={lesson.id} lesson={lesson} now={now} onSelect={() => setSelected(lesson)} />
                  ))}
                </div>
              ) : (
                <Empty className="py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarDays />
                    </EmptyMedia>
                    <EmptyTitle>Pas de cours aujourd’hui</EmptyTitle>
                    <EmptyDescription>
                      {next && !isSameDay(next.start, now)
                        ? `Prochain cours ${formatDate(next.start, "EEEE d MMMM 'à' HH:mm")}.`
                        : 'Profitez-en !'}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </CardContent>
          </Card>

          {data.booklet.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Prochaines phases du livret</CardTitle>
                <CardDescription>Jalons de votre parcours en alternance</CardDescription>
                <CardAction>
                  <Button variant="ghost" size="sm" asChild>
                    <a href="/fiche-etudiant">
                      Tout le livret <ArrowRight />
                    </a>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent>
                <BookletTimeline phases={data.booklet} />
              </CardContent>
            </Card>
          )}
        </div>

        <div className="reveal-list flex flex-col gap-4">
          {data.tutor && (
            <Card>
              <CardHeader>
                <CardTitle>Tuteur école</CardTitle>
                <CardAction>
                  <Button variant="ghost" size="sm" asChild>
                    <a href="/fiche-etudiant">
                      Fiche <ArrowRight />
                    </a>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <PersonHeader person={data.tutor} subtitle="Votre référent pédagogique" />
                <PersonContactButtons person={data.tutor} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Devoirs à rendre</CardTitle>
            </CardHeader>
            <CardContent>
              {(homework ?? []).length === 0 && data.homework.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun devoir à rendre.</p>
              ) : (
                <ul className="reveal-list flex flex-col gap-3">
                  {(homework ?? []).length > 0
                    ? homework!.map((item) => (
                        <li key={item.id} className="flex gap-3">
                          <DateTile ms={item.due} />
                          <div className="min-w-0 text-sm">
                            <SubjectTitle name={stripLevel(item.title)} className="line-clamp-2 font-medium" />
                            {item.description && <p className="line-clamp-2 text-muted-foreground">{item.description}</p>}
                          </div>
                        </li>
                      ))
                    : data.homework.map((item) => (
                        <li key={`${item.date}-${item.title}`} className="text-sm">
                          <span className="font-medium">
                            {item.day} {item.date}
                          </span>{' '}
                          — {item.title}
                        </li>
                      ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {data.news.length > 0 && <NewsCarousel items={data.news} />}
        </div>
      </div>

      <LessonSheet lesson={selected} now={now} onOpenChange={(open) => !open && setSelected(undefined)} />
    </>
  );
}

function formatTimeOrDay(ms: number, now: number): string {
  return isSameDay(ms, now) ? formatDate(ms, 'HH:mm') : formatDateSmart(ms, now, 'EEE d MMM');
}

function DateTile({ ms }: { ms: number }) {
  return (
    <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-md border bg-muted/40 py-1">
      <span className="text-[10px] font-medium uppercase text-muted-foreground">{formatDate(ms, 'EEE')}</span>
      <span className="text-lg leading-none font-semibold tabular-nums">{formatDate(ms, 'd')}</span>
      <span className="text-[10px] text-muted-foreground">{formatDate(ms, 'MMM')}</span>
    </div>
  );
}
