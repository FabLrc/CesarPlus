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
import { AmaPage } from '@/pages/AmaPage';
import { BookletPage } from '@/pages/BookletPage';
import { CourseDetailPage } from '@/pages/CourseDetailPage';
import { CoursesPage } from '@/pages/CoursesPage';
import { FilesPage } from '@/pages/FilesPage';
import { GradesPage } from '@/pages/GradesPage';
import { HomePage } from '@/pages/HomePage';
import { isNewsPath, NewsPage } from '@/pages/NewsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SchedulePage } from '@/pages/SchedulePage';
import { StudentPage } from '@/pages/StudentPage';
import { SupportNewPage } from '@/pages/SupportNewPage';
import { SupportPage } from '@/pages/SupportPage';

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
  '/profil': ProfilePage,
  '/profil/preferences': ProfilePage,
  '/profil/outils-informatique': ProfilePage,
  '/profil/mot-de-passe': ProfilePage,
  '/profil/demandes-de-changement': ProfilePage,
  '/profil/fichiers': FilesPage,
  '/demandes-de-support': SupportPage,
  '/demandes-de-support/nouveau': SupportNewPage,
};

/** Résout aussi les pages paramétrées, sans détourner les sous-pages comme l'émargement. */
export function nativePage(pathname: string): ComponentType | undefined {
  if (isNewsPath(pathname)) return NewsPage;
  if (/^(?:\/students\/[^/]+)?\/phases\/[^/]+\/contrat\/[^/]+\/(?:mission|evaluation-(?:intermediaire|finale|memoire))\/?$/i.test(pathname)) {
    return BookletPage;
  }
  if (/^\/phases\/[^/]+\/rencontre-coach\/?$/i.test(pathname)) return BookletPage;
  if (/^\/mes-cours\/ama\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i.test(pathname)) return AmaPage;
  if (/^\/mes-cours\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i.test(pathname)) return CourseDetailPage;
  return NATIVE_PAGES[pathname];
}

/** Entrée de menu correspondant le mieux à l'URL (la plus spécifique), ex. `/mes-cours/…` → Mes cours. */
export function activeNavHref(pathname: string): string | undefined {
  return NAV_ITEMS.map((item) => item.href)
    .filter((href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}
