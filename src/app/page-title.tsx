import { createContext, useContext, useEffect } from 'react';

export const PageTitleContext = createContext<(title: string) => void>(() => {});

/** Titre affiché dans le fil d'Ariane et l'onglet du navigateur. */
export function usePageTitle(title: string | undefined) {
  const setTitle = useContext(PageTitleContext);
  useEffect(() => {
    if (!title) return;
    setTitle(title);
    document.title = `${title} · César+`;
  }, [title, setTitle]);
}
