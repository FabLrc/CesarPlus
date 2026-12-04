import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
  LoaderCircle,
  Paperclip,
  Trash2,
  Upload,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { type DragEvent, type FormEvent, useId, useState } from 'react';
import { toast } from 'sonner';
import { withBase, withoutBase } from '@/app/base';
import { deleteCourseSubmission, siteFetch, submitCourseHomework, useCourse } from '@/app/data';
import { useLocation } from '@/app/router';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { StatusBadge } from '@/components/status-badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import type {
  CourseDocument,
  CourseFile,
  CourseHomework,
  CourseSubmission,
  CourseUpload,
} from '@/lib/parse/course';
import { capitalizeWords, formatSubject, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

function countFiles(documents: CourseDocument[]): number {
  return documents.reduce((count, document) => count + (document.kind === 'file' ? 1 : countFiles(document.children)), 0);
}

function previewHref(file: CourseFile | CourseSubmission): string {
  return file.href.replace(/[?&]download(?:&|$)/, '');
}

function FileActions({ file }: { file: CourseFile | CourseSubmission }) {
  return (
    <div className="flex shrink-0 items-center">
      <Button variant="ghost" size="icon-sm" asChild title="Ouvrir dans un nouvel onglet">
        <a href={previewHref(file)} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir ${file.name}`}>
          <ExternalLink />
        </a>
      </Button>
      <Button variant="ghost" size="icon-sm" asChild title="Télécharger">
        <a href={file.href} aria-label={`Télécharger ${file.name}`}>
          <Download />
        </a>
      </Button>
    </div>
  );
}

function DocumentRow({
  document,
  depth,
  selected,
  onToggle,
}: {
  document: CourseDocument;
  depth: number;
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const padding = { paddingLeft: `${depth * 1.25 + 0.75}rem` };

  if (document.kind === 'folder') {
    return (
      <li>
        <div className="flex min-w-0 items-center gap-2 py-2 pr-3" style={padding}>
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-primary"
            checked={selected.has(document.id)}
            onChange={() => onToggle(document.id)}
            aria-label={`Sélectionner le dossier ${document.name}`}
          />
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 rounded-sm text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
            {expanded ? <FolderOpen className="size-4 shrink-0 text-primary" /> : <Folder className="size-4 shrink-0 text-primary" />}
            <span className="min-w-0 flex-1 truncate text-sm font-medium" title={document.name}>
              {document.name}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">{plural(countFiles(document.children), 'fichier')}</span>
          </button>
          <span className="hidden w-36 truncate text-xs text-muted-foreground lg:block">{capitalizeWords(document.owner)}</span>
          <span className="hidden w-28 text-xs text-muted-foreground tabular-nums md:block">{document.addedAt}</span>
          <span className="w-16" aria-hidden />
        </div>
        {expanded && (
          <ul className="divide-y border-t bg-muted/20">
            {document.children.map((child) => (
              <DocumentRow key={child.id} document={child} depth={depth + 1} selected={selected} onToggle={onToggle} />
            ))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <li className="flex min-w-0 items-center gap-2 py-2 pr-3" style={padding}>
      <input
        type="checkbox"
        className="size-4 shrink-0 accent-primary"
        checked={selected.has(document.id)}
        onChange={() => onToggle(document.id)}
        aria-label={`Sélectionner ${document.name}`}
      />
      <FileText className="size-4 shrink-0 text-muted-foreground" />
      <a
        href={previewHref(document)}
        target="_blank"
        rel="noopener noreferrer"
        className="min-w-0 flex-1 text-sm break-words hover:text-primary hover:underline"
        title={document.name}
      >
        {document.name}
      </a>
      <span className="hidden w-36 truncate text-xs text-muted-foreground lg:block">{capitalizeWords(document.owner)}</span>
      <span className="hidden w-28 text-xs text-muted-foreground tabular-nums md:block">{document.addedAt}</span>
      <FileActions file={document} />
    </li>
  );
}

function HomeworkUpload({ upload, onUploaded }: { upload: CourseUpload; onUploaded: () => Promise<void> }) {
  const inputId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const addFiles = (incoming: FileList | File[]) => {
    const merged = [...files, ...incoming];
    setFiles(
      merged.filter(
        (file, index) =>
          merged.findIndex((other) => other.name === file.name && other.size === file.size && other.lastModified === file.lastModified) === index,
      ),
    );
    setError('');
  };

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!pending) addFiles(event.dataTransfer.files);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (files.length === 0) {
      setError('Sélectionnez au moins un fichier à rendre.');
      return;
    }
    for (const file of files) {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (upload.extensions.length > 0 && !upload.extensions.includes(extension)) {
        setError(`Le format de « ${file.name} » n’est pas autorisé.`);
        return;
      }
      if (upload.maxSizeMb && file.size > upload.maxSizeMb * 1024 * 1024) {
        setError(`« ${file.name} » dépasse la taille maximale de ${upload.maxSizeMb} Mo.`);
        return;
      }
    }
    setPending(true);
    setError('');
    try {
      const message = await submitCourseHomework(upload, files);
      await onUploaded();
      setFiles([]);
      toast.success(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-3" aria-label="Ajouter des fichiers au rendu">
      <div
        className={cn(
          'rounded-lg border border-dashed p-4 text-center transition-colors',
          dragging ? 'border-primary bg-primary/5' : 'bg-muted/20',
          pending && 'opacity-60',
        )}
        onDragOver={(event) => {
          event.preventDefault();
          if (!pending) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <Upload className="mx-auto mb-2 size-5 text-muted-foreground" aria-hidden />
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-sm"
          onClick={() => document.getElementById(inputId)?.click()}
        >
          Choisir des fichiers
        </Button>
        <span className="text-sm text-muted-foreground"> ou les déposer ici</span>
        <input
          id={inputId}
          type="file"
          multiple
          disabled={pending}
          tabIndex={-1}
          aria-label="Choisir des fichiers à rendre"
          accept={upload.extensions.map((extension) => `.${extension}`).join(',')}
          className="sr-only"
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files);
            event.target.value = '';
          }}
        />
        {upload.extensions.length > 0 && (
          <details className="mt-2 text-xs text-muted-foreground">
            <summary className="cursor-pointer">Formats acceptés ({upload.extensions.length})</summary>
            <p className="mt-1 break-words">{upload.extensions.join(', ')}</p>
          </details>
        )}
        {upload.maxSizeMb ? (
          <p className="mt-1 text-xs text-muted-foreground">{upload.maxSizeMb} Mo maximum par fichier</p>
        ) : null}
      </div>

      {files.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {files.map((file) => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-2 px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(1)} Mo</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={pending}
                onClick={() => setFiles((current) => current.filter((other) => other !== file))}
                aria-label={`Retirer ${file.name}`}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Le rendu n’a pas été mis à jour</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex justify-end gap-2">
        {files.length > 0 && (
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setFiles([])}>
            Annuler
          </Button>
        )}
        <Button type="submit" size="sm" disabled={pending || files.length === 0}>
          {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : <Upload />}
          {pending ? 'Envoi en cours…' : 'Mettre à jour'}
        </Button>
      </div>
    </form>
  );
}

function DeleteSubmissionButton({ submission, onDeleted }: { submission: CourseSubmission; onDeleted: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  if (!submission.deleteToken) return null;

  const remove = async () => {
    setPending(true);
    try {
      const message = await deleteCourseSubmission(submission.id, submission.deleteToken ?? '');
      await onDeleted();
      toast.success(message);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-destructive" disabled={pending} aria-label={`Supprimer ${submission.name}`}>
          {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : <Trash2 />}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer ce rendu ?</AlertDialogTitle>
          <AlertDialogDescription>
            « {submission.name} » sera définitivement supprimé de ce devoir. Cette action est irréversible.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={remove}>
            Supprimer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function HomeworkCard({ homework, onChanged }: { homework: CourseHomework; onChanged: () => Promise<void> }) {
  const [expanded, setExpanded] = useState(homework.open);
  const submitted = homework.submissions.length > 0;

  return (
    <Card className={cn('gap-0 overflow-hidden py-0', homework.open && 'border-amber-500/40')}>
      <button
        type="button"
        className="flex w-full items-start gap-3 p-4 text-left hover:bg-muted/30 sm:items-center sm:px-6"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
      >
        {expanded ? <ChevronDown className="mt-1 size-4 shrink-0 sm:mt-0" /> : <ChevronRight className="mt-1 size-4 shrink-0 sm:mt-0" />}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="font-medium">{homework.title}</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="size-3.5" /> {capitalizeWords(homework.owner)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="size-3.5" /> {homework.status}
            </span>
          </div>
        </div>
        <StatusBadge tone={submitted ? 'success' : homework.open ? 'warning' : 'neutral'}>
          {submitted ? <CheckCircle2 /> : <Paperclip />}
          {submitted ? plural(homework.submissions.length, 'rendu') : homework.open ? 'À rendre' : 'Fermé'}
        </StatusBadge>
      </button>

      {expanded && (
        <div className="space-y-5 border-t p-4 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-2">
              <h3 className="text-sm font-medium">Description</h3>
              <p className="text-sm whitespace-pre-line text-muted-foreground">{homework.description || 'Aucune description.'}</p>
            </section>
            <section className="space-y-2">
              <h3 className="text-sm font-medium">Fichiers joints par le formateur</h3>
              {homework.attachments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun fichier joint.</p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {homework.attachments.map((file) => (
                    <li key={file.id} className="flex items-center gap-2 py-1.5 pl-3">
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <a href={previewHref(file)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-sm hover:underline">
                        {file.name}
                      </a>
                      <FileActions file={file} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">Mes rendus</h3>
              <span className="text-xs text-muted-foreground">{plural(homework.submissions.length, 'fichier')}</span>
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2">
              {homework.upload && <HomeworkUpload upload={homework.upload} onUploaded={onChanged} />}
              <div className={cn('min-w-0', !homework.upload && 'xl:col-span-2')}>
                {homework.submissions.length === 0 ? (
                  <div className="flex h-full min-h-20 items-center rounded-lg border bg-muted/20 px-4 text-sm text-muted-foreground">
                    Aucun fichier rendu pour le moment.
                  </div>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {homework.submissions.map((submission) => (
                      <li key={submission.id} className="flex min-w-0 items-center gap-2 py-1.5 pl-3">
                        <FileText className="size-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <a href={previewHref(submission)} target="_blank" rel="noopener noreferrer" className="block truncate text-sm hover:underline">
                            {submission.name}
                          </a>
                          <span className="text-xs text-muted-foreground tabular-nums">{submission.createdAt}</span>
                        </div>
                        <FileActions file={submission} />
                        <DeleteSubmissionButton submission={submission} onDeleted={onChanged} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </Card>
  );
}

export function CourseDetailPage() {
  const location = useLocation();
  const course = useCourse(location.href);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);

  if (course.isPending) return <PageSkeleton variant="cards" />;
  if (course.isError) return <PageError error={course.error} onRetry={() => course.refetch()} />;
  const data = course.data;
  const documentsCount = countFiles(data.documents);

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const downloadSelection = async () => {
    setDownloading(true);
    try {
      const selectedDocuments: CourseDocument[] = [];
      const visit = (documents: CourseDocument[]) => {
        for (const document of documents) {
          if (selected.has(document.id)) selectedDocuments.push(document);
          if (document.kind === 'folder') visit(document.children);
        }
      };
      visit(data.documents);
      const response = await siteFetch('/download', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parentFolderUuid: data.rootFolderId,
          selectedFolders: selectedDocuments.filter((document) => document.kind === 'folder').map((document) => document.id),
          selectedFile: selectedDocuments.filter((document) => document.kind === 'file').map((document) => document.id),
          refererRoute: 'pepal_core_my_course_show',
        }),
      });
      if (withoutBase(new URL(response.url).pathname).startsWith('/connexion')) {
        window.location.assign(`${withBase('/connexion')}?referer=${encodeURIComponent(location.href)}`);
        return;
      }
      if (!response.ok) throw new Error(`César a refusé le téléchargement (${response.status}).`);
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${data.title.replace(/[^a-z0-9_-]+/gi, '-')}.zip`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setDownloading(false);
    }
  };

  const refresh = async () => {
    await course.refetch();
  };

  return (
    <>
      <PageHeader
        title={formatSubject(data.title)}
        description={`${plural(documentsCount, 'document')} · ${plural(data.homework.length, 'devoir')}`}
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href="/mes-cours">
              <ArrowLeft /> Mes cours
            </a>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
        {data.groups && (
          <span className="inline-flex items-center gap-2">
            <Users className="size-4" /> {data.groups}
          </span>
        )}
        {data.teachers.length > 0 && (
          <span className="inline-flex flex-wrap items-center gap-2">
            <UserRound className="size-4" />
            {data.teachers.map((teacher, index) => (
              <span key={teacher.email}>
                {index > 0 && <span className="mr-2">·</span>}
                <a href={`mailto:${teacher.email}`} className="hover:text-foreground hover:underline">
                  {capitalizeWords(teacher.name)}
                </a>
              </span>
            ))}
          </span>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderOpen className="size-5 text-primary" /> Documents de cours
          </CardTitle>
          <CardDescription>
            {plural(documentsCount, 'fichier')} {documentsCount > 1 ? 'disponibles' : 'disponible'}
          </CardDescription>
          {selected.size > 0 && (
            <CardAction>
              <Button size="sm" variant="outline" disabled={downloading} onClick={downloadSelection}>
                {downloading ? <LoaderCircle className="motion-safe:animate-spin" /> : <Download />}
                Télécharger la sélection ({selected.size})
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {data.documents.length === 0 ? (
            <Empty className="py-6">
              <EmptyHeader>
                <EmptyTitle>Aucun document</EmptyTitle>
                <EmptyDescription>Les supports publiés par le formateur apparaîtront ici.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
            <div className="rounded-lg border">
              <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
                <span className="flex-1 pl-12">
                  {data.documentSort.name ? <a href={data.documentSort.name} className="hover:text-foreground hover:underline">Nom</a> : 'Nom'}
                </span>
                <span className="hidden w-36 lg:block">
                  {data.documentSort.owner ? <a href={data.documentSort.owner} className="hover:text-foreground hover:underline">Propriétaire</a> : 'Propriétaire'}
                </span>
                <span className="hidden w-28 md:block">
                  {data.documentSort.addedAt ? <a href={data.documentSort.addedAt} className="hover:text-foreground hover:underline">Ajouté le</a> : 'Ajouté le'}
                </span>
                <span className="w-16 pr-2 text-right">Actions</span>
              </div>
              <ul className="divide-y">
                {data.documents.map((document) => (
                  <DocumentRow key={document.id} document={document} depth={0} selected={selected} onToggle={toggle} />
                ))}
              </ul>
            </div>
            {data.documentPages.length > 0 && (
              <nav aria-label="Pages des documents" className="mt-4 flex flex-wrap justify-center gap-1">
                {data.documentPages.map((page) => (
                  <Button key={page.href} variant={page.active ? 'default' : 'outline'} size="sm" asChild>
                    <a href={page.href} aria-current={page.active ? 'page' : undefined}>{page.label}</a>
                  </Button>
                ))}
              </nav>
            )}
            </>
          )}
        </CardContent>
      </Card>

      <section className="space-y-4" aria-labelledby="homework-heading">
        <div className="space-y-1">
          <h2 id="homework-heading" className="text-xl font-semibold tracking-tight">
            Devoirs
          </h2>
          <p className="text-sm text-muted-foreground">Consultez les consignes et gérez vos rendus.</p>
        </div>
        {data.homework.length === 0 ? (
          <Card>
            <Empty className="py-6">
              <EmptyHeader>
                <EmptyTitle>Aucun devoir</EmptyTitle>
                <EmptyDescription>Aucun devoir n’a été publié pour cette matière.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </Card>
        ) : (
          data.homework.map((homework) => <HomeworkCard key={homework.id} homework={homework} onChanged={refresh} />)
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Évaluations</CardTitle>
        </CardHeader>
        <CardContent>
          {data.evaluations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune évaluation publiée.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.evaluations.map((evaluation, index) => (
                <li key={evaluation.href ?? `${evaluation.label}-${index}`}>
                  {evaluation.href ? <a href={evaluation.href} className="hover:underline">{evaluation.label}</a> : evaluation.label}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
