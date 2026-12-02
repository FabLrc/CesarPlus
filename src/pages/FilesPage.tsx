import { useQueryClient } from '@tanstack/react-query';
import {
  FilePlus2,
  FileText,
  FolderOpen,
  LoaderCircle,
  Sparkles,
  Trash2,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { type DragEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  deletePersonalFile,
  FILES_QUERY_KEY,
  runCertificateAction,
  uploadPersonalFile,
  useFiles,
} from '@/app/files-data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { plural } from '@/lib/format';
import type {
  CertificateGroup,
  FileLink,
  LiveComponent,
  LiveDialog,
  PersonalFileGroup,
  ReadonlyFileGroup,
} from '@/lib/parse/files';
import { cn } from '@/lib/utils';

function fileCount(count: number): string {
  return count === 0 ? 'Aucun fichier disponible' : `${plural(count, 'fichier')} ${count > 1 ? 'disponibles' : 'disponible'}`;
}

function FileRow({ file }: { file: FileLink }) {
  return (
    <a
      href={file.href}
      className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
      target={/^https?:/i.test(file.href) ? '_blank' : undefined}
      rel={/^https?:/i.test(file.href) ? 'noopener noreferrer' : undefined}
    >
      <FileText className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate">{file.name}</span>
      <span className="text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        Télécharger
      </span>
    </a>
  );
}

function ReadonlyGroup({ group }: { group: ReadonlyFileGroup }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
        <FolderOpen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">{group.title}</span>
      </div>
      {group.files.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1">
          {group.files.map((file) => (
            <li key={file.href}>
              <FileRow file={file} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 pl-6 text-xs text-muted-foreground">{group.note || 'Aucun fichier'}</p>
      )}
    </div>
  );
}

function PersonalGroup({ group }: { group: PersonalFileGroup }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const accept = group.upload.extensions.map((extension) => `.${extension}`).join(',') || undefined;
  const limit = group.upload.maxSizeMb ? `${group.upload.maxSizeMb} Mo maximum` : '';

  const send = async (file: File) => {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (group.upload.extensions.length > 0 && !group.upload.extensions.includes(extension)) {
      setError(`Format non autorisé. Extensions acceptées : ${group.upload.extensions.join(', ')}.`);
      return;
    }
    if (group.upload.maxSizeMb && file.size > group.upload.maxSizeMb * 1024 * 1024) {
      setError(`« ${file.name} » dépasse la taille maximale de ${group.upload.maxSizeMb} Mo.`);
      return;
    }
    setPending(true);
    setError('');
    try {
      const message = await uploadPersonalFile(group, file);
      toast.success(message);
      await queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setPending(false);
      if (input.current) input.current.value = '';
    }
  };

  const choose = (event: FormEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (file) void send(file);
  };

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (pending) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void send(file);
  };

  const remove = async () => {
    setPending(true);
    setError('');
    try {
      const message = await deletePersonalFile(group);
      toast.success(message);
      await queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      className={cn('rounded-lg border p-3', dragging && 'border-primary bg-primary/5')}
      onDragOver={(event) => {
        event.preventDefault();
        if (!pending) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      aria-busy={pending}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <FolderOpen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{group.title}</span>
        </div>
        <span className={cn('shrink-0 text-xs', group.file ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')}>
          {group.file ? 'Déposé' : 'Manquant'}
        </span>
      </div>

      {group.file && (
        <div className="mt-2 flex items-center gap-1 rounded-md border bg-muted/30 px-2 py-1.5">
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <a href={group.file.href} className="min-w-0 flex-1 truncate text-sm hover:underline">
            {group.file.name}
          </a>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon-sm" variant="ghost" className="text-destructive" aria-label={`Supprimer ${group.title}`}>
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Supprimer « {group.title} » ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Le fichier « {group.file.name} » sera supprimé de votre dossier. Vous pourrez en déposer un nouveau ensuite.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => void remove()}>
                  Supprimer
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}

      <input ref={input} type="file" accept={accept} className="sr-only" onChange={choose} tabIndex={-1} />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mt-2 h-7"
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : group.file ? <Upload /> : <FilePlus2 />}
        {pending ? 'Envoi…' : group.file ? 'Remplacer' : 'Déposer un fichier'}
      </Button>

      <p className="mt-1.5 text-xs text-muted-foreground">
        Glissez-déposez ou choisissez un fichier.
        {group.upload.extensions.length > 0 ? ` Formats : ${group.upload.extensions.join(', ')}.` : ''} {limit}
      </p>

      {error && (
        <Alert variant="destructive" className="mt-2">
          <TriangleAlert />
          <AlertTitle>Dépôt impossible</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function CertificateDialog({ group, onClose }: { group: CertificateGroup; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [component, setComponent] = useState(group.component);
  const [dialog, setDialog] = useState<LiveDialog>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const run = async (action: string, source: LiveComponent) => {
    setLoading(true);
    setError('');
    try {
      const result = await runCertificateAction(source, action);
      if (result.kind === 'dialog') {
        setDialog(result.dialog);
        if (result.component) setComponent(result.component);
      } else if (result.kind === 'redirect') {
        location.assign(result.url);
        onClose();
      } else if (result.kind === 'download-url') {
        const link = document.createElement('a');
        link.href = result.url;
        if (result.filename) link.download = result.filename;
        link.click();
        toast.success('Document téléchargé.');
        await queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
        onClose();
      } else {
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = result.filename;
        link.click();
        URL.revokeObjectURL(url);
        toast.success('Document téléchargé.');
        await queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY });
        onClose();
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (group.component) void run(group.component.action, group.component);
    // La modale ne vit que le temps de l'ouverture : une seule action initiale par montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group.component]);

  return (
    <Dialog open onOpenChange={(open) => !open && !loading && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{group.title}</DialogTitle>
          <DialogDescription>Génération et téléchargement du document officiel depuis César.</DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />
            Préparation du document…
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Génération indisponible</AlertTitle>
            <AlertDescription>
              <p>{error}</p>
              {component && (
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void run(component.action, component)}>
                  Réessayer
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        {!loading && dialog && (
          <div className="max-h-[60svh] overflow-y-auto space-y-3 text-sm">
            {dialog.title && <h3 className="font-medium">{dialog.title}</h3>}
            {dialog.paragraphs.map((paragraph, index) => (
              <p key={`${paragraph}-${index}`}>{paragraph}</p>
            ))}
            {dialog.links.length > 0 && (
              <div className="flex flex-col gap-1">
                {dialog.links.map((link) => (
                  <a key={`${link.href}-${link.name}`} href={link.href} className="text-primary underline">
                    {link.name}
                  </a>
                ))}
              </div>
            )}
            {dialog.actions.length > 0 && component && (
              <div className="flex flex-wrap gap-2">
                {dialog.actions.map((entry) => (
                  <Button key={`${entry.action}-${entry.label}`} type="button" onClick={() => void run(entry.action, component)}>
                    {entry.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CertificateGroupCard({ group }: { group: CertificateGroup }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border p-3">
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
        <Sparkles className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="truncate">{group.title}</span>
      </div>
      {group.component ? (
        <Button size="sm" className="mt-2 h-7" onClick={() => setOpen(true)}>
          <Sparkles /> {group.component.buttonLabel}
        </Button>
      ) : (
        <p className="mt-1.5 pl-6 text-xs text-muted-foreground">{group.note || 'Document indisponible pour le moment.'}</p>
      )}
      {group.component && group.note && <p className="mt-1.5 text-xs text-muted-foreground">{group.note}</p>}
      {open && group.component && <CertificateDialog group={group} onClose={() => setOpen(false)} />}
    </div>
  );
}

export function FilesPage() {
  const files = useFiles();
  if (files.isPending) return <PageSkeleton variant="cards" />;
  if (files.isError) return <PageError error={files.error} onRetry={() => files.refetch()} />;
  const { tabs, sections } = files.data;

  return (
    <>
      <PageHeader title="Mes fichiers" description="Vos documents, ceux de l’école et vos attestations officielles" />

      {tabs.length > 0 && (
        <nav aria-label="Sections du profil" className="inline-flex h-9 w-fit max-w-full items-center overflow-x-auto rounded-lg bg-muted p-[3px] text-muted-foreground">
          {tabs.map((tab) => (
            <a
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              className={cn(
                'inline-flex h-[calc(100%-1px)] items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors hover:text-foreground',
                tab.active && 'bg-background text-foreground shadow-sm dark:border dark:border-input dark:bg-input/30',
              )}
            >
              {tab.label}
            </a>
          ))}
        </nav>
      )}

      <div className="reveal-list grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
              {section.groups.length > 0 && (
                <CardDescription>
                  {section.groups.some((group) => group.kind === 'certificate')
                    ? plural(section.groups.filter((group) => group.kind === 'certificate').length, 'document officiel', 'documents officiels')
                    : fileCount(
                        section.groups.reduce(
                          (sum, group) =>
                            sum +
                            (group.kind === 'personal' ? Number(Boolean(group.file)) : group.kind === 'files' ? group.files.length : 0),
                          0,
                        ),
                      )}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {section.note && <p className="text-sm text-muted-foreground">{section.note}</p>}
              {section.groups.map((group) => {
                if (group.kind === 'personal') return <PersonalGroup key={group.title} group={group} />;
                if (group.kind === 'certificate') return <CertificateGroupCard key={group.title} group={group} />;
                return <ReadonlyGroup key={group.title} group={group} />;
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
