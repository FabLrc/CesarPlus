import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  isSameYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { Calendar, CalendarArrowDown, CalendarRange, CalendarX2, ChevronLeft, ChevronRight, Columns3, LayoutList, Video } from 'lucide-react';
import { type CSSProperties, useEffect, useState } from 'react';
import { useSchedule } from '@/app/data';
import { exportCalendar } from '@/app/shell/CommandMenu';
import { LessonRow, LessonSheet, SubjectTitle } from '@/components/lesson';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useIsMobile } from '@/hooks/use-mobile';
import { useNow } from '@/hooks/use-now';
import { formatDateSmart, formatDate, formatDay, formatHours, formatRange, formatTime, plural, splitSubject } from '@/lib/format';
import { isSignatureOpen, type Lesson } from '@/lib/parse/schedule';
import { subjectColor } from '@/lib/subject-colors';
import { cn } from '@/lib/utils';
import { MonthGrid, YearGrid } from './schedule-periods';

const HOUR_PX = 52;
const HOUR_MS = 3_600_000;

type View = 'week' | 'list' | 'month' | 'year';
type Unit = 'week' | 'month' | 'year';

const UNIT_TEXT: Record<Unit, { previous: string; next: string; empty: string; hours: string }> = {
  week: { previous: 'Semaine précédente', next: 'Semaine suivante', empty: 'Aucun cours cette semaine', hours: 'Heures de la semaine' },
  month: { previous: 'Mois précédent', next: 'Mois suivant', empty: 'Aucun cours ce mois-ci', hours: 'Heures du mois' },
  year: {
    previous: 'Année scolaire précédente',
    next: 'Année scolaire suivante',
    empty: 'Aucun cours cette année scolaire',
    hours: 'Heures de l’année scolaire',
  },
};

function unitOf(view: View): Unit {
  return view === 'month' || view === 'year' ? view : 'week';
}

/** L'année scolaire court de septembre à août (session « 2026-2027 » : 1er sept. 2026 → 31 août 2027). */
function startOfSchoolYear(at: number): Date {
  const date = new Date(at);
  return new Date(date.getMonth() >= 8 ? date.getFullYear() : date.getFullYear() - 1, 8, 1);
}

/** Bornes (début, fin) de la période qui contient `at`. */
function periodRange(unit: Unit, at: number): [number, number] {
  if (unit === 'month') return [startOfMonth(at).getTime(), endOfMonth(at).getTime()];
  if (unit === 'year') {
    const start = startOfSchoolYear(at);
    return [start.getTime(), new Date(start.getFullYear() + 1, 7, 31, 23, 59, 59, 999).getTime()];
  }
  return [startOfWeek(at, { weekStartsOn: 1 }).getTime(), endOfWeek(at, { weekStartsOn: 1 }).getTime()];
}

function shiftPeriod(unit: Unit, at: number, step: number): number {
  if (unit === 'month') return startOfMonth(addMonths(at, step)).getTime();
  if (unit === 'year') return addYears(startOfSchoolYear(at), step).getTime();
  return addWeeks(at, step).getTime();
}

/** « novembre 2026 », ou « octobre – novembre 2026 » pour une semaine à cheval sur deux mois. */
function monthLabel(start: number, end: number): string {
  if (isSameMonth(start, end)) return formatDate(start, 'MMMM yyyy');
  return isSameYear(start, end)
    ? `${formatDate(start, 'MMMM')} – ${formatDate(end, 'MMMM yyyy')}`
    : `${formatDate(start, 'MMMM yyyy')} – ${formatDate(end, 'MMMM yyyy')}`;
}

function initialWeek(now: number): number {
  const day = new Date(now).getDay();
  // Le week-end, on affiche directement la semaine suivante.
  const base = day === 0 || day === 6 ? addDays(now, 2) : new Date(now);
  return startOfWeek(base, { weekStartsOn: 1 }).getTime();
}

export function SchedulePage() {
  const schedule = useSchedule();
  const now = useNow();
  const isMobile = useIsMobile();
  /** Une date quelconque de la période affichée (semaine, mois ou année selon la vue). */
  const [anchor, setAnchor] = useState(() => initialWeek(Date.now()));
  const [view, setView] = useState<View>();
  const [selected, setSelected] = useState<Lesson>();
  const activeView = view ?? (isMobile ? 'list' : 'week');
  const unit = unitOf(activeView);
  const [rangeStart, rangeEnd] = periodRange(unit, anchor);
  const text = UNIT_TEXT[unit];

  // ← / → : période précédente / suivante (hors saisie et fenêtres ouvertes).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, button, a, [role="button"], [role="slider"], [role="listbox"], [role="menu"]'))
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      setAnchor((current) => shiftPeriod(unit, current, step));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [unit]);

  if (schedule.isPending) return <PageSkeleton variant="calendar" />;
  if (schedule.isError) return <PageError error={schedule.error} onRetry={() => schedule.refetch()} />;

  const changeView = (next: View) => {
    const nextUnit = unitOf(next);
    if (nextUnit !== unit) {
      const containsToday = now >= rangeStart && now <= rangeEnd;
      if (nextUnit === 'week') setAnchor(containsToday ? initialWeek(now) : rangeStart);
      else setAnchor(containsToday ? now : unit === 'week' ? addDays(rangeStart, 3).getTime() : rangeStart);
    }
    setView(next);
  };
  /** Depuis le mois ou l'année : ouvre la semaine (ou la liste sur mobile) du jour choisi. */
  const openDay = (day: number) => {
    setAnchor(day);
    setView(isMobile ? 'list' : 'week');
  };
  const openMonth = (month: number) => {
    setAnchor(month);
    setView('month');
  };

  const lessons = schedule.data.lessons.filter((l) => l.start >= rangeStart && l.start <= rangeEnd);
  const homework = schedule.data.homework.filter((h) => h.due >= startOfDay(now).getTime());
  const totalHours = lessons.filter((l) => !l.cancelled).reduce((sum, l) => sum + (l.end - l.start) / HOUR_MS, 0);
  const isCurrent = rangeStart === periodRange(unit, now)[0];

  // Semaine : le week-end n'est affiché (et décrit) que s'il contient des séances.
  const lastDay = addDays(rangeStart, lessons.some((l) => [0, 6].includes(new Date(l.start).getDay())) ? 6 : 4).getTime();
  const title =
    unit === 'week' ? monthLabel(rangeStart, lastDay) : unit === 'month' ? formatDate(rangeStart, 'MMMM yyyy') : `${formatDate(rangeStart, 'yyyy')}–${formatDate(rangeEnd, 'yyyy')}`;
  const period = unit === 'week' ? `${formatDate(rangeStart, 'd MMM')} – ${formatDate(lastDay, 'd MMM yyyy')}` : title;

  const bySubject = new Map<string, { name: string; hours: number }>();
  for (const lesson of lessons) {
    if (lesson.cancelled) continue;
    const entry = bySubject.get(lesson.subjectId) ?? { name: lesson.subjectName, hours: 0 };
    entry.hours += (lesson.end - lesson.start) / HOUR_MS;
    bySubject.set(lesson.subjectId, entry);
  }

  return (
    <>
      <PageHeader
        title="Emploi du temps"
        description={`${period} · ${formatHours(totalHours)} de cours`}
        actions={
          <Button variant="outline" size="sm" onClick={exportCalendar}>
            <CalendarArrowDown /> Exporter (.ics)
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex flex-wrap items-center gap-2 border-b p-3">
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="size-8" aria-label={text.previous} onClick={() => setAnchor(shiftPeriod(unit, anchor, -1))}>
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isCurrent}
                onClick={() => setAnchor(unit === 'week' ? initialWeek(Date.now()) : Date.now())}
              >
                Aujourd’hui
              </Button>
              <Button variant="outline" size="icon" className="size-8" aria-label={text.next} onClick={() => setAnchor(shiftPeriod(unit, anchor, 1))}>
                <ChevronRight />
              </Button>
            </div>
            <div className="text-sm font-medium first-letter:uppercase">{title}</div>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              className="ml-auto"
              value={activeView}
              onValueChange={(value) => value && changeView(value as View)}
            >
              <ToggleGroupItem value="week" aria-label="Vue semaine">
                <Columns3 /> <span className="hidden sm:inline">Semaine</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="list" aria-label="Vue liste">
                <LayoutList /> <span className="hidden sm:inline">Liste</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="month" aria-label="Vue mois">
                <Calendar /> <span className="hidden sm:inline">Mois</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="year" aria-label="Vue année">
                <CalendarRange /> <span className="hidden sm:inline">Année</span>
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div key={`${activeView}-${rangeStart}`} className="reveal-fade">
            {lessons.length === 0 ? (
              <Empty className="py-16">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarX2 />
                  </EmptyMedia>
                  <EmptyTitle>{text.empty}</EmptyTitle>
                  <EmptyDescription>Période en entreprise ou sans séance planifiée.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : activeView === 'week' ? (
              <WeekGrid weekStart={rangeStart} lessons={lessons} now={now} onSelect={setSelected} />
            ) : activeView === 'list' ? (
              <AgendaList lessons={lessons} now={now} onSelect={setSelected} />
            ) : activeView === 'month' ? (
              <MonthGrid month={rangeStart} lessons={lessons} now={now} onSelect={setSelected} onSelectDay={openDay} />
            ) : (
              <YearGrid yearStart={rangeStart} lessons={lessons} now={now} onSelectDay={openDay} onSelectMonth={openMonth} />
            )}
          </div>
        </Card>

        <div className="reveal-list flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Devoirs à rendre</CardTitle>
              <CardDescription>Échéances à venir</CardDescription>
            </CardHeader>
            <CardContent>
              {homework.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun devoir à rendre.</p>
              ) : (
                <ul className="reveal-list flex flex-col gap-3 text-sm">
                  {homework.map((item) => (
                    <li key={item.id} className="space-y-0.5">
                      <SubjectTitle name={item.title} className="font-medium" />
                      <div className="text-xs text-muted-foreground first-letter:uppercase">
                        {formatDateSmart(item.due, now, "EEEE d MMMM 'à' HH:mm")}
                      </div>
                      {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{text.hours}</CardTitle>
              <CardDescription>{plural(bySubject.size, 'matière')}</CardDescription>
            </CardHeader>
            <CardContent>
              {bySubject.size === 0 ? (
                <p className="text-sm text-muted-foreground">Aucune séance.</p>
              ) : (
                <ul className="reveal-list flex flex-col gap-2.5 text-sm">
                  {[...bySubject.entries()].sort((a, b) => b[1].hours - a[1].hours).map(([id, entry]) => (
                    <li key={id} className="flex items-center gap-3">
                      <span className={cn('size-2.5 shrink-0 rounded-full', subjectColor(id).dot)} aria-hidden />
                      <SubjectTitle name={entry.name} className="flex-1 truncate" />
                      <span className="shrink-0 tabular-nums text-muted-foreground">{formatHours(entry.hours)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <LessonSheet lesson={selected} now={now} onOpenChange={(open) => !open && setSelected(undefined)} />
    </>
  );
}

interface LessonPlacement {
  column: number;
  columns: number;
}

/** Colonnes côte à côte pour les séances qui se chevauchent (les groupes disjoints repartent à une colonne). */
function overlapPlacements(lessons: Lesson[]): Map<string, LessonPlacement> {
  const placements = new Map<string, LessonPlacement>();
  const sorted = [...lessons].sort((a, b) => a.start - b.start || b.end - a.end);
  let group: { lesson: Lesson; column: number }[] = [];
  let ends: number[] = [];
  let groupEnd = 0;

  const flush = () => {
    if (group.length === 0) return;
    for (const entry of group) placements.set(entry.lesson.id, { column: entry.column, columns: ends.length });
    group = [];
    ends = [];
    groupEnd = 0;
  };

  for (const lesson of sorted) {
    if (group.length > 0 && lesson.start >= groupEnd) flush();
    let column = ends.findIndex((end) => end <= lesson.start);
    if (column === -1) column = ends.length;
    ends[column] = lesson.end;
    group.push({ lesson, column });
    groupEnd = Math.max(groupEnd, lesson.end);
  }
  flush();

  return placements;
}

function WeekGrid({
  weekStart,
  lessons,
  now,
  onSelect,
}: {
  weekStart: number;
  lessons: Lesson[];
  now: number;
  onSelect: (lesson: Lesson) => void;
}) {
  const hasWeekend = lessons.some((l) => [0, 6].includes(new Date(l.start).getDay()));
  const days = Array.from({ length: hasWeekend ? 7 : 5 }, (_, i) => addDays(weekStart, i).getTime());
  const hours = lessons.flatMap((l) => [new Date(l.start).getHours(), new Date(l.end - 1).getHours() + 1]);
  const firstHour = Math.min(8, ...hours);
  const lastHour = Math.max(18, ...hours);
  const slots = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);
  const offset = (ms: number) => {
    const d = new Date(ms);
    return ((d.getHours() - firstHour) * 60 + d.getMinutes()) * (HOUR_PX / 60);
  };
  const placements = overlapPlacements(lessons);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="grid border-b" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` }}>
          <div />
          {days.map((day) => {
            const today = isSameDay(day, now);
            return (
              <div key={day} className="border-l px-2 py-2 text-center">
                <div className="text-xs text-muted-foreground uppercase">{formatDate(day, 'EEE')}</div>
                <div
                  className={cn(
                    'mx-auto mt-0.5 flex size-8 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                    today && 'bg-brand text-brand-foreground',
                  )}
                  aria-current={today ? 'date' : undefined}
                >
                  {formatDate(day, 'd')}
                </div>
              </div>
            );
          })}
        </div>
        <div className="relative grid" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` }}>
          <div>
            {slots.map((hour) => (
              <div key={hour} className="relative text-right text-[11px] text-muted-foreground tabular-nums" style={{ height: HOUR_PX }}>
                <span className="absolute -top-2 right-2">{hour === firstHour ? '' : `${String(hour).padStart(2, '0')}:00`}</span>
              </div>
            ))}
          </div>
          {days.map((day, dayIndex) => {
            const dayLessons = lessons.filter((l) => isSameDay(l.start, day));
            const today = isSameDay(day, now);
            return (
              <div key={day} className={cn('relative border-l', today && 'bg-brand/[0.06]')}>
                {slots.map((hour) => (
                  <div key={hour} className="border-b border-dashed border-border/60" style={{ height: HOUR_PX }} />
                ))}
                {today && offset(now) > 0 && offset(now) < slots.length * HOUR_PX && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: offset(now) }}>
                    <span className="-ml-1 size-2 rounded-full bg-destructive" />
                    <span className="h-px flex-1 bg-destructive" />
                  </div>
                )}
                {dayLessons.map((lesson) => {
                  const color = subjectColor(lesson.subjectId);
                  const { code, label } = splitSubject(lesson.subjectName);
                  const top = offset(lesson.start);
                  const height = Math.max(offset(lesson.end) - top, 28);
                  const placement = placements.get(lesson.id) ?? { column: 0, columns: 1 };
                  const width = 100 / placement.columns;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => onSelect(lesson)}
                      aria-label={`${formatDay(lesson.start)}, ${formatRange(lesson.start, lesson.end)} : ${label}${lesson.cancelled ? ' (annulé)' : ''}${isSignatureOpen(lesson, now) ? ' (à émarger)' : ''}`}
                      className={cn(
                        'reveal-item',
                        'absolute flex min-w-0 flex-col gap-0.5 overflow-hidden rounded-md border-l-[3px] px-2 py-1.5 text-left text-xs transition-colors focus-visible:-outline-offset-2',
                        color.event,
                        lesson.end < now && 'saturate-50',
                        lesson.cancelled && 'line-through opacity-70',
                      )}
                      style={
                        {
                          top: top + 1,
                          left: `calc(${placement.column * width}% + 4px)`,
                          width: `calc(${width}% - 8px)`,
                          height: height - 2,
                          '--i': dayIndex,
                        } as CSSProperties
                      }
                    >
                      <span className={cn('font-mono text-[10px] font-medium', color.text)}>{code}</span>
                      <span className="line-clamp-3 leading-snug font-medium text-foreground">{label}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {formatTime(lesson.start)} – {formatTime(lesson.end)}
                      </span>
                      {lesson.rooms[0] && <span className="truncate text-muted-foreground">{lesson.rooms[0].split(' · ')[0]}</span>}
                      {lesson.teamsUrl && <Video className="absolute top-1.5 right-1.5 size-3.5 text-muted-foreground" />}
                      {isSignatureOpen(lesson, now) ? (
                        <span className="absolute right-1.5 bottom-1.5 rounded bg-amber-500/15 px-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                          À émarger
                        </span>
                      ) : (
                        (lesson.cancelled || (lesson.end < now && lesson.signature === 'unsigned')) && (
                          <span className="absolute right-1.5 bottom-1.5 rounded bg-destructive/10 px-1 text-[10px] font-medium text-destructive no-underline">
                            {lesson.cancelled ? 'Annulé' : 'Non émargé'}
                          </span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AgendaList({ lessons, now, onSelect }: { lessons: Lesson[]; now: number; onSelect: (lesson: Lesson) => void }) {
  const days = [...new Set(lessons.map((l) => startOfDay(l.start).getTime()))];
  return (
    <div className="reveal-list divide-y">
      {days.map((day) => (
        <section key={day} className="p-3">
          <h2 className={cn('px-3 pb-1 text-sm font-semibold first-letter:uppercase', isSameDay(day, now) && 'text-brand')}>
            {formatDate(day, 'EEEE d MMMM')}
            {isSameDay(day, now) && <span className="ml-2 text-xs font-normal text-muted-foreground">aujourd’hui</span>}
          </h2>
          {lessons
            .filter((l) => isSameDay(l.start, day))
            .map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} now={now} onSelect={() => onSelect(lesson)} />
            ))}
        </section>
      ))}
    </div>
  );
}
