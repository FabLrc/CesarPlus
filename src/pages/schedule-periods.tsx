import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  getDay,
  getDaysInMonth,
  isSameDay,
  isSameMonth,
  isWeekend,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { type KeyboardEvent as ReactKeyboardEvent, useRef, useState } from 'react';
import { formatDate, formatDay, formatHours, formatRange, formatTime, plural, splitSubject } from '@/lib/format';
import type { Lesson } from '@/lib/parse/schedule';
import { subjectColor } from '@/lib/subject-colors';
import { cn } from '@/lib/utils';

const HOUR_MS = 3_600_000;
const MAX_CHIPS = 3;

/** Séances regroupées par jour (clé : minuit local), triées par heure. */
function groupByDay(lessons: Lesson[]): Map<number, Lesson[]> {
  const days = new Map<number, Lesson[]>();
  for (const lesson of lessons) {
    const key = startOfDay(lesson.start).getTime();
    const list = days.get(key);
    if (list) list.push(lesson);
    else days.set(key, [lesson]);
  }
  for (const list of days.values()) list.sort((a, b) => a.start - b.start);
  return days;
}

export function MonthGrid({
  month,
  lessons,
  now,
  onSelect,
  onSelectDay,
}: {
  month: number;
  lessons: Lesson[];
  now: number;
  onSelect: (lesson: Lesson) => void;
  onSelectDay: (day: number) => void;
}) {
  const monthStart = startOfMonth(month);
  const hasWeekend = lessons.some((l) => isWeekend(l.start));
  const allDays = eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 1 }),
  });
  const days = hasWeekend ? allDays : allDays.filter((day) => !isWeekend(day));
  const columns = hasWeekend ? 7 : 5;
  const byDay = groupByDay(lessons);
  const template = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };

  return (
    <div>
      <div className="grid border-t py-2 text-center text-xs text-muted-foreground uppercase" style={template}>
        {days.slice(0, columns).map((day) => (
          <div key={day.getTime()}>{formatDate(day, 'EEE')}</div>
        ))}
      </div>
      <div className="grid gap-px border-t bg-border" style={template}>
        {days.map((day) => {
          const key = day.getTime();
          const inMonth = isSameMonth(day, monthStart);
          const today = isSameDay(day, now);
          const dayLessons = byDay.get(key) ?? [];
          return (
            <div key={key} className={cn('relative flex min-h-16 flex-col gap-1 p-1 sm:min-h-28 sm:p-1.5', inMonth ? 'bg-card' : 'bg-muted')}>
              <button
                type="button"
                aria-label={formatDay(key)}
                onClick={() => onSelectDay(key)}
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums hover:bg-accent sm:self-start',
                  // Petits écrans : toute la cellule ouvre le jour.
                  'after:absolute after:inset-0 sm:after:hidden',
                  !inMonth && 'text-muted-foreground opacity-60',
                  today && 'bg-brand text-brand-foreground hover:bg-brand/90',
                )}
              >
                {formatDate(day, 'd')}
              </button>
              <div className="flex flex-wrap gap-0.5 sm:hidden">
                {dayLessons.slice(0, 6).map((lesson) => (
                  <span key={lesson.id} className={cn('size-1.5 rounded-full', subjectColor(lesson.subjectId).dot, lesson.cancelled && 'opacity-40')} aria-hidden />
                ))}
              </div>
              {dayLessons.slice(0, MAX_CHIPS).map((lesson) => {
                const { code, label } = splitSubject(lesson.subjectName);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onSelect(lesson)}
                    title={`${formatRange(lesson.start, lesson.end)} · ${lesson.subjectName}`}
                    aria-label={`${formatDay(key)}, ${formatRange(lesson.start, lesson.end)} : ${label}${lesson.cancelled ? ' (annulé)' : ''}`}
                    className={cn(
                      'hidden w-full items-center gap-1 rounded-sm border-l-2 px-1 py-0.5 text-left text-[11px] leading-tight transition-colors focus-visible:-outline-offset-2 sm:flex',
                      subjectColor(lesson.subjectId).event,
                      lesson.end < now && 'saturate-50',
                      lesson.cancelled && 'line-through opacity-70',
                    )}
                  >
                    <span className="shrink-0 tabular-nums text-muted-foreground">{formatTime(lesson.start)}</span>
                    <span className="truncate font-medium">{code ?? label}</span>
                  </button>
                );
              })}
              {dayLessons.length > MAX_CHIPS && (
                <button
                  type="button"
                  onClick={() => onSelectDay(key)}
                  className="hidden px-1 text-left text-[11px] text-muted-foreground hover:text-foreground hover:underline sm:block"
                >
                  + {dayLessons.length - MAX_CHIPS} autre{dayLessons.length - MAX_CHIPS > 1 ? 's' : ''}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const LEVELS = ['bg-brand/20', 'bg-brand/45', 'bg-brand text-brand-foreground'];

function level(hours: number): string {
  return hours >= 7 ? LEVELS[2]! : hours >= 4 ? LEVELS[1]! : LEVELS[0]!;
}

/** Les 12 mois de l'année scolaire qui commence à `yearStart` (septembre). */
export function YearGrid({
  yearStart,
  lessons,
  now,
  onSelectDay,
  onSelectMonth,
}: {
  yearStart: number;
  lessons: Lesson[];
  now: number;
  onSelectDay: (day: number) => void;
  onSelectMonth: (month: number) => void;
}) {
  const start = new Date(yearStart);
  const byDay = groupByDay(lessons.filter((l) => !l.cancelled));
  const stats = (key: number) => {
    const list = byDay.get(key) ?? [];
    return { count: list.length, hours: list.reduce((sum, l) => sum + (l.end - l.start) / HOUR_MS, 0) };
  };
  const firstDay = new Date(start.getFullYear(), start.getMonth(), 1).getTime();
  const nextYearStart = new Date(start.getFullYear() + 1, start.getMonth(), 1).getTime();
  const [focusKey, setActiveKey] = useState<number>();
  // Si la période affichée change, la case mémorisée n'existe plus : retour à aujourd'hui ou au 1er jour.
  const activeKey =
    focusKey !== undefined && focusKey >= firstDay && focusKey < nextYearStart
      ? focusKey
      : now >= firstDay && now < nextYearStart
        ? startOfDay(now).getTime()
        : firstDay;
  const gridRef = useRef<HTMLDivElement>(null);

  const moveFocus = (event: ReactKeyboardEvent<HTMLButtonElement>, key: number) => {
    const delta =
      event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' ? -7 : event.key === 'ArrowDown' ? 7 : 0;
    if (delta === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const next = new Date(key);
    next.setDate(next.getDate() + delta);
    const nextKey = startOfDay(next).getTime();
    const button = gridRef.current?.querySelector<HTMLButtonElement>(`[data-day-key="${nextKey}"]`);
    if (button) {
      setActiveKey(nextKey);
      button.focus();
    }
  };

  return (
    <div ref={gridRef} className="flex flex-col gap-4 p-4">
      <div className="reveal-list grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 12 }, (_, offset) => {
          const first = new Date(start.getFullYear(), start.getMonth() + offset, 1);
          const yearNumber = first.getFullYear();
          const monthIndex = first.getMonth();
          const leading = (getDay(first) + 6) % 7;
          const length = getDaysInMonth(first);
          const monthHours = Array.from({ length }, (_, i) => stats(new Date(yearNumber, monthIndex, i + 1).getTime()).hours).reduce(
            (sum, hours) => sum + hours,
            0,
          );
          return (
            <section key={offset} className="flex flex-col gap-2 rounded-lg border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectMonth(first.getTime())}
                  className="text-sm font-semibold first-letter:uppercase hover:underline"
                >
                  {formatDate(first, 'MMMM')}
                  {(offset === 0 || monthIndex === 0) && <span className="ml-1 font-normal text-muted-foreground">{yearNumber}</span>}
                </button>
                <span className="text-xs text-muted-foreground tabular-nums">{monthHours > 0 ? formatHours(monthHours) : '—'}</span>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground uppercase" aria-hidden>
                {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letter, i) => (
                  <span key={i}>{letter}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: leading }, (_, i) => (
                  <span key={`blank-${i}`} />
                ))}
                {Array.from({ length }, (_, i) => {
                  const date = new Date(yearNumber, monthIndex, i + 1);
                  const key = date.getTime();
                  const { count, hours } = stats(key);
                  const label = count > 0 ? `${formatDay(key)} ${yearNumber}, ${plural(count, 'séance')}, ${formatHours(hours)}` : `${formatDay(key)} ${yearNumber}`;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-day-key={key}
                      tabIndex={activeKey === key ? 0 : -1}
                      onFocus={() => setActiveKey(key)}
                      onKeyDown={(event) => moveFocus(event, key)}
                      onClick={() => onSelectDay(key)}
                      aria-label={label}
                      title={label}
                      className={cn(
                        'flex aspect-square items-center justify-center rounded-md text-[11px] tabular-nums transition-colors hover:ring-2 hover:ring-brand/40 focus-visible:-outline-offset-2',
                        count > 0 ? level(hours) : 'text-muted-foreground hover:bg-accent',
                        count === 0 && isWeekend(date) && 'text-muted-foreground/60',
                        isSameDay(date, now) && 'ring-2 ring-brand',
                      )}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
        <span>Aucune séance</span>
        <span className="size-3.5 rounded-sm border" aria-hidden />
        <span>Moins d’heures</span>
        {LEVELS.map((classes) => (
          <span key={classes} className={cn('size-3.5 rounded-sm', classes)} aria-hidden />
        ))}
        <span>Plus d’heures</span>
      </div>
    </div>
  );
}
