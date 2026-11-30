import {
  BookOpen,
  CalendarDays,
  CalendarX2,
  FolderOpen,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  LifeBuoy,
  type LucideIcon,
  MessagesSquare,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { AbsencesPage } from '@/pages/AbsencesPage';
import { CoursesPage } from '@/pages/CoursesPage';
import { FilesPage } from '@/pages/FilesPage';
import { GradesPage } from '@/pages/GradesPage';
import { HomePage } from '@/pages/HomePage';
import { SchedulePage } from '@/pages/SchedulePage';
import { StudentPage } from '@/pages/StudentPage';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Raccourci clavier affiché dans la palette (g puis la lettre). */
  shortcut?: string;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Scolarité',
    items: [
      { title: 'Accueil', href: '/', icon: LayoutDashboard, shortcut: 'A' },
      { title: 'Emploi du temps', href: '/emploi-du-temps', icon: CalendarDays, shortcut: 'E' },
      { title: 'Mes cours', href: '/mes-cours', icon: BookOpen, shortcut: 'C' },
      { title: 'Mes notes', href: '/mes-notes', icon: GraduationCap, shortcut: 'N' },
      { title: 'Mes absences', href: '/mes-absences', icon: CalendarX2, shortcut: 'B' },
    ],
  },
  {
    label: 'Administratif',
    items: [
      { title: 'Fiche étudiant', href: '/fiche-etudiant', icon: IdCard, shortcut: 'F' },
      { title: 'Mes fichiers', href: '/profil/fichiers', icon: FolderOpen, shortcut: 'D' },
      { title: 'Nouvelle demande', href: '/demandes-de-support/nouveau', icon: LifeBuoy },
      { title: 'Demandes de support', href: '/demandes-de-support', icon: MessagesSquare },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

/** Pages réécrites par César+. Toute autre URL est affichée via l'interface d'origine. */
export const NATIVE_PAGES: Record<string, ComponentType> = {
  '/': HomePage,
  '/emploi-du-temps': SchedulePage,
  '/mes-cours': CoursesPage,
  '/mes-notes': GradesPage,
  '/mes-absences': AbsencesPage,
  '/fiche-etudiant': StudentPage,
  '/profil/fichiers': FilesPage,
};

/** Entrée de menu correspondant le mieux à l'URL (la plus spécifique), ex. `/mes-cours/…` → Mes cours. */
export function activeNavHref(pathname: string): string | undefined {
  return NAV_ITEMS.map((item) => item.href)
    .filter((href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}
