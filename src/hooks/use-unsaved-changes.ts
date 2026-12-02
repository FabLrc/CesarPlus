import { useEffect } from 'react';

const sources = new Set<symbol>();

export function hasUnsavedChanges(): boolean {
  return sources.size > 0;
}

/** Signale qu'une saisie en cours serait perdue par une navigation ou un rechargement. */
export function useUnsavedChanges(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const id = Symbol('unsaved-form');
    sources.add(id);
    return () => {
      sources.delete(id);
    };
  }, [active]);
}
