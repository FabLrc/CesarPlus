import { Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStudent } from '@/app/data';
import { PageError, PageHeader, PageSkeleton } from '@/components/page';
import { BookletTimeline, PersonContactButtons, PersonDetails, PersonHeader } from '@/components/people';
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
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { capitalizeWords, plural } from '@/lib/format';
import type { Person } from '@/lib/parse/people';
import { useShell } from '@/app/shell-context';

function PersonCard({
  title,
  description,
  person,
  action,
  contact = true,
}: {
  title: string;
  description: string;
  person?: Person;
  action?: ReactNode;
  /** Boutons Teams / e-mail / appel (inutiles sur sa propre fiche). */
  contact?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        {person ? (
          <>
            <PersonHeader person={person} />
            <PersonDetails person={person} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Non renseigné.</p>
        )}
      </CardContent>
      {contact && person && (person.teamsUrl || person.info.some((line) => line.kind === 'email' || line.kind === 'phone')) && (
        <CardFooter>
          <PersonContactButtons person={person} />
        </CardFooter>
      )}
    </Card>
  );
}

export function StudentPage() {
  const student = useStudent();
  const shell = useShell();
  if (student.isPending) return <PageSkeleton variant="cards" />;
  if (student.isError) return <PageError error={student.error} onRetry={() => student.refetch()} />;
  const data = student.data;
  // La photo `/uploads/…` de la fiche est souvent refusée (403) hors de la page d'origine ; la miniature du menu fonctionne.
  const self = data.student && { ...data.student, avatar: shell.avatar ?? data.student.avatar };
  const companyAction = data.companyTutor?.action;

  return (
    <>
      <PageHeader title="Fiche étudiant" description={data.student ? capitalizeWords(data.student.name) : undefined} />

      <div className="reveal-list grid grid-cols-1 gap-4 lg:grid-cols-3">
        <PersonCard title="Étudiant" description="Votre inscription" person={self} contact={false} />
        <PersonCard title="Tuteur école" description="Référent pédagogique" person={data.schoolTutor} />
        <PersonCard
          title="Maître d’apprentissage"
          description="Tuteur en entreprise"
          person={data.companyTutor}
          action={
            companyAction && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="outline" className="h-7">
                    <Send /> Identifiants
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Envoyer ses identifiants au maître d’apprentissage ?</AlertDialogTitle>
                    <AlertDialogDescription>
                      César enverra un e-mail à {data.companyTutor ? capitalizeWords(data.companyTutor.name) : 'votre tuteur'} avec
                      ses identifiants de connexion.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction onClick={() => window.location.assign(companyAction.href)}>Envoyer</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )
          }
        />
      </div>

      {data.booklet.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Livret d’apprentissage</CardTitle>
            <CardDescription>{plural(data.booklet.length, 'phase')} sur l’année</CardDescription>
          </CardHeader>
          <CardContent>
            <BookletTimeline phases={data.booklet} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
