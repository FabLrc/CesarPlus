/**
 * État partagé entre les deux content scripts (`guard` à document_start, `app` à document_end).
 * Les content scripts d'une même extension partagent le même monde isolé, donc le même `globalThis`.
 */
export interface CesarPlusRuntime {
  /** Copie inerte du document tel que servi par César, prise avant que ses scripts ne le modifient. */
  snapshot?: Document;
  /** Feuilles de style du site présentes à la fin du parsing, désactivées au montage. */
  siteStyles: (HTMLLinkElement | HTMLStyleElement)[];
}

const holder = globalThis as typeof globalThis & { __cesarPlus?: CesarPlusRuntime };
export const runtime: CesarPlusRuntime = (holder.__cesarPlus ??= { siteStyles: [] });

/** `html[data-cesar-plus]` : `booting` (page masquée) puis `active` (interface montée). */
export const STATE_ATTR = 'data-cesar-plus';
export const DISABLED_KEY = 'cesar-plus:disabled';
/** Événement relayé par le garde `popstate` quand l'interface est active (Turbo ne le reçoit pas). */
export const POPSTATE_EVENT = 'cesar-plus:popstate';

export function isDisabled(): boolean {
  try {
    return localStorage.getItem(DISABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDisabled(disabled: boolean): void {
  if (disabled) localStorage.setItem(DISABLED_KEY, '1');
  else localStorage.removeItem(DISABLED_KEY);
  location.reload();
}

/** `app` : page connectée (menu latéral César) ; `login` : formulaire de connexion ; sinon page non réécrite. */
export type PageKind = 'app' | 'login';

export function pageKind(doc: Document): PageKind | undefined {
  if (doc.querySelector('meta[name="app-user"]') !== null && doc.querySelector('aside.sidebar') !== null) return 'app';
  if (doc.querySelector('form input[type="password"][name="_password"]') !== null) return 'login';
  return undefined;
}

/** Clone inerte : aucun script ne s'y exécute et les contrôleurs Stimulus ne le modifient pas. */
export function snapshotDocument(): Document {
  const copy = document.implementation.createHTMLDocument('');
  copy.replaceChild(copy.importNode(document.documentElement, true), copy.documentElement);
  return copy;
}

export function collectSiteStyles(): void {
  runtime.siteStyles = [
    ...document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel~="stylesheet"], style'),
  ].filter((el) => !el.hasAttribute(STATE_ATTR));
}
