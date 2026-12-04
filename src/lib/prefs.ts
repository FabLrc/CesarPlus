import { browser } from 'wxt/browser';

/**
 * Préférences d'affichage. Elles vivent dans le `localStorage` du site (lecture synchrone au premier rendu)
 * et sont recopiées dans le stockage de l'extension : à la déconnexion, César répond `/logout` avec
 * `Clear-Site-Data: "storage"`, ce qui vide le `localStorage` du site mais pas celui de l'extension.
 */
export const PREF_KEYS = {
  theme: 'cesar-plus:theme',
  skin: 'cesar-plus:skin',
  sidebar: 'cesar-plus:sidebar',
} as const;

const KEYS: string[] = Object.values(PREF_KEYS);

/** Enregistre une préférence : `localStorage` pour le rendu, stockage de l'extension pour la survie à la déconnexion. */
export function savePref(key: string, value: string): void {
  localStorage.setItem(key, value);
  // Hors extension (démo en ligne, tests) l'API est absente : le `localStorage` suffit.
  void Promise.resolve()
    .then(() => browser.storage.local.set({ [key]: value }))
    .catch(() => undefined);
}

/**
 * Remet dans le `localStorage` les préférences gardées par l'extension, avant le premier rendu.
 * Une préférence déjà présente dans le `localStorage` mais pas encore dans l'extension (version précédente) y est copiée.
 */
export async function restorePrefs(): Promise<void> {
  try {
    const saved: Record<string, unknown> = await browser.storage.local.get(KEYS);
    const missing: Record<string, string> = {};
    for (const key of KEYS) {
      const value = saved[key];
      if (typeof value === 'string') {
        localStorage.setItem(key, value);
        continue;
      }
      const local = localStorage.getItem(key);
      if (local !== null) missing[key] = local;
    }
    if (Object.keys(missing).length > 0) await browser.storage.local.set(missing);
  } catch {
    // Pas d'API de stockage (démo en ligne) : on garde le `localStorage`.
  }
}
