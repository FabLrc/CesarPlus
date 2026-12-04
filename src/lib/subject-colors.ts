/**
 * César affiche toutes les séances en gris (#bfbfbf) : on attribue une couleur par matière.
 * Classes écrites en toutes lettres pour que Tailwind les génère.
 */
export interface SubjectColor {
  /** Fond + bordure gauche d'un événement du calendrier. */
  event: string;
  dot: string;
  text: string;
}

/** Teintes bien espacées : deux matières proches ne se confondent pas. */
const PALETTE: SubjectColor[] = [
  { event: 'bg-blue-500/10 border-blue-500 hover:bg-blue-500/20', dot: 'bg-blue-500', text: 'text-blue-700 dark:text-blue-300' },
  { event: 'bg-amber-500/10 border-amber-500 hover:bg-amber-500/20', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' },
  { event: 'bg-emerald-500/10 border-emerald-500 hover:bg-emerald-500/20', dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300' },
  { event: 'bg-rose-500/10 border-rose-500 hover:bg-rose-500/20', dot: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-300' },
  { event: 'bg-violet-500/10 border-violet-500 hover:bg-violet-500/20', dot: 'bg-violet-500', text: 'text-violet-700 dark:text-violet-300' },
  { event: 'bg-cyan-500/10 border-cyan-500 hover:bg-cyan-500/20', dot: 'bg-cyan-500', text: 'text-cyan-700 dark:text-cyan-300' },
  { event: 'bg-orange-500/10 border-orange-500 hover:bg-orange-500/20', dot: 'bg-orange-500', text: 'text-orange-700 dark:text-orange-300' },
  { event: 'bg-lime-500/10 border-lime-600 hover:bg-lime-500/20', dot: 'bg-lime-600', text: 'text-lime-700 dark:text-lime-300' },
  { event: 'bg-fuchsia-500/10 border-fuchsia-500 hover:bg-fuchsia-500/20', dot: 'bg-fuchsia-500', text: 'text-fuchsia-700 dark:text-fuchsia-300' },
  { event: 'bg-teal-500/10 border-teal-500 hover:bg-teal-500/20', dot: 'bg-teal-500', text: 'text-teal-700 dark:text-teal-300' },
];

/**
 * Peau « Douce » : huit teintes pastel sans violet, définies en variables CSS (`--subject-1…8`,
 * voir `skin-douce.css`) pour suivre le thème clair / sombre sans classe `dark:`.
 * Le texte utilise `--subject-N-text` : la teinte pastel seule n'atteint pas le contraste d'un petit texte.
 */
const PALETTE_DOUCE: SubjectColor[] = [
  { event: 'bg-(--subject-1)/12 border-(--subject-1) hover:bg-(--subject-1)/22', dot: 'bg-(--subject-1)', text: 'text-(--subject-1-text)' },
  { event: 'bg-(--subject-2)/12 border-(--subject-2) hover:bg-(--subject-2)/22', dot: 'bg-(--subject-2)', text: 'text-(--subject-2-text)' },
  { event: 'bg-(--subject-3)/12 border-(--subject-3) hover:bg-(--subject-3)/22', dot: 'bg-(--subject-3)', text: 'text-(--subject-3-text)' },
  { event: 'bg-(--subject-4)/12 border-(--subject-4) hover:bg-(--subject-4)/22', dot: 'bg-(--subject-4)', text: 'text-(--subject-4-text)' },
  { event: 'bg-(--subject-5)/12 border-(--subject-5) hover:bg-(--subject-5)/22', dot: 'bg-(--subject-5)', text: 'text-(--subject-5-text)' },
  { event: 'bg-(--subject-6)/12 border-(--subject-6) hover:bg-(--subject-6)/22', dot: 'bg-(--subject-6)', text: 'text-(--subject-6-text)' },
  { event: 'bg-(--subject-7)/12 border-(--subject-7) hover:bg-(--subject-7)/22', dot: 'bg-(--subject-7)', text: 'text-(--subject-7-text)' },
  { event: 'bg-(--subject-8)/12 border-(--subject-8) hover:bg-(--subject-8)/22', dot: 'bg-(--subject-8)', text: 'text-(--subject-8-text)' },
];

/** Rang de chaque matière ; la palette est choisie à la lecture (dans `subjectColor`) pour suivre la peau active. */
const assigned = new Map<string, number>();

/**
 * Attribue les couleurs dans l'ordre donné (ici : première séance de chaque matière). Des matières
 * voisines dans le temps reçoivent ainsi des teintes différentes, et aucune ne se répète avant
 * d'avoir épuisé la palette.
 */
export function assignSubjectColors(ids: Iterable<string>): void {
  assigned.clear();
  [...new Set(ids)].forEach((id, index) => assigned.set(id, index));
}

/** Hachage FNV-1a pour les matières hors emploi du temps (même matière → même couleur). */
function hashed(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function subjectColor(key: string): SubjectColor {
  const colors = document.documentElement.dataset.skin === 'douce' ? PALETTE_DOUCE : PALETTE;
  return colors[(assigned.get(key) ?? hashed(key)) % colors.length]!;
}
