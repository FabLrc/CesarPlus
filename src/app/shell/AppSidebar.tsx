import { CalendarRange, ChevronsUpDown, Check, Sparkles, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import { Logo, LogoMark } from '@/components/logo';
import { ShaderBackground } from '@/components/shader-background';
import { useLocation } from '../router';
import { activeNavHref, NAV_GROUPS, NAV_ITEMS } from '../routes';
import { switchSession, useShell } from '../shell-context';
import { setDisabled } from '../runtime';
import { NavUser } from './NavUser';

export function AppSidebar() {
  const shell = useShell();
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const active = activeNavHref(pathname);
  // Liens du menu d'origine que César+ ne connaît pas encore : conservés dans « Autres ».
  const extra = shell.nav.filter(
    (link) =>
      link.href !== '/demandes-de-support/nouveau' && !NAV_ITEMS.some((item) => item.href === link.href),
  );
  const closeOnMobile = () => isMobile && setOpenMobile(false);

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <a
          href="/"
          aria-label="César+ — accueil"
          className="relative isolate flex h-14 items-center overflow-hidden rounded-lg px-3 text-[#031d1e] outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring dark:text-white group-data-[collapsible=icon]:h-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
        >
          <ShaderBackground className="opacity-70 group-data-[collapsible=icon]:hidden" />
          <Logo className="h-8 w-auto group-data-[collapsible=icon]:hidden" />
          <LogoMark className="hidden size-8 group-data-[collapsible=icon]:block" />
        </a>
        <SessionSwitcher />
      </SidebarHeader>
      <SidebarContent role="navigation" aria-label="Navigation principale">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu className="nav-enter">
              {group.items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={item.href === active} tooltip={item.title}>
                    <a href={item.href} onClick={closeOnMobile}>
                      <item.icon />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
        {extra.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Autres</SidebarGroupLabel>
            <SidebarMenu className="nav-enter">
              {extra.map((link) => (
                <SidebarMenuItem key={link.href}>
                  <SidebarMenuButton asChild isActive={pathname === link.href} tooltip={link.label}>
                    <a href={link.href} onClick={closeOnMobile}>
                      <Sparkles />
                      <span>{link.label}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Revenir à l’ancienne interface"
              onClick={() => setDisabled(true)}
              className="h-auto py-1.5 leading-tight text-muted-foreground"
            >
              <Undo2 />
              <span>
                Revenir à
                <br />
                l’ancienne interface
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function SessionSwitcher() {
  const shell = useShell();
  const { isMobile } = useSidebar();
  const [pending, setPending] = useState<string>();
  const current = shell.sessions.find((s) => s.selected);

  const select = async (value: string) => {
    if (value === current?.value) return;
    setPending(value);
    try {
      await switchSession(shell, value);
    } catch (error) {
      setPending(undefined);
      toast.error(error instanceof Error ? error.message : 'Changement de session impossible.');
    }
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label={`Session de formation : ${pending ?? current?.label ?? 'inconnue'}`}
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground">
                <CalendarRange className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate text-xs text-muted-foreground">Session de formation</span>
                <span className="truncate font-semibold">{pending ? `Passage en ${pending}…` : (current?.label ?? '—')}</span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">Session de formation</DropdownMenuLabel>
            {shell.sessions.map((session) => (
              <DropdownMenuItem key={session.value} onSelect={() => select(session.value)} disabled={Boolean(pending)}>
                {session.label}
                {session.selected && <Check className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
