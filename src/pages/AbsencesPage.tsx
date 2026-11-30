import { CalendarCheck2, Clock, FileUp, Info, Timer, TriangleAlert } from 'lucide-react';
import { useAbsences } from '@/app/data';
import { useShell } from '@/app/shell-context';
import { SubjectTitle } from '@/components/lesson';
import { KPI_GRID, PageError, PageHeader, PageSkeleton } from '@/components/page';
import { StatusBadge, type Tone } from '@/components/status-badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/spotlight-card';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useNow } from '@/hooks/use-now';
import { formatDateSmart, formatDuration, normalizeRange, parseSlashDate, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

function statusTone(status: string): Tone {
  const value = status.toLowerCase();
  if (/non transmis|refus|rejet/.test(value)) return 'danger';
  if (/attente|cours|transmis/.test(value) && !/valid|accept/.test(value)) return 'warning';
  if (/valid|accept|justifi/.test(value)) return 'success';
  return 'neutral';
}

const isAbsence = (nature: string) => nature.toLowerCase().includes('absence');

export function AbsencesPage() {
  const absences = useAbsences();
  const shell = useShell();
  const now = useNow();
  if (absences.isPending) return <PageSkeleton kpis={3} />;
  if (absences.isError) return <PageError error={absences.error} onRetry={() => absences.refetch()} />;

  const { rows, summary, anticipated } = absences.data;
  const toJustify = rows.filter((row) => row.canJustify);
  const session = shell.sessions.find((s) => s.selected)?.label;
  const absenceCount = rows.filter((row) => isAbsence(row.nature)).length;
  const latenessCount = rows.length - absenceCount;
  // La carte « Total » ne dit rien de plus tant qu'il n'y a que des absences.
  const showTotal = latenessCount > 0;

  return (
    <>
      <PageHeader
        title="Mes absences"
        description={`${plural(rows.length, 'absence ou retard', 'absences ou retards')}${session ? ` · Session ${session}` : ''}`}
        actions={
          <Button size="sm" asChild>
            <a href="/mes-absences" data-classic="true">
              <FileUp /> Ajouter un justificatif
            </a>
          </Button>
        }
      />

      <div className={cn(KPI_GRID, showTotal ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2')}>
        <SpotlightCard>
          <CardHeader>
            <CardDescription>Absences</CardDescription>
            <CardTitle as="div" className="text-xl font-semibold tabular-nums sm:text-2xl">
              {formatDuration(summary.absences.total, 'Aucune')}
            </CardTitle>
            <CardAction>
              <CalendarCheck2 className="size-4 text-muted-foreground" aria-hidden />
            </CardAction>
          </CardHeader>
          <CardFooter className="text-xs text-muted-foreground sm:text-sm">
            {plural(absenceCount, 'séance')} · non justifiées : {formatDuration(summary.absences.unjustified, '0 h')}
          </CardFooter>
        </SpotlightCard>
        <SpotlightCard>
          <CardHeader>
            <CardDescription>Retards et sorties</CardDescription>
            <CardTitle as="div" className="text-xl font-semibold tabular-nums sm:text-2xl">
              {formatDuration(summary.lateness.total, 'Aucun')}
            </CardTitle>
            <CardAction>
              <Timer className="size-4 text-muted-foreground" aria-hidden />
            </CardAction>
          </CardHeader>
          <CardFooter className="text-xs text-muted-foreground sm:text-sm">
            {latenessCount === 0
              ? 'Aucun retard ni sortie enregistré'
              : `${plural(latenessCount, 'séance')} · non justifiés : ${formatDuration(summary.lateness.unjustified, '0 h')}`}
          </CardFooter>
        </SpotlightCard>
        {showTotal && (
          <SpotlightCard className="max-sm:col-span-2">
            <CardHeader>
              <CardDescription>Total</CardDescription>
              <CardTitle as="div" className="text-xl font-semibold tabular-nums sm:text-2xl">
                {formatDuration(summary.total, 'Aucun')}
              </CardTitle>
              <CardAction>
                <Clock className="size-4 text-muted-foreground" aria-hidden />
              </CardAction>
            </CardHeader>
            <CardFooter className="text-xs text-muted-foreground sm:text-sm">Absences, retards et sorties</CardFooter>
          </SpotlightCard>
        )}
      </div>

      {toJustify.length > 0 && (
        <Alert className="border-amber-500/30 bg-amber-500/5 text-amber-900 dark:text-amber-200 [&>svg]:text-amber-600">
          <TriangleAlert />
          <AlertTitle>{plural(toJustify.length, 'absence', 'absences')} sans justificatif</AlertTitle>
          <AlertDescription className="text-amber-900/80 dark:text-amber-200/80">
            Le dépôt s’effectue dans l’interface d’origine, que le bouton « Justifier » ouvre directement : cochez les absences
            concernées puis utilisez l’icône « + » de la ligne.
          </AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden py-0">
        {rows.length === 0 ? (
          <Empty className="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarCheck2 />
              </EmptyMedia>
              <EmptyTitle>Aucune absence</EmptyTitle>
              <EmptyDescription>Aucune absence ni retard enregistré pour cette session.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="pl-4">Séance</TableHead>
                <TableHead>Nature</TableHead>
                <TableHead>Durée</TableHead>
                <TableHead className="hidden lg:table-cell">Matière</TableHead>
                <TableHead>Justificatif</TableHead>
                <TableHead className="pr-4 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="reveal-list">
              {rows.map((row) => {
                const day = parseSlashDate(row.date);
                return (
                  <TableRow key={row.id}>
                    <TableCell className="pl-4">
                      <a href={row.href ?? '/mes-absences'} className="inline-block font-medium first-letter:uppercase hover:underline">
                        {day ? formatDateSmart(day, now, 'EEE d MMM') : row.date}
                      </a>
                      <div className="text-xs text-muted-foreground tabular-nums">{normalizeRange(row.time)}</div>
                      <SubjectTitle name={row.subject} className="mt-1 block text-xs whitespace-normal lg:hidden" />
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone="neutral">{row.nature}</StatusBadge>
                    </TableCell>
                    <TableCell className="tabular-nums">{formatDuration(row.duration)}</TableCell>
                    <TableCell className="hidden max-w-xs whitespace-normal lg:table-cell">
                      <SubjectTitle name={row.subject} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={statusTone(row.status)}>{row.status}</StatusBadge>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      {row.canJustify && (
                        <Button size="sm" variant="ghost" className="h-7" asChild>
                          <a
                            href="/mes-absences"
                            data-classic="true"
                            aria-label={`Justifier l’absence du ${day ? formatDateSmart(day, now, 'EEEE d MMMM') : row.date}, ${row.time}`}
                          >
                            <FileUp /> <span className="hidden lg:inline">Justifier</span>
                          </a>
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Absences anticipées</CardTitle>
          <CardDescription>Absences déclarées à l’avance (rendez-vous, examen…)</CardDescription>
        </CardHeader>
        <CardContent>
          {anticipated.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Info className="size-4" aria-hidden /> Aucune absence anticipée.
            </p>
          ) : (
            <ul className="reveal-list flex flex-col gap-2 text-sm">
              {anticipated.map((item) => (
                <li key={item} className="rounded-md border p-3">
                  {item}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
