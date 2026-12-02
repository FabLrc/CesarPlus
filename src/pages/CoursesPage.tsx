import { ArrowDownUp, ChevronLeft, ChevronRight, PenLine, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useCourses, useSchedule } from '@/app/data';
import { navigate } from '@/app/router';
import { useShell } from '@/app/shell-context';
import { SubjectTitle } from '@/components/lesson';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useNow } from '@/hooks/use-now';
import { capitalizeWords, formatDateSmart, formatHours, formatTime, plural, splitSubject } from '@/lib/format';
import type { CoursesPagination } from '@/lib/parse/courses';
import { subjectColor } from '@/lib/subject-colors';
import { cn } from '@/lib/utils';

interface Progression {
  done: number;
  scheduled: number;
  planned: number;
  next?: number;
}

export function CoursesPage() {
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<CoursesPagination>();
  const courses = useCourses(page, pagination);
  const schedule = useSchedule();
  const shell = useShell();
  const now = useNow();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo'>('all');
  const [byNext, setByNext] = useState(false);

  useEffect(() => {
    const next = courses.data?.pagination;
    if (!next) return;
    setPagination(next);
    if (!courses.isPlaceholderData && next.page !== page) setPage(next.page);
  }, [courses.data, courses.isPlaceholderData, page]);

  const progression = useMemo(() => {
    const map = new Map<string, Progression>();
    if (!schedule.data) return map;
    for (const subject of schedule.data.subjects) map.set(subject.id, { done: 0, scheduled: 0, planned: subject.plannedHours });
    for (const lesson of schedule.data.lessons) {
      if (lesson.cancelled) continue;
      const entry = map.get(lesson.subjectId) ?? { done: 0, scheduled: 0, planned: 0 };
      const hours = (lesson.end - lesson.start) / 3_600_000;
      entry.scheduled += hours;
      if (lesson.end <= now) entry.done += hours;
      else if (entry.next === undefined) entry.next = lesson.start;
      map.set(lesson.subjectId, entry);
    }
    return map;
  }, [schedule.data, now]);

  if (courses.isPending) return <PageSkeleton variant="table" />;
  if (courses.isError) return <PageError error={courses.error} onRetry={() => courses.refetch()} />;

  const todo = courses.data.rows.filter((row) => row.ama.href);
  const needle = query.trim().toLowerCase();
  const rows = (filter === 'todo' ? todo : courses.data.rows).filter(
    (row) => !needle || `${row.name} ${row.teachers.join(' ')}`.toLowerCase().includes(needle),
  );
  // Tri par prochaine séance : les matières sans séance à venir passent en dernier.
  if (byNext) {
    const nextOf = (id: string) => progression.get(id)?.next ?? Number.POSITIVE_INFINITY;
    rows.sort((a, b) => nextOf(a.id) - nextOf(b.id));
  }
  const session = shell.sessions.find((s) => s.selected)?.label;
  const pageInfo = courses.data.pagination;
  const paginated = Boolean(pageInfo && pageInfo.totalPages > 1);

  return (
    <>
      <PageHeader
        title="Mes cours"
        description={`${plural(courses.data.total, 'matière')}${session ? ` · Session ${session}` : ''}`}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Rechercher une matière ou un formateur"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={paginated ? 'Rechercher dans cette page…' : 'Matière ou formateur…'}
            className="pl-8"
          />
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Filtrer les matières"
          value={filter}
          onValueChange={(value) => value && setFilter(value as 'all' | 'todo')}
        >
          <ToggleGroupItem value="all">Toutes</ToggleGroupItem>
          <ToggleGroupItem value="todo">
            AMA à compléter
            {todo.length > 0 && !paginated && (
              <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{todo.length}</span>
            )}
          </ToggleGroupItem>
        </ToggleGroup>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={byNext}
          className={byNext ? 'bg-accent' : undefined}
          onClick={() => setByNext((value) => !value)}
        >
          <ArrowDownUp /> Prochaine séance
        </Button>
        {courses.data.total > courses.data.rows.length && (
          <span role="status" className="text-xs text-muted-foreground sm:ml-auto">
            {courses.isFetching
              ? 'Chargement de la page…'
              : `${courses.data.rows.length} sur ${courses.data.total} affichés`}
          </span>
        )}
      </div>

      <Card className="overflow-hidden py-0" aria-busy={courses.isFetching}>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="pl-4">Matière</TableHead>
              <TableHead className="hidden md:table-cell">Formateurs</TableHead>
              <TableHead className="hidden w-56 lg:table-cell">Progression</TableHead>
              <TableHead className="hidden xl:table-cell">Prochaine séance</TableHead>
              <TableHead className="hidden pr-4 text-right sm:table-cell">Statut AMA</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="reveal-list">
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyTitle>Aucun cours</EmptyTitle>
                      <EmptyDescription>Aucune matière ne correspond à la recherche.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => {
              const progress = progression.get(row.id);
              const target = progress ? Math.max(progress.planned, progress.scheduled) : 0;
              return (
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  // Les liens de la ligne sont gérés par la délégation globale ; le reste de la ligne ouvre le cours.
                  onClick={(event) => !(event.target as Element).closest('a') && navigate(row.href)}
                >
                  <TableCell className="max-w-0 pl-4 whitespace-normal sm:max-w-none">
                    <div className="flex items-center gap-3">
                      <span className={cn('size-2.5 shrink-0 rounded-full', subjectColor(row.id).dot)} aria-hidden />
                      <a href={row.href} className="font-medium hover:underline">
                        <SubjectTitle name={row.name} />
                      </a>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 pl-5.5 text-xs text-muted-foreground md:hidden">
                      {row.teachers.length > 0 && <span>{row.teachers.map(capitalizeWords).join(', ')}</span>}
                      {progress?.next !== undefined && (
                        <span className="first-letter:uppercase">
                          Prochaine : {formatDateSmart(progress.next, now, 'EEE d MMM')} · {formatTime(progress.next)}
                        </span>
                      )}
                      {progress && target > 0 && (
                        <span className="tabular-nums">
                          Progression : {formatHours(progress.done)} / {formatHours(target)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 sm:hidden">
                      {row.ama.href ? (
                        <Button size="sm" variant="secondary" className="h-7" asChild>
                          <a href={row.ama.href}>
                            <PenLine /> {row.ama.label}
                            <span className="sr-only"> : {splitSubject(row.name).label}</span>
                          </a>
                        </Button>
                      ) : (
                        <span className="text-xs leading-tight text-muted-foreground">
                          {row.ama.label || 'Aucun statut'}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {row.teachers.length ? row.teachers.map(capitalizeWords).join(', ') : '—'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {schedule.isPending ? (
                      <Skeleton className="h-2 w-full" />
                    ) : progress && target > 0 && progress.done === 0 ? (
                      <span className="text-xs text-muted-foreground tabular-nums">À venir · {formatHours(target)}</span>
                    ) : progress && target > 0 ? (
                      <div className="space-y-1.5">
                        <Progress
                          value={(progress.done / target) * 100}
                          aria-label={`Progression de ${splitSubject(row.name).label}`}
                          className="h-1.5"
                        />
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {formatHours(progress.done)} / {formatHours(target)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground xl:table-cell">
                    {progress?.next ? (
                      <span className="inline-block first-letter:uppercase">
                        {formatDateSmart(progress.next, now, 'EEE d MMM')} · {formatTime(progress.next)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="hidden pr-4 text-right sm:table-cell">
                    {row.ama.href ? (
                      <Button size="sm" variant="secondary" className="h-7" asChild>
                        <a href={row.ama.href}>
                          <PenLine /> {row.ama.label}
                          <span className="sr-only"> : {splitSubject(row.name).label}</span>
                        </a>
                      </Button>
                    ) : (
                      <span className="text-xs leading-tight whitespace-normal text-muted-foreground">
                        {row.ama.label || 'Aucun statut'}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {pageInfo && pageInfo.totalPages > 1 ? (
        <nav aria-label="Pagination des cours" className="flex flex-wrap items-center justify-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={pageInfo.page <= 1 || courses.isFetching}
            onClick={() => setPage(Math.max(1, pageInfo.page - 1))}
          >
            <ChevronLeft /> Précédente
          </Button>
          <span role="status" className="text-sm text-muted-foreground">
            Page {pageInfo.page} sur {pageInfo.totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={pageInfo.page >= pageInfo.totalPages || courses.isFetching}
            onClick={() => setPage(Math.min(pageInfo.totalPages, pageInfo.page + 1))}
          >
            Suivante <ChevronRight />
          </Button>
        </nav>
      ) : courses.data.total > courses.data.rows.length ? (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" asChild>
            <a href="/mes-cours" data-classic="true">
              Ouvrir toutes les matières dans l’interface d’origine
            </a>
          </Button>
        </div>
      ) : null}
    </>
  );
}
