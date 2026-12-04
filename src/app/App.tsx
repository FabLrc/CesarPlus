import { QueryClientProvider } from '@tanstack/react-query';
import { Component, type ErrorInfo, type ReactNode, useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { SignatureAlert } from '@/components/signature-alert';
import { SignatureDialog } from '@/components/signature-dialog';
import { ReportIssueButton } from '@/components/page';
import { Button } from '@/components/ui/button';
import { SidebarInset, SidebarProvider, SIDEBAR_STORAGE_KEY } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { hasUnsavedChanges } from '@/hooks/use-unsaved-changes';
import type { ShellData } from '@/lib/parse/shell';
import { checkForUpdate } from '@/lib/update-check';
import { ClassicPage } from '@/pages/ClassicPage';
import { queryClient } from './data';
import { PageTitleContext } from './page-title';
import { interceptLinkClick, navigate, useLocation } from './router';
import { nativePage } from './routes';
import { setDisabled } from './runtime';
import { AppSidebar } from './shell/AppSidebar';
import { CommandMenu } from './shell/CommandMenu';
import { SiteHeader } from './shell/SiteHeader';
import { ShellContext } from './shell-context';
import { useSkin } from './skin';
import { ThemeProvider } from './theme';

export function App({ shell }: { shell: ShellData }) {
  const [title, setTitle] = useState('');
  useEffect(() => void checkForUpdate(), []);
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ShellContext.Provider value={shell}>
          <PageTitleContext.Provider value={setTitle}>
            {/* Délégation : les liens internes (y compris dans les portails Radix) naviguent sans rechargement. */}
            <div className="contents" onClick={interceptLinkClick}>
              <a
                href="#main"
                onClick={(event) => {
                  // Pas de navigation par fragment : le routeur de l'application n'en a pas besoin.
                  event.preventDefault();
                  document.getElementById('main')?.focus();
                }}
                className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm font-medium shadow-md focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
              >
                Aller au contenu
              </a>
              {/* Annonce le changement de page aux lecteurs d'écran. */}
              <div role="status" className="sr-only">
                {title}
              </div>
              <SidebarProvider defaultOpen={localStorage.getItem(SIDEBAR_STORAGE_KEY) !== 'false'}>
                <AppSidebar />
                <SidebarInset id="main" tabIndex={-1} className="min-w-0 focus:outline-none">
                  <SiteHeader title={title} />
                  <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                    <SignatureAlert />
                    <RouteView />
                  </div>
                </SidebarInset>
                <CommandMenu />
                <SignatureDialog />
              </SidebarProvider>
            </div>
            <Toaster position="bottom-right" />
          </PageTitleContext.Provider>
        </ShellContext.Provider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function RouteView() {
  const location = useLocation();
  const Page = location.classic ? undefined : nativePage(location.pathname);
  const { skin } = useSkin();

  // Navigation interne, y compris changement de query : focus et annonce du nouveau contenu.
  const previousHref = useRef(location.href);
  const announcement = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (previousHref.current === location.href) return;
    const samePath = previousHref.current.split('?')[0] === location.pathname;
    previousHref.current = location.href;
    document.getElementById('main')?.focus({ preventScroll: true });
    if (samePath && announcement.current) {
      const page = new URLSearchParams(location.href.split('?')[1] ?? '').get('page');
      announcement.current.textContent = page ? `Page ${page}` : 'Contenu mis à jour';
    }
  }, [location.href, location.pathname]);

  return (
    <>
      <div ref={announcement} role="status" className="sr-only" />
      {/* Les blocs de la page apparaissent en cascade (voir `.page-enter` dans styles.css). */}
      <div className="page-enter flex flex-1 flex-col gap-6">
        {Page ? (
          // Changer de peau remonte la page : les couleurs de matière et les compositions sont relues.
          <PageErrorBoundary key={`${location.href}|${skin}`} href={location.href}>
            <Page />
          </PageErrorBoundary>
        ) : (
          <ClassicPage href={location.href} />
        )}
      </div>
    </>
  );
}

class PageErrorBoundary extends Component<{ href: string; children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[César+] Erreur de rendu', error, info.componentStack);
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Cette page n’a pas pu être affichée par César+</AlertTitle>
        <AlertDescription>
          <p>{error.message}</p>
          <p>La structure de la page César a peut-être changé.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate(this.props.href, { classic: true, replace: true })}>
              Ouvrir avec l’interface d’origine
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDisabled(true)}>
              Désactiver César+
            </Button>
            <ReportIssueButton error={error} />
          </div>
        </AlertDescription>
      </Alert>
    );
  }
}
