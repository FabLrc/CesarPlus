import { Download, FileText, FolderOpen, Upload } from 'lucide-react';
import { useFiles } from '@/app/data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';

function fileCount(count: number): string {
  return count === 0 ? 'Aucun fichier disponible' : `${plural(count, 'fichier')} ${count > 1 ? 'disponibles' : 'disponible'}`;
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

      <div className="reveal-list grid grid-cols-1 gap-4 md:grid-cols-2">
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
              {section.groups.length > 0 && (
                <CardDescription>
                  {fileCount(section.groups.reduce((sum, g) => sum + g.files.length, 0))}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {section.note && <p className="text-sm text-muted-foreground">{section.note}</p>}
              {section.groups.map((group) => (
                <div key={group.title} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <FolderOpen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="truncate">{group.title}</span>
                    </div>
                    {group.interactive && (
                      <Button size="sm" variant="outline" className="h-7" asChild>
                        <a href="/profil/fichiers" data-classic="true" aria-label={`Gérer : ${group.title}`}>
                          <Upload /> Gérer
                        </a>
                      </Button>
                    )}
                  </div>
                  {group.files.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1">
                      {group.files.map((file) => (
                        <li key={file.href}>
                          <a
                            href={file.href}
                            className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                          >
                            <FileText className="size-4 shrink-0 text-muted-foreground" />
                            <span className="min-w-0 flex-1 truncate">{file.name || group.title}</span>
                            <Download className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {group.files.length === 0 && group.note && (
                    <p className="mt-1.5 pl-6 text-xs text-muted-foreground">{group.note}</p>
                  )}
                  {group.files.length === 0 && !group.note && !group.interactive && (
                    <p className="mt-1.5 pl-6 text-xs text-muted-foreground">Aucun fichier</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
