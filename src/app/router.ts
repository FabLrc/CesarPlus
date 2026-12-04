import type { MouseEvent } from 'react';
import { useSyncExternalStore } from 'react';
import { hasUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { withBase, withoutBase } from './base';
import { POPSTATE_EVENT } from './runtime';

export interface AppLocation {
  /** Chemin + requête, ex. `/mes-cours?page=2`. */
  href: string;
  pathname: string;
  /** Afficher la page via l'interface d'origine (iframe) même si César+ sait la rendre. */
  classic: boolean;
}

interface HistoryState {
  cesarPlus?: { classic?: boolean };
}

function read(): AppLocation {
  const state = history.state as HistoryState | null;
  const pathname = withoutBase(location.pathname);
  return {
    href: pathname + location.search,
    pathname,
    classic: Boolean(state?.cesarPlus?.classic),
  };
}

let current = read();
const listeners = new Set<() => void>();

function update() {
  current = read();
  for (const listener of listeners) listener();
}

window.addEventListener(POPSTATE_EVENT, update);

export function navigate(
  to: string,
  options: { classic?: boolean; replace?: boolean; force?: boolean } = {},
) {
  if (!options.force && hasUnsavedChanges() && !window.confirm('Des modifications ne sont pas enregistrées. Quitter cette page ?')) {
    return;
  }
  const url = new URL(to, location.href);
  const target = withBase(withoutBase(url.pathname)) + url.search + url.hash;
  const state: HistoryState = { cesarPlus: { classic: Boolean(options.classic) } };
  if (options.replace) history.replaceState(state, '', target);
  else history.pushState(state, '', target);
  update();
  if (!options.replace) window.scrollTo({ top: 0 });
}

export function useLocation(): AppLocation {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

/** Ressources servies telles quelles (téléchargements, déconnexion, …) : jamais interceptées. */
const FULL_PAGE = /^\/(logout|uploads|media|build|cdn-cgi|_components)(\/|$)/;

export function isAppUrl(url: URL): boolean {
  return (
    url.origin === location.origin &&
    !FULL_PAGE.test(withoutBase(url.pathname)) &&
    !/(^|[?&])(download|disposition)/.test(url.search.slice(1))
  );
}

/**
 * Délégation de clic posée à la racine de l'application : tout lien interne devient une
 * navigation César+ sans rechargement. `data-classic` force l'interface d'origine.
 */
export function interceptLinkClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }
  const anchor = (event.target as Element | null)?.closest?.('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) return;
  if ((anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return;
  const url = new URL(anchor.href);
  if (!isAppUrl(url)) return;
  const pathname = withoutBase(url.pathname);
  if (pathname === withoutBase(location.pathname) && url.search === location.search && url.hash) return;
  event.preventDefault();
  navigate(pathname + url.search, { classic: anchor.dataset.classic === 'true' });
}
