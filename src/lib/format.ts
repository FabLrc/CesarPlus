import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export function formatTime(ms: number): string {
  return format(ms, 'HH:mm');
}

export function formatRange(start: number, end: number): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Ex. « lundi 30 novembre ». */
export function formatDay(ms: number): string {
  return format(ms, 'EEEE d MMMM', { locale: fr });
}

export function formatDate(ms: number | Date, pattern: string): string {
  return format(ms, pattern, { locale: fr });
}

/** 3.5 → « 3 h 30 », 7 → « 7 h ». */
export function formatHours(hours: number): string {
  // Arrondi sur le total de minutes : 7,99 h → « 8 h » et non « 7 h 60 ».
  const total = Math.round(hours * 60);
  const whole = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes ? `${whole} h ${String(minutes).padStart(2, '0')}` : `${whole} h`;
}

export function initials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** « BIEN-AIME » → « Bien-Aime » : les noms de César sont souvent en capitales. */
export function capitalizeWords(value: string): string {
  return value.toLowerCase().replace(/(^|[-\s'’])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toUpperCase());
}

/** Retire le suffixe de niveau ajouté par César, ex. « E11 ANGLAIS [M2] » → « E11 ANGLAIS ». */
export function stripLevel(value: string): string {
  return value.replace(/\s*\[[^\]]+\]\s*$/, '');
}

/** Sépare le code de l'UE du libellé : « E42 OPTIMISATIONS… » → { code: "E42", label: "Optimisations…" }. */
export function splitSubject(value: string): { code?: string; label: string } {
  const match = /^([A-Z]{1,3}\d{0,3})\s+(.*)$/.exec(stripLevel(value));
  if (!match) return { label: capitalizeSentence(stripLevel(value)) };
  return { code: match[1], label: capitalizeSentence(match[2] ?? '') };
}

/** Même libellé partout : « E42 OPTIMISATIONS… [M2] » → « E42 Optimisations… ». */
export function formatSubject(value: string): string {
  const { code, label } = splitSubject(value);
  return [code, label].filter(Boolean).join(' ');
}

const LOWERCASE_WORDS: Record<string, true> = {
  A: true, AU: true, AUX: true, CE: true, CET: true, CETTE: true, CES: true, DANS: true, DE: true,
  DES: true, DU: true, ELLE: true, ELLES: true, EN: true, ET: true, IL: true, ILS: true, LA: true,
  LE: true, LES: true, NOUS: true, ON: true, OU: true, PAR: true, POUR: true, QU: true, SUR: true,
  UN: true, UNE: true, VOUS: true,
};

/** Garde les sigles (IA, ML, BDD, CI/CD…) et n'abaisse que les mots réellement en capitales. */
function lowercaseSubjectWord(token: string): string {
  const contraction = /^([A-Za-zÀ-ÿ]{1,4}')(.*)$/.exec(token);
  if (contraction) {
    return `${contraction[1]!.toLowerCase()}${lowercaseSubjectWord(contraction[2] ?? '')}`;
  }
  const match = /^([^A-Z0-9]*)([A-Z0-9/&+#._-]+)(.*)$/.exec(token);
  if (!match) return token.toLowerCase();
  const [, prefix = '', core = '', suffix = ''] = match;
  const letters = core.replace(/[^A-Z]/g, '');
  if (
    LOWERCASE_WORDS[core] === true ||
    (core.length > 3 && /[AEIOUY]/.test(letters) && !/[/\d&+#._-]/.test(core))
  ) {
    return `${prefix}${core.toLowerCase()}${suffix}`;
  }
  return `${prefix}${core}${suffix}`;
}

function capitalizeSentence(value: string): string {
  const lower = value
    .split(/(\s+)/)
    .map((part) => (/^\s+$/.test(part) ? part : lowercaseSubjectWord(part)))
    .join('');
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count > 1 ? many : one}`;
}

/** « 17h30 » ou « 03h30 » (texte de César) → « 17 h 30 » ; « 00h00 » → `zero` s'il est fourni. */
export function formatDuration(raw: string | undefined, zero?: string): string {
  if (!raw) return '—';
  const match = /^(\d+)\s*h\s*(\d{1,2})?$/i.exec(raw.trim());
  if (!match) return raw;
  const hours = Number(match[1]) + Number(match[2] ?? 0) / 60;
  return hours === 0 && zero ? zero : formatHours(hours);
}

/** « 13:30 - 17:00 » → « 13:30 – 17:00 », comme les plages que nous formatons nous-mêmes. */
export function normalizeRange(raw: string): string {
  return raw.replace(/\s+-\s+/g, ' – ');
}

const MONTHS = ['jan', 'fev', 'mar', 'avr', 'mai', 'juin', 'juil', 'aou', 'sep', 'oct', 'nov', 'dec'];

/** « sept. », « décembre », « févr. » → index de mois (0-11). */
export function parseFrenchMonth(name: string): number | undefined {
  const key = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f.]/g, '');
  const index = MONTHS.findIndex((prefix) => key.startsWith(prefix));
  return index === -1 ? undefined : index;
}

/** « 26/11/2026 » → horodatage local. */
export function parseSlashDate(value: string): number | undefined {
  const [d, m, y] = value.split('/').map(Number);
  return d && m && y ? new Date(y, m - 1, d).getTime() : undefined;
}

/** « jeudi 26 novembre 2026 » → « jeu. 26 nov. » (l'année n'est ajoutée que si elle diffère de `now`). */
export function shortLongDate(value: string, now: number): string {
  const match = /(\d{1,2})\s+(\p{L}+\.?)\s+(\d{4})/u.exec(value);
  const month = match?.[2] ? parseFrenchMonth(match[2]) : undefined;
  if (!match || month === undefined) return value;
  return formatDateSmart(new Date(Number(match[3]), month, Number(match[1])).getTime(), now, 'EEE d MMM');
}

/** Ajoute l'année au motif quand la date n'est pas dans l'année courante : « lun. 12 janv. 2027 ». */
export function formatDateSmart(ms: number, now: number, pattern: string): string {
  return formatDate(ms, new Date(ms).getFullYear() === new Date(now).getFullYear() ? pattern : `${pattern} yyyy`);
}

/** « 29/06/2026 - 08/10/2027 » → « 29 juin 2026 – 8 oct. 2027 ». */
export function humanizeDates(value: string): string {
  return value
    .replace(/(\d{1,2}\/\d{1,2}\/\d{4})/g, (slash) => {
      const ms = parseSlashDate(slash);
      return ms === undefined ? slash : formatDate(ms, 'd MMM yyyy');
    })
    .replace(/\s+-\s+/g, ' – ');
}

/** « 0649081820 » → « 06 49 08 18 20 ». Les formats internationaux sont laissés tels quels. */
export function formatPhone(value: string): string {
  const digits = value.replace(/[\s.]/g, '');
  return /^0\d{9}$/.test(digits) ? digits.replace(/(\d{2})(?=\d)/g, '$1 ') : value;
}

/** « CTO, CTO » → « CTO ». */
export function uniqueList(value: string): string {
  return [...new Set(value.split(/\s*,\s*/))].join(', ');
}

/** Texte entièrement en capitales (« CONTRAT D'APPRENTISSAGE ») → « Contrat d'apprentissage ». */
export function softCase(value: string): string {
  return value === value.toUpperCase() && value !== value.toLowerCase() ? capitalizeSentence(value) : value;
}
