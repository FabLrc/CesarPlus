import { pageTitle, text } from './dom';

export interface GradesData {
  title: string;
  /** Message de César quand aucune note n'est publiée. */
  emptyMessage?: string;
}

/**
 * Seul l'état « aucune note publiée » est connu à ce jour ; dès que des notes existent,
 * la page est affichée via l'interface d'origine plutôt que devinée.
 */
export function parseGrades(doc: Document): GradesData {
  const live = doc.querySelector('[data-live-name-value="StudentGradeScalesComponent"]');
  const callout = live?.querySelector('.bd-callout');
  const hasContent = Boolean(live?.querySelector('table, .accordion, .list-group, canvas'));
  return {
    title: pageTitle(doc),
    emptyMessage: callout && !hasContent ? text(callout) : undefined,
  };
}
