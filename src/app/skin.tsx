import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { PREF_KEYS, savePref } from '@/lib/prefs';

/**
 * Peau de l'interface, indépendante du thème clair / sombre.
 *   classic : l'interface shadcn d'origine de César+.
 *   douce   : fond bleuté, panneaux arrondis, accent bleu et pastilles pastel (voir `skin-douce.css`).
 */
export type Skin = 'classic' | 'douce';

export const SKINS: Record<Skin, { label: string; hint: string }> = {
  classic: { label: 'Classique', hint: 'Cartes arrondies' },
  douce: { label: 'Douce', hint: 'Bleu, arrondi, pastel' },
};

const STORAGE_KEY = PREF_KEYS.skin;

function isSkin(value: unknown): value is Skin {
  return typeof value === 'string' && value in SKINS;
}

interface SkinContextValue {
  skin: Skin;
  setSkin: (skin: Skin) => void;
}

const SkinContext = createContext<SkinContextValue | null>(null);

export function SkinProvider({ children }: { children: ReactNode }) {
  const [skin, setSkinState] = useState<Skin>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    const initial = isSkin(stored) ? stored : 'classic';
    // Posé avant tout rendu : `subjectColor` et les feuilles de style lisent l'attribut directement.
    document.documentElement.dataset.skin = initial;
    return initial;
  });

  const value = useMemo<SkinContextValue>(
    () => ({
      skin,
      setSkin: (next) => {
        savePref(STORAGE_KEY, next);
        document.documentElement.dataset.skin = next;
        setSkinState(next);
      },
    }),
    [skin],
  );
  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}

export function useSkin(): SkinContextValue {
  const value = useContext(SkinContext);
  if (!value) throw new Error('useSkin() doit être utilisé dans <SkinProvider>.');
  return value;
}
