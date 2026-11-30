import { BookOpen, CalendarClock, Clock, MapPin, Monitor, PenLine, UserRound, Users, Video } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { capitalizeWords, formatDay, formatHours, formatRange, formatTime, splitSubject } from '@/lib/format';
import { isSignatureOpen, type Lesson } from '@/lib/parse/schedule';
import { subjectColor } from '@/lib/subject-colors';
import { cn } from '@/lib/utils';
import { StatusBadge } from './status-badge';

/** Page César de signature manuscrite : César+ l'affiche via l'interface d'origine. */
export function signatureHref(lesson: Lesson): string {
  return `/mes-cours/${lesson.id}/emargement`;
}

export function LessonBadges({ lesson, now }: { lesson: Lesson; now: number }) {
  return (
    <>
      {lesson.cancelled && <StatusBadge tone="danger">Annulé</StatusBadge>}
      {lesson.remote && (
        <StatusBadge tone="info">
          <Monitor /> Distanciel
        </StatusBadge>
      )}
      {!lesson.cancelled && lesson.start <= now && now < lesson.end && <StatusBadge tone="success">En cours</StatusBadge>}
      {isSignatureOpen(lesson, now) && (
        <StatusBadge tone="warning">
          <PenLine /> À émarger
        </StatusBadge>
      )}
      {lesson.start <= now && lesson.signature === 'signed' && <StatusBadge tone="success">Émargé</StatusBadge>}
      {lesson.end < now && lesson.signature === 'unsigned' && <StatusBadge tone="danger">Non émargé</StatusBadge>}
    </>
  );
}

export function SubjectTitle({ name, className }: { name: string; className?: string }) {
  const { code, label } = splitSubject(name);
  return (
    <span className={cn('min-w-0', className)}>
      {code && <span className="mr-1.5 font-mono text-xs text-muted-foreground">{code}</span>}
      <span>{label}</span>
    </span>
  );
}

/** Ligne de séance : utilisée dans « Aujourd'hui » et dans la vue liste de l'emploi du temps. */
export function LessonRow({ lesson, now, onSelect }: { lesson: Lesson; now: number; onSelect?: () => void }) {
  const color = subjectColor(lesson.subjectId);
  const past = lesson.end < now;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'group flex w-full items-stretch gap-4 rounded-lg p-3 text-left transition-colors hover:bg-muted/60 focus-visible:-outline-offset-2',
      )}
    >
      <div className="w-14 shrink-0 pt-0.5 text-sm tabular-nums">
        <div className="font-medium">{formatTime(lesson.start)}</div>
        <div className="text-xs text-muted-foreground">{formatTime(lesson.end)}</div>
      </div>
      <div className={cn('w-1 shrink-0 rounded-full', color.dot, past && 'opacity-50')} aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        <div className={cn('text-sm font-medium', past && 'text-muted-foreground', lesson.cancelled && 'line-through')}>
          <SubjectTitle name={lesson.subjectName} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {lesson.rooms[0] && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" /> {lesson.rooms.join(', ')}
            </span>
          )}
          {lesson.teachers[0] && (
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-3" /> {lesson.teachers.map(capitalizeWords).join(', ')}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <LessonBadges lesson={lesson} now={now} />
      </div>
    </button>
  );
}

function Detail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</div>
      <div className="min-w-0 space-y-0.5">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm">{children}</div>
      </div>
    </div>
  );
}

export function LessonSheet({ lesson, now, onOpenChange }: { lesson?: Lesson; now: number; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={Boolean(lesson)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {lesson && (
          <>
            <SheetHeader className="gap-3 border-b">
              <div className={cn('h-1.5 w-12 rounded-full', subjectColor(lesson.subjectId).dot)} />
              <SheetTitle className="text-lg leading-snug">
                <SubjectTitle name={lesson.subjectName} />
              </SheetTitle>
              <SheetDescription className="first-letter:uppercase">{formatDay(lesson.start)}</SheetDescription>
              <div className="flex flex-wrap gap-1.5">
                <LessonBadges lesson={lesson} now={now} />
              </div>
            </SheetHeader>
            <div className="flex flex-col gap-5 p-4">
              <Detail icon={<Clock />} label="Horaire">
                {formatRange(lesson.start, lesson.end)} · {formatHours((lesson.end - lesson.start) / 3_600_000)}
              </Detail>
              {lesson.rooms.length > 0 && (
                <Detail icon={<MapPin />} label="Salle">
                  {lesson.rooms.join(', ')}
                </Detail>
              )}
              {lesson.teachers.length > 0 && (
                <Detail icon={<UserRound />} label={lesson.teachers.length > 1 ? 'Formateurs' : 'Formateur'}>
                  {lesson.teachers.map(capitalizeWords).join(', ')}
                </Detail>
              )}
              {lesson.groups.length > 0 && (
                <Detail icon={<Users />} label="Groupe">
                  {lesson.groups.join(', ')}
                </Detail>
              )}
              {(lesson.type || lesson.status) && (
                <Detail icon={<CalendarClock />} label="Type">
                  {[lesson.type, lesson.status].filter(Boolean).join(' · ')}
                </Detail>
              )}
              {lesson.cancelReason && (
                <Detail icon={<CalendarClock />} label="Motif d’annulation">
                  {lesson.cancelReason}
                </Detail>
              )}
              {lesson.description && (
                <>
                  <Separator />
                  <p className="text-sm whitespace-pre-line text-muted-foreground">{lesson.description}</p>
                </>
              )}
              <div className="flex flex-col gap-2 pt-2">
                {isSignatureOpen(lesson, now) && (
                  <Button asChild>
                    <a href={signatureHref(lesson)}>
                      <PenLine /> Émarger maintenant
                    </a>
                  </Button>
                )}
                {lesson.teamsUrl && (
                  <Button asChild>
                    <a href={lesson.teamsUrl} target="_blank" rel="noreferrer">
                      <Video /> Rejoindre sur Teams
                    </a>
                  </Button>
                )}
                <Button asChild variant="outline">
                  <a href={`/mes-cours/${lesson.subjectId}`}>
                    <BookOpen /> Voir le cours
                  </a>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
