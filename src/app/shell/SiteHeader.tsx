import { Search } from 'lucide-react';
import { GithubIcon } from '@/components/github-icon';
import { REPO_URL } from '@/lib/repo';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useLocation } from '../router';
import { activeNavHref, NAV_ITEMS } from '../routes';
import { openCommandMenu } from './CommandMenu';

export function SiteHeader({ title }: { title: string }) {
  const { pathname } = useLocation();
  // Les pages du menu gardent le nom du menu ; les autres (iframe) prennent le titre de la page chargée.
  const navItem = NAV_ITEMS.find((item) => item.href === pathname);
  const parent = navItem ? undefined : NAV_ITEMS.find((item) => item.href === activeNavHref(pathname));
  const isMac = navigator.platform.toLowerCase().includes('mac');

  return (
    <header data-slot="site-header" className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 rounded-t-xl border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          {pathname !== '/' && (
            <>
              <BreadcrumbItem className="hidden md:block">
                <BreadcrumbLink href="/">César+</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
            </>
          )}
          {parent && (
            <>
              <BreadcrumbItem className="hidden md:block">
                <BreadcrumbLink href={parent.href}>{parent.title}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate">{navItem?.title ?? (title || 'César+')}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="hidden h-8 w-56 justify-start gap-2 rounded-md bg-muted/40 px-3 font-normal text-muted-foreground shadow-none sm:flex"
          onClick={openCommandMenu}
        >
          <Search />
          Rechercher…
          <Kbd className="ml-auto">{isMac ? '⌘' : 'Ctrl'} K</Kbd>
        </Button>
        <Button variant="ghost" size="icon" className="size-8 sm:hidden" onClick={openCommandMenu} aria-label="Rechercher">
          <Search />
        </Button>
        <Button variant="ghost" size="icon" className="size-8" asChild>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="César+ sur GitHub" title="César+ sur GitHub">
            <GithubIcon />
          </a>
        </Button>
        <ThemeToggle />
      </div>
    </header>
  );
}
