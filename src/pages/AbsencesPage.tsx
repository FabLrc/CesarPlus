import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck2,
  Clock,
  FileUp,
  Info,
  LoaderCircle,
  Timer,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ABSENCES_QUERY_KEY, submitAbsenceJustification, useAbsenceJustification } from '@/app/absence-data';
import { useAbsences } from '@/app/data';
import { useShell } from '@/app/shell-context';
import { SubjectTitle } from '@/components/lesson';
import { KPI_GRID, PageError, PageHeader, PageSkeleton } from '@/components/page';
import { StatusBadge, type Tone } from '@/components/status-badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/spotlight-card';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useNow } from '@/hooks/use-now';
import type { AbsenceJustificationTarget } from '@/lib/parse/absences';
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

function JustificationDialog({ target, onClose }: { target: AbsenceJustificationTarget; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useAbsenceJustification(target);
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const selectionKey = target.absences.join(',');

  useEffect(() => {
    setFile(null);
    setError('');
    setPending(false);
  }, [target.routeName, selectionKey]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.data) return;
    if (!file) {
      setError('Sélectionnez un justificatif.');
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (form.data.extensions.length > 0 && !form.data.extensions.includes(extension)) {
      setError(`Format non autorisé. Extensions acceptées : ${form.data.extensions.join(', ')}.`);
      return;
    }
    if (form.data.maxSizeMb && file.size > form.data.maxSizeMb * 1024 * 1024) {
      setError(`Le fichier dépasse la taille maximale de ${form.data.maxSizeMb} Mo.`);
      return;
    }

    setPending(true);
    setError('');
    try {
      const message = await submitAbsenceJustification(form.data, file);
      toast.success(message);
      await queryClient.invalidateQueries({ queryKey: ABSENCES_QUERY_KEY });
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{target.title}</DialogTitle>
          <DialogDescription>
            Sélectionnez un fichier puis envoyez-le. Le justificatif s’applique aux absences listées ci-dessous.
          </DialogDescription>
        </DialogHeader>

        {form.isPending && (
          <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />
            Chargement du formulaire…
          </div>
        )}

        {form.isError && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Formulaire indisponible</AlertTitle>
            <AlertDescription>
              <p>{form.error instanceof Error ? form.error.message : String(form.error)}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => form.refetch()}>
                Réessayer
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {form.data && (
          <form className="flex flex-col gap-4" onSubmit={submit}>
            {form.data.absences.length > 0 && (
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="pl-3">Nature</TableHead>
                      <TableHead>Séance</TableHead>
                      <TableHead className="pr-3">Matière</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.data.absences.map((absence) => (
                      <TableRow key={`${absence.id}-${absence.date}`}>
                        <TableCell className="pl-3">{absence.nature}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{absence.date}</TableCell>
                        <TableCell className="pr-3 whitespace-normal">{absence.subject}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor={inputId} className="text-sm font-medium">
                Justificatif
              </label>
              <Input
                id={inputId}
                type="file"
                required
                accept={form.data.extensions.map((extension) => `.${extension}`).join(',') || undefined}
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setError('');
                }}
              />
              <p className="text-xs text-muted-foreground">
                {form.data.extensions.length > 0 ? `Formats : ${form.data.extensions.join(', ')}` : 'Tous formats'}
                {form.data.maxSizeMb ? ` · ${form.data.maxSizeMb} Mo maximum` : ''}
              </p>
            </div>

            {error && (
              <Alert variant="destructive">
                <TriangleAlert />
                <AlertTitle>Dépôt impossible</AlertTitle>
                <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
                Annuler
              </Button>
              <Button type="submit" disabled={pending || !file}>
                {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : <Upload />}
                {pending ? 'Envoi…' : 'Envoyer'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SelectAllCheckbox({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      className="size-4 accent-primary"
      checked={checked}
      onChange={onChange}
      aria-label="Sélectionner toutes les absences à justifier"
    />
  );
}

export function AbsencesPage() {
  const absences = useAbsences();
  const shell = useShell();
  const now = useNow();
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [target, setTarget] = useState<AbsenceJustificationTarget>();

  if (absences.isPending) return <PageSkeleton kpis={3} />;
  if (absences.isError) return <PageError error={absences.error} onRetry={() => absences.refetch()} />;

  const { rows, summary, anticipated, globalJustification } = absences.data;
  const toJustify = rows.filter((row) => row.canJustify);
  const session = shell.sessions.find((s) => s.selected)?.label;
  const absenceCount = rows.filter((row) => isAbsence(row.nature)).length;
  const latenessCount = rows.length - absenceCount;
  // La carte « Total » ne dit rien de plus tant qu'il n'y a que des absences.
  const showTotal = latenessCount > 0;
  const allSelected = toJustify.length > 0 && toJustify.every((row) => selected.has(row.id));
  const selectedRows = toJustify.filter((row) => selected.has(row.id));

  const toggle = (id: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const openForRows = (chosen: typeof toJustify) => {
    const route = globalJustification ?? chosen[0]?.justification;
    if (!route || chosen.length === 0) return;
    setTarget({
      routeName: route.routeName,
      title: route.title,
      absences: [
        ...new Set(
          chosen.flatMap((row) => {
            const justification = row.justification;
            return justification && justification.absences.length > 0 ? justification.absences : [row.id];
          }),
        ),
      ],
    });
  };

  return (
    <>
      <PageHeader
        title="Mes absences"
        description={`${plural(rows.length, 'absence ou retard', 'absences ou retards')}${session ? ` · Session ${session}` : ''}`}
        actions={
          <Button
            size="sm"
            disabled={selectedRows.length === 0}
            onClick={() => openForRows(selectedRows)}
            title={selectedRows.length === 0 ? 'Sélectionnez au moins une absence à justifier' : undefined}
          >
            <FileUp />
            {selectedRows.length > 1 ? `Justifier ${selectedRows.length} absences` : 'Ajouter un justificatif'}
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
            Cochez une ou plusieurs absences puis cliquez sur « Ajouter un justificatif ». Le dépôt s’effectue ici, avec les
            formats et la taille acceptés par César.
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
          <>
            <div className="lg:hidden">
              {toJustify.length > 0 && (
                <div className="flex items-center gap-2 border-b bg-muted/30 p-3 text-sm">
                  <SelectAllCheckbox
                    checked={allSelected}
                    indeterminate={selectedRows.length > 0 && !allSelected}
                    onChange={(event) =>
                      setSelected(event.currentTarget.checked ? new Set(toJustify.map((row) => row.id)) : new Set())
                    }
                  />
                  <span>Tout sélectionner</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {selectedRows.length}/{toJustify.length}
                  </span>
                </div>
              )}
              <ul className="reveal-list divide-y">
                {rows.map((row) => {
                  const day = parseSlashDate(row.date);
                  const dateLabel = day ? formatDateSmart(day, now, 'EEEE d MMMM') : row.date;
                  return (
                    <li
                      key={row.id}
                      className={cn('flex gap-3 p-3', selected.has(row.id) && 'bg-muted/50')}
                    >
                      <div className="pt-1">
                        {row.canJustify && (
                          <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={selected.has(row.id)}
                            onChange={(event) => toggle(row.id, event.currentTarget.checked)}
                            aria-label={`Sélectionner l’absence du ${dateLabel}`}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <a href={row.href ?? '/mes-absences'} className="font-medium first-letter:uppercase hover:underline">
                            {day ? formatDateSmart(day, now, 'EEE d MMM') : row.date}
                          </a>
                          <span className="text-xs text-muted-foreground tabular-nums">{normalizeRange(row.time)}</span>
                          <span className="text-xs text-muted-foreground">·</span>
                          <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(row.duration)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge tone="neutral">{row.nature}</StatusBadge>
                          <StatusBadge tone={statusTone(row.status)}>{row.status}</StatusBadge>
                        </div>
                        <SubjectTitle name={row.subject} className="block text-sm" />
                        {row.canJustify && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7"
                            aria-label={`Justifier l’absence du ${dateLabel}, ${row.time}`}
                            onClick={() => openForRows([row])}
                          >
                            <FileUp /> Justifier
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="hidden lg:block">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-10 pl-4">
                      {toJustify.length > 0 && (
                        <SelectAllCheckbox
                          checked={allSelected}
                          indeterminate={selectedRows.length > 0 && !allSelected}
                          onChange={(event) =>
                            setSelected(event.currentTarget.checked ? new Set(toJustify.map((row) => row.id)) : new Set())
                          }
                        />
                      )}
                    </TableHead>
                    <TableHead>Séance</TableHead>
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
                      <TableRow key={row.id} data-state={selected.has(row.id) ? 'selected' : undefined}>
                        <TableCell className="pl-4">
                          {row.canJustify && (
                            <input
                              type="checkbox"
                              className="size-4 accent-primary"
                              checked={selected.has(row.id)}
                              onChange={(event) => toggle(row.id, event.target.checked)}
                              aria-label={`Sélectionner l’absence du ${day ? formatDateSmart(day, now, 'EEEE d MMMM') : row.date}`}
                            />
                          )}
                        </TableCell>
                        <TableCell>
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
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7"
                              aria-label={`Justifier l’absence du ${day ? formatDateSmart(day, now, 'EEEE d MMMM') : row.date}, ${row.time}`}
                              onClick={() => openForRows([row])}
                            >
                              <FileUp /> <span>Justifier</span>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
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

      {target && (
        <JustificationDialog
          target={target}
          onClose={() => {
            setTarget(undefined);
            setSelected(new Set());
          }}
        />
      )}
    </>
  );
}
