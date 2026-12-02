import { useQueryClient } from '@tanstack/react-query';
import {
  Download,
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
import { SectionTabs } from '@/components/section-tabs';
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { plural } from '@/lib/format';
import type {
  CertificateGroup,
  FileLink,
  FileSection,
  LiveComponent,
  LiveDialog,
  PersonalFileGroup,
  ReadonlyFileGroup,
} from '@/lib/parse/files';
import { cn } from '@/lib/utils';

/** Une ligne de section : séparateurs gérés par la liste parente. */
const GROUP = 'min-w-0 py-3 first:pt-0 last:pb-0';

function fileCount(count: number): string {
  return count === 0 ? 'Aucun fichier disponible' : `${plural(count, 'fichier')} ${count > 1 ? 'disponibles' : 'disponible'}`;
}

function uploadedCount(groups: FileSection['groups']): number {
  return groups.reduce(
    (sum, group) =>
      sum + (group.kind === 'personal' ? Number(Boolean(group.file)) : group.kind === 'files' ? group.files.length : 0),
    0,
  );
}

function sectionSummary(section: FileSection): string | undefined {
  if (section.groups.length === 0) return undefined;

  const personal = section.groups.filter((group): group is PersonalFileGroup => group.kind === 'personal');
  if (personal.length > 0) {
    const done = personal.filter((group) => group.file).length;
    const state = done === 0 ? 'Aucun fichier déposé' : `${plural(done, 'fichier')} déposé${done > 1 ? 's' : ''}`;
    return `${state} sur ${personal.length} · glisser-déposer possible`;
  }

  const certificates = section.groups.filter((group) => group.kind === 'certificate').length;
  if (certificates === section.groups.length) {
    return plural(certificates, 'document officiel', 'documents officiels');
  }

  return fileCount(uploadedCount(section.groups));
}

function uploadHint(group: PersonalFileGroup): string {
  const formats = group.upload.extensions.map((extension) => extension.toUpperCase()).join(', ');
  return [formats || 'Tous formats', group.upload.maxSizeMb ? `${group.upload.maxSizeMb} Mo max` : '']
    .filter(Boolean)
    .join(' · ');
}

function FileRow({ file }: { file: FileLink }) {
  const external = /^https?:/i.test(file.href);
  return (
    <a
      href={file.href}
      className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted focus-visible:bg-muted"
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
    >
      <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="line-clamp-2 min-w-0 flex-1 break-words" title={file.name}>
        {file.name}
      </span>
      <Download
        className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
        aria-hidden
      />
    </a>
  );
}

function ReadonlyGroup({ group }: { group: ReadonlyFileGroup }) {
  if (group.files.length === 0) {
    return (
      <section className={GROUP}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <h3 className="flex min-w-0 items-center gap-2 text-sm font-medium">
            <FolderOpen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 break-words">{group.title}</span>
          </h3>
          <p className="text-xs text-muted-foreground">{group.note || 'Aucun fichier'}</p>
        </div>
      </section>
    );
  }

  return (
    <section className={GROUP}>
      <h3 className="flex items-start gap-2 text-sm font-medium">
        <FolderOpen className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 break-words">{group.title}</span>
      </h3>
      <ul className="-mx-2 mt-1 flex flex-col">
        {group.files.map((file) => (
          <li key={file.href}>
            <FileRow file={file} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PersonalGroup({ group }: { group: PersonalFileGroup }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [replacement, setReplacement] = useState<File>();
  const accept = group.upload.extensions.map((extension) => `.${extension}`).join(',') || undefined;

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
    event.currentTarget.value = '';
    if (file) {
      if (group.file) setReplacement(file);
      else void send(file);
    }
  };

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (pending) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      if (group.file) setReplacement(file);
      else void send(file);
    }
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
      className={cn(GROUP, 'rounded-md transition-colors', dragging && 'bg-primary/5 ring-1 ring-primary/40')}
      onDragOver={(event) => {
        event.preventDefault();
        if (!pending) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      aria-busy={pending}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-words text-sm font-medium">{group.title}</h3>
            <StatusBadge tone={group.file ? 'success' : 'warning'}>{group.file ? 'Déposé' : 'Manquant'}</StatusBadge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{uploadHint(group)}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <input ref={input} type="file" accept={accept} className="sr-only" onChange={choose} tabIndex={-1} />
          <Button
            type="button"
            size="sm"
            variant={group.file ? 'outline' : 'default'}
            className="h-7"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            {pending ? <LoaderCircle className="motion-safe:animate-spin" /> : group.file ? <Upload /> : <FilePlus2 />}
            {pending ? 'Envoi…' : group.file ? 'Remplacer' : 'Déposer'}
          </Button>
          {group.file && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={pending}
                  aria-label={`Supprimer ${group.title}`}
                >
                  <Trash2 />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Supprimer « {group.title} » ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Le fichier « {group.file.name} » sera supprimé de votre dossier. Vous pourrez en déposer un nouveau
                    ensuite.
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
          )}
        </div>
      </div>

      {group.file && (
        <a
          href={group.file.href}
          className="group/file mt-2 flex items-center gap-2 rounded-md bg-muted/40 px-2.5 py-2 text-sm hover:bg-muted focus-visible:bg-muted"
        >
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="line-clamp-2 min-w-0 flex-1 break-words" title={group.file.name}>
            {group.file.name}
          </span>
          <Download
            className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover/file:text-foreground"
            aria-hidden
          />
        </a>
      )}

      {error && (
        <Alert variant="destructive" className="mt-2">
          <TriangleAlert />
          <AlertTitle>Dépôt impossible</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}

      {replacement && (
        <AlertDialog open onOpenChange={(open) => !open && setReplacement(undefined)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remplacer « {group.title} » ?</AlertDialogTitle>
              <AlertDialogDescription>
                Le fichier « {group.file?.name} » sera remplacé par « {replacement.name} ». Cette action est immédiate.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const file = replacement;
                  setReplacement(undefined);
                  void send(file);
                }}
              >
                Remplacer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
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
    <div className={GROUP}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 break-words">{group.title}</span>
        </h3>
        {group.component ? (
          <Button size="sm" className="h-7 shrink-0" onClick={() => setOpen(true)}>
            <Sparkles /> {group.component.buttonLabel}
          </Button>
        ) : (
          <StatusBadge tone="neutral">Indisponible</StatusBadge>
        )}
      </div>
      {group.note && <p className="mt-1.5 text-xs text-muted-foreground">{group.note}</p>}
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

      <SectionTabs tabs={tabs} label="Sections du profil" />

      <div className="reveal-list grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
              {section.groups.length > 0 && <CardDescription>{sectionSummary(section)}</CardDescription>}
            </CardHeader>
            <CardContent className="flex flex-col divide-y">
              {section.groups.map((group) => {
                if (group.kind === 'personal') return <PersonalGroup key={group.title} group={group} />;
                if (group.kind === 'certificate') return <CertificateGroupCard key={group.title} group={group} />;
                return <ReadonlyGroup key={group.title} group={group} />;
              })}
              {section.groups.length === 0 && section.note && (
                <p className="text-sm text-muted-foreground">{section.note}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
