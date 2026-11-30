const REPO = 'FabLrc/CesarPlus';
export const REPO_URL = `https://github.com/${REPO}`;
export const RELEASES_API = `https://api.github.com/repos/${REPO}/releases/latest`;

export function extensionVersion(): string {
  return (globalThis.chrome ?? (globalThis as any).browser).runtime.getManifest().version as string;
}

/**
 * Nouveau ticket GitHub pré-rempli avec le contexte technique d'une erreur.
 * Seul le chemin de la page est transmis (pas de paramètres d'URL) ; aucun contenu de César n'est inclus.
 */
export function reportIssueUrl(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const body = [
    '**Que faisiez-vous ?**',
    '',
    '',
    '**Contexte technique**',
    `- Page : \`${location.pathname}\``,
    `- Erreur : ${message}`,
    `- Version de César+ : ${extensionVersion()}`,
    `- Navigateur : ${navigator.userAgent}`,
  ].join('\n');
  const params = new URLSearchParams({ title: `Page ${location.pathname} : ${message}`.slice(0, 120), body });
  return `${REPO_URL}/issues/new?${params}`;
}
