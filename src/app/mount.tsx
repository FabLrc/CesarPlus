import { createRoot } from 'react-dom/client';
import css from '@/assets/styles.css?inline';
import { withoutBase } from './base';
import { Toaster } from '@/components/ui/sonner';
import { parseLogin } from '@/lib/parse/login';
import { parseShell } from '@/lib/parse/shell';
import { LoginPage } from '@/pages/LoginPage';
import { App } from './App';
import { setInitialDocument } from './data';
import { STATE_ATTR, runtime, setDisabled } from './runtime';
import { SkinProvider } from './skin';
import { ThemeProvider } from './theme';

const ROOT_ID = 'cesar-plus-root';
const HIDDEN_ATTR = 'data-cesar-hidden';
/** Éléments que les scripts de César ajoutent au `body` après coup (alertes, info-bulles, listes…). */
const SITE_OVERLAYS =
  '.swal2-container, .tooltip, .popover, .modal, .modal-backdrop, .ss-content, .ss-main, .dropdown-menu, .offcanvas';
const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Outfit:wght@100..900&family=Geist:wght@100..900&family=Geist+Mono:wght@400..600&display=swap';

function ours(el: Element): boolean {
  return el.hasAttribute(STATE_ATTR) || el.id === ROOT_ID;
}

function hideSiteBody(body: HTMLElement, root: HTMLElement) {
  for (const child of body.children) {
    if (child !== root) child.setAttribute(HIDDEN_ATTR, '');
  }
  // Turbo ignore alors tous nos liens, y compris ceux des portails Radix ajoutés au <body>
  // (pas d'interception de clic ni de préchargement au survol, ex. /logout).
  body.setAttribute('data-turbo', 'false');
  body.setAttribute('data-turbo-prefetch', 'false');
  if (root.parentElement !== body) body.append(root);
}

/** Coupe les styles du site, injecte les nôtres et prépare la racine React ; le contenu d'origine reste masqué dans la page. */
function takeOver(): HTMLElement {
  const html = document.documentElement;

  // 1. Styles : ceux de César sont coupés, les nôtres injectés (CSP : style-src 'unsafe-inline' + Google Fonts).
  for (const el of runtime.siteStyles) el.disabled = true;
  const style = document.createElement('style');
  style.setAttribute(STATE_ATTR, '');
  style.textContent = css;
  const fonts = document.createElement('link');
  fonts.setAttribute(STATE_ATTR, '');
  fonts.rel = 'stylesheet';
  fonts.href = FONTS_URL;
  document.head.append(fonts, style);
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof HTMLLinkElement && node.rel.includes('stylesheet') && !ours(node)) node.disabled = true;
      }
    }
  }).observe(document.head, { childList: true });

  // 2. Le contenu d'origine reste dans la page (scripts du site intacts) mais masqué.
  const root = document.createElement('div');
  root.id = ROOT_ID;
  hideSiteBody(document.body, root);

  const watchBody = (body: HTMLElement) =>
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && !ours(node) && node.matches(SITE_OVERLAYS)) node.setAttribute(HIDDEN_ATTR, '');
        }
      }
    }).observe(body, { childList: true });
  watchBody(document.body);
  // Si Turbo remplace le <body>, on y replace l'interface.
  new MutationObserver(() => {
    if (root.parentElement !== document.body) {
      hideSiteBody(document.body, root);
      watchBody(document.body);
    }
  }).observe(html, { childList: true });

  return root;
}

export function mountApp(snapshot: Document) {
  const root = takeOver();
  setInitialDocument(withoutBase(location.pathname) + location.search, snapshot);
  createRoot(root).render(
    <SkinProvider>
      <App shell={parseShell(snapshot)} />
    </SkinProvider>,
  );
  document.documentElement.setAttribute(STATE_ATTR, 'active');
}

export function mountLogin(snapshot: Document) {
  const root = takeOver();
  createRoot(root).render(
    <SkinProvider>
      <ThemeProvider>
        <LoginPage data={parseLogin(snapshot)} />
        <Toaster position="bottom-right" />
      </ThemeProvider>
    </SkinProvider>,
  );
  document.documentElement.setAttribute(STATE_ATTR, 'active');
}

/** Interface d'origine choisie par l'utilisateur : un bouton discret permet de revenir à César+. */
export function mountReenableButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '✦ Revenir à César+';
  button.setAttribute(STATE_ATTR, '');
  Object.assign(button.style, {
    position: 'fixed',
    bottom: '16px',
    left: '16px',
    zIndex: '2147483647',
    padding: '8px 14px',
    borderRadius: '999px',
    border: '1px solid rgba(0,0,0,.1)',
    background: '#171717',
    color: '#fafafa',
    font: '500 13px/1.2 system-ui, sans-serif',
    boxShadow: '0 4px 14px rgba(0,0,0,.2)',
    cursor: 'pointer',
  } satisfies Partial<CSSStyleDeclaration>);
  button.addEventListener('click', () => setDisabled(false));
  document.body.append(button);
}
