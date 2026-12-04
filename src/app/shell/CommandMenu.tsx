import { BookOpen, CalendarArrowDown, LogOut, Monitor, Moon, Palette, PanelTop, Sun, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { withBase } from '@/app/base';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { SubjectTitle } from '@/components/lesson';
import { capitalizeWords } from '@/lib/format';
import { downloadCalendar } from '@/lib/ics';
import { queryClient, scheduleQuery, useCourses } from '../data';
import { navigate, useLocation } from '../router';
import { NAV_ITEMS } from '../routes';
import { setDisabled } from '../runtime';
import { type Skin, SKINS, useSkin } from '../skin';
import { useTheme } from '../theme';

const OPEN_EVENT = 'cesar-plus:command';

export function openCommandMenu() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export async function exportCalendar() {
  const id = toast.loading('Préparation du calendrier…');
  try {
    const { lessons, homework } = await queryClient.fetchQuery(scheduleQuery);
    downloadCalendar(lessons, homework);
    toast.success(`${lessons.length} séances exportées`, {
      id,
      description: 'Importez le fichier .ics dans Google Agenda, Outlook ou Calendrier.',
    });
  } catch (error) {
    toast.error('Export impossible', { id, description: error instanceof Error ? error.message : undefined });
  }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const { setTheme } = useTheme();
  const { setSkin } = useSkin();
  const location = useLocation();
  const courses = useCourses(1, undefined, open);

  useEffect(() => {
    let lastG = 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
        return;
      }
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      // Raccourcis « g » puis une lettre, comme sur GitHub ou Linear.
      if (event.key === 'g') {
        lastG = Date.now();
        return;
      }
      if (Date.now() - lastG < 1000) {
        const item = NAV_ITEMS.find((i) => i.shortcut?.toLowerCase() === event.key.toLowerCase());
        if (item) {
          event.preventDefault();
          navigate(item.href);
        }
        lastG = 0;
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  const run = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Rechercher" description="Pages, cours et actions">
      <CommandInput placeholder="Rechercher une page, un cours, une action…" />
      <CommandList>
        <CommandEmpty>Aucun résultat.</CommandEmpty>
        <CommandGroup heading="Pages">
          {NAV_ITEMS.map((item) => (
            <CommandItem key={item.href} value={`page ${item.title}`} onSelect={() => run(() => navigate(item.href))}>
              <item.icon />
              {item.title}
              {item.shortcut && <CommandShortcut>G {item.shortcut}</CommandShortcut>}
            </CommandItem>
          ))}
        </CommandGroup>
        {courses.data && courses.data.rows.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Cours">
              {courses.data.rows.map((course) => (
                <CommandItem
                  key={course.id}
                  value={`cours ${course.name} ${course.teachers.join(' ')}`}
                  onSelect={() => run(() => navigate(course.href))}
                >
                  <BookOpen />
                  <SubjectTitle name={course.name} className="truncate" />
                  {course.teachers[0] && (
                    <span className="ml-auto shrink-0 truncate text-xs text-muted-foreground">
                      {course.teachers.map(capitalizeWords).join(', ')}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem value="exporter emploi du temps ics calendrier agenda" onSelect={() => run(exportCalendar)}>
            <CalendarArrowDown /> Exporter l’emploi du temps (.ics)
          </CommandItem>
          <CommandItem value="theme clair" onSelect={() => run(() => setTheme('light'))}>
            <Sun /> Thème clair
          </CommandItem>
          <CommandItem value="theme sombre" onSelect={() => run(() => setTheme('dark'))}>
            <Moon /> Thème sombre
          </CommandItem>
          <CommandItem value="theme systeme" onSelect={() => run(() => setTheme('system'))}>
            <Monitor /> Thème du système
          </CommandItem>
          {(Object.keys(SKINS) as Skin[]).map((key) => (
            <CommandItem key={key} value={`apparence ${SKINS[key].label}`} onSelect={() => run(() => setSkin(key))}>
              <Palette /> Apparence {SKINS[key].label.toLowerCase()}
            </CommandItem>
          ))}
          <CommandItem
            value="ouvrir cette page interface origine classique"
            onSelect={() => run(() => navigate(location.href, { classic: true }))}
          >
            <PanelTop /> Afficher cette page dans l’interface d’origine
          </CommandItem>
          <CommandItem value="revenir ancienne interface desactiver" onSelect={() => run(() => setDisabled(true))}>
            <Undo2 /> Revenir à l’ancienne interface
          </CommandItem>
          <CommandItem value="se deconnecter logout" onSelect={() => run(() => window.location.assign(withBase('/logout')))}>
            <LogOut /> Se déconnecter
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
