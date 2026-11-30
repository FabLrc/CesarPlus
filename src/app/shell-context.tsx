import { createContext, useContext } from 'react';
import type { ShellData } from '@/lib/parse/shell';
import { siteFetch } from './data';

export const ShellContext = createContext<ShellData | null>(null);

export function useShell(): ShellData {
  const value = useContext(ShellContext);
  if (!value) throw new Error('useShell() doit être utilisé dans <ShellContext.Provider>.');
  return value;
}

/** Même requête que le formulaire de la barre latérale d'origine, puis rechargement complet. */
export async function switchSession(shell: ShellData, session: string) {
  const form = shell.sessionForm;
  if (!form) throw new Error('Formulaire de session introuvable.');
  const body = new FormData();
  body.set(form.field, session);
  body.set(form.tokenField, form.token);
  const response = await siteFetch(form.action, { method: 'POST', body, credentials: 'same-origin' });
  if (!response.ok) throw new Error(`Changement de session refusé (${response.status}).`);
  location.reload();
}
