import {
  BookOpen,
  Briefcase,
  Building2,
  CalendarRange,
  Check,
  ClipboardList,
  Download,
  Ellipsis,
  Hash,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useNow } from '@/hooks/use-now';
import { capitalizeWords, formatPhone, humanizeDates, initials, softCase, uniqueList } from '@/lib/format';
import type { BookletPhase, InfoKind, InfoLine, Person } from '@/lib/parse/people';
import { cn } from '@/lib/utils';
import { StatusBadge } from './status-badge';

const INFO_ICONS: Record<InfoKind, LucideIcon> = {
  email: Mail,
  phone: Phone,
  training: BookOpen,
  group: Users,
  contract: ClipboardList,
  id: Hash,
  company: Building2,
  dates: CalendarRange,
  address: MapPin,
  job: Briefcase,
  other: Hash,
};

/** César affiche une silhouette générique quand aucune photo n'existe : on préfère les initiales. */
function realAvatar(src: string | undefined): string | undefined {
  return src && !src.includes('no-avatar') ? src : undefined;
}

export function PersonAvatar({ person, className }: { person: Pick<Person, 'name' | 'avatar'>; className?: string }) {
  return (
    <Avatar className={cn('size-12', className)}>
      <AvatarImage src={realAvatar(person.avatar)} alt="" className="object-cover" />
      <AvatarFallback className="font-medium">{initials(person.name)}</AvatarFallback>
    </Avatar>
  );
}

/** Mise en forme des valeurs brutes de César (téléphones, dates, majuscules, doublons). */
function displayValue(line: InfoLine): string {
  switch (line.kind) {
    case 'phone':
      return formatPhone(line.value);
    case 'dates':
      return humanizeDates(line.value);
    case 'contract':
      return softCase(line.value);
    case 'job':
      return uniqueList(line.value);
    default:
      return line.value;
  }
}

export function PersonDetails({ person, hide = [] }: { person: Person; hide?: InfoKind[] }) {
  return (
    <ul className="grid gap-2.5 text-sm">
      {person.info
        .filter((line) => !hide.includes(line.kind))
        .map((line) => {
          const Icon = INFO_ICONS[line.kind];
          return (
            <li key={`${line.kind}-${line.value}`} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 break-words">
                {line.href ? (
                  <a href={line.href} className="underline-offset-4 hover:underline">
                    {displayValue(line)}
                  </a>
                ) : (
                  displayValue(line)
                )}
              </span>
            </li>
          );
        })}
    </ul>
  );
}

export function PersonContactButtons({ person }: { person: Person }) {
  const email = person.info.find((line) => line.kind === 'email');
  const phone = person.info.find((line) => line.kind === 'phone');
  return (
    <div className="flex flex-wrap gap-2">
      {person.teamsUrl && (
        <Button size="sm" asChild>
          <a href={person.teamsUrl} target="_blank" rel="noreferrer">
            <MessageSquare /> Teams
          </a>
        </Button>
      )}
      {email?.href && (
        <Button size="sm" variant="outline" asChild>
          <a href={email.href}>
            <Mail /> E-mail
          </a>
        </Button>
      )}
      {phone?.href && (
        <Button size="sm" variant="outline" asChild>
          <a href={phone.href}>
            <Phone /> Appeler
          </a>
        </Button>
      )}
    </div>
  );
}

export function PersonHeader({ person, subtitle }: { person: Person; subtitle?: string }) {
  return (
    <div className="flex items-center gap-4">
      <PersonAvatar person={person} />
      <div className="min-w-0">
        <div className="truncate font-semibold">
          {person.href ? (
            <a href={person.href} className="underline-offset-4 hover:underline">
              {capitalizeWords(person.name)}
            </a>
          ) : (
            capitalizeWords(person.name)
          )}
        </div>
        {subtitle && <div className="truncate text-sm text-muted-foreground">{subtitle}</div>}
        {person.badges.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {person.badges.map((badge) => (
              <StatusBadge key={badge.label} tone={badge.tone}>
                {badge.label}
              </StatusBadge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type PhaseState = 'past' | 'current' | 'upcoming';

const DAY_MS = 86_400_000;

function phaseState(phase: BookletPhase, now: number): PhaseState {
  if (!phase.period) return 'upcoming';
  if (phase.period.end < now) return 'past';
  return phase.period.start <= now ? 'current' : 'upcoming';
}

/** « Demain », « Dans 3 semaines », « Dernier jour »… ; rien si la période est inconnue ou terminée. */
function phaseHint(phase: BookletPhase, state: PhaseState, now: number): string | undefined {
  const { period } = phase;
  if (!period || state === 'past') return undefined;
  if (state === 'current') {
    const left = Math.ceil((period.end - now) / DAY_MS);
    return left <= 1 ? 'Dernier jour' : `Encore ${left} jours`;
  }
  const days = Math.ceil((period.start - now) / DAY_MS);
  if (days <= 1) return 'Demain';
  if (days < 14) return `Dans ${days} jours`;
  if (days < 60) return `Dans ${Math.round(days / 7)} semaines`;
  return `Dans ${Math.round(days / 30)} mois`;
}

const NODE: Record<PhaseState, string> = {
  past: 'border-brand/40 bg-brand/10 text-brand',
  current: 'border-brand bg-brand text-brand-foreground ring-4 ring-brand/20',
  upcoming: 'border-dashed border-muted-foreground/40 bg-background text-muted-foreground/60',
};

const STATE_LABEL: Record<PhaseState, string> = {
  past: 'Terminée',
  current: 'En cours',
  upcoming: 'À venir',
};

function PhaseNode({ state }: { state: PhaseState }) {
  return (
    <span className="relative mt-0.5 flex size-7 shrink-0 items-center justify-center" aria-hidden>
      {state === 'current' && (
        <span className="absolute inset-0 rounded-full bg-brand/40 motion-safe:animate-ping [animation-duration:2.5s]" />
      )}
      <span className={cn('relative flex size-7 items-center justify-center rounded-full border-2', NODE[state])}>
        {state === 'past' && <Check className="size-3.5" strokeWidth={3} />}
        {state === 'current' && <span className="size-2 rounded-full bg-brand-foreground" />}
        {state === 'upcoming' && <span className="size-1.5 rounded-full bg-muted-foreground/40" />}
      </span>
    </span>
  );
}

/**
 * Frise des phases du livret d'apprentissage : nœuds à icône, trait plein pour le parcours accompli
 * et pointillé pour la suite ; la phase en cours est mise en avant dans un encart.
 */
export function BookletTimeline({ phases }: { phases: BookletPhase[] }) {
  const now = useNow(3_600_000);
  return (
    <ol className="relative">
      {phases.map((phase, index) => {
        const state = phaseState(phase, now);
        const hint = phaseHint(phase, state, now);
        const last = index === phases.length - 1;
        return (
          <li key={`${phase.title}-${index}`} className={cn('flex gap-4', !last && 'pb-6')}>
            <div className="flex flex-col items-center">
              <PhaseNode state={state} />
              {!last && (
                <span
                  className={cn(
                    'my-1 w-0 flex-1',
                    state === 'past' ? 'border-l-2 border-brand/40' : 'border-l-2 border-dashed border-border',
                  )}
                  aria-hidden
                />
              )}
            </div>
            <div
              className={cn(
                'min-w-0 flex-1 space-y-1.5',
                state === 'current' && '-mt-1 -mb-1 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2.5',
                state !== 'current' && 'pt-0.5',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className={cn('text-sm leading-snug font-medium', state === 'past' && 'text-muted-foreground')}>
                  <span className="sr-only">{STATE_LABEL[state]} : </span>
                  {phase.href && !phase.download ? (
                    <a href={phase.href} className="underline-offset-4 hover:underline">
                      {phase.title}
                    </a>
                  ) : (
                    phase.title
                  )}
                </div>
                <div className="-my-1 flex shrink-0 gap-1">
                  {phase.download && (
                    <Button size="icon" variant="ghost" className="size-7" asChild>
                      <a href={phase.download} aria-label={`Télécharger : ${phase.title}`}>
                        <Download />
                      </a>
                    </Button>
                  )}
                  {phase.actions.length > 0 && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="ghost" className="size-7" aria-label={`Actions : ${phase.title}`}>
                          <Ellipsis />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Ouvrir</DropdownMenuLabel>
                        {phase.actions.map((action) => (
                          <DropdownMenuItem key={action.href} asChild>
                            <a href={action.href}>{action.label}</a>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
              {(phase.when || hint || state === 'current') && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  {phase.when && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarRange className="size-3.5 shrink-0" aria-hidden />
                      {phase.when}
                    </span>
                  )}
                  {state === 'current' && <StatusBadge tone="success">En cours</StatusBadge>}
                  {hint && <StatusBadge tone="neutral">{hint}</StatusBadge>}
                </div>
              )}
              {phase.description && (
                <p className="line-clamp-2 text-xs text-muted-foreground" title={phase.description}>
                  {phase.description.replace(/^"|"$/g, '')}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
