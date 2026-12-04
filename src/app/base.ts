/**
 * Préfixe d'hébergement de l'application. Vide dans l'extension (César est à la racine),
 * `/CesarPlus/` pour la démo GitHub Pages.
 */
const raw = import.meta.env.BASE_URL || '/';
export const BASE_PATH = raw === '/' ? '' : raw.replace(/\/$/, '');

/** Ajoute le préfixe aux chemins absolus du site, sans doubler un chemin déjà préfixé. */
export function withBase(href: string): string {
  if (!BASE_PATH || !href.startsWith('/') || href.startsWith('//')) return href;
  if (href === BASE_PATH || href.startsWith(`${BASE_PATH}/`)) return href;
  return `${BASE_PATH}${href}`;
}

/** Chemin logique de l'application (`/mes-cours`), sans préfixe ni barre finale. */
export function withoutBase(pathname: string): string {
  const path =
    BASE_PATH && (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`))
      ? pathname.slice(BASE_PATH.length)
      : pathname;
  return path.replace(/\/+$/, '') || '/';
}
