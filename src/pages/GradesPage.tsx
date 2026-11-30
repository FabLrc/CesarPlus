import { GraduationCap } from 'lucide-react';
import { useGrades } from '@/app/data';
import { useLocation } from '@/app/router';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { ClassicPage } from './ClassicPage';

export function GradesPage() {
  const grades = useGrades();
  const location = useLocation();
  if (grades.isPending) return <PageSkeleton variant="cards" />;
  if (grades.isError) return <PageError error={grades.error} onRetry={() => grades.refetch()} />;

  // Des notes sont publiées : affichage fidèle via l'interface d'origine plutôt qu'une interprétation risquée.
  if (!grades.data.emptyMessage) return <ClassicPage href={location.href} />;

  const session = grades.data.title.split(':').pop()?.trim();
  return (
    <>
      <PageHeader title="Mes notes" description={session ? `Session ${session}` : undefined} />
      <Card>
        <Empty className="py-20">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <GraduationCap />
            </EmptyMedia>
            <EmptyTitle>Aucune note publiée</EmptyTitle>
            <EmptyDescription>{grades.data.emptyMessage}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    </>
  );
}
