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

const assigned = new Map<string, SubjectColor>();

/**
 * Attribue les couleurs dans l'ordre donné (ici : première séance de chaque matière). Des matières
 * voisines dans le temps reçoivent ainsi des teintes différentes, et aucune ne se répète avant
 * d'avoir épuisé la palette.
 */
export function assignSubjectColors(ids: Iterable<string>): void {
  assigned.clear();
  [...new Set(ids)].forEach((id, index) => assigned.set(id, PALETTE[index % PALETTE.length]!));
}

/** Hachage FNV-1a pour les matières hors emploi du temps (même matière → même couleur). */
function hashed(key: string): SubjectColor {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return PALETTE[(hash >>> 0) % PALETTE.length]!;
}

export function subjectColor(key: string): SubjectColor {
  return assigned.get(key) ?? hashed(key);
}
