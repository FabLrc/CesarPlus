import { toast } from 'sonner';
import { extensionVersion, RELEASES_API } from './repo';

const CACHE_KEY = 'cesar-plus:update-cache';
// L'API GitHub est limitée à 60 requêtes/heure par IP : on réutilise la dernière réponse entre deux vérifications.
const CACHE_TTL_MS = 6 * 3_600_000;

interface Release {
  tag_name: string;
  html_url: string;
}

function newer(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

async function latestRelease(): Promise<Release | undefined> {
  let cached: { at: number; release?: Release } | null = null;
  try {
    cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
  } catch {
    // Cache illisible : on le recrée.
  }
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.release;

  let release = cached?.release;
  try {
    const res = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (res.ok) release = (await res.json()) as Release;
  } catch {
    // Hors ligne : on garde la dernière release connue.
  }
  // Les échecs (API limitée, réseau) sont mémorisés aussi, pour ne pas réessayer à chaque ouverture.
  localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), release: release && { tag_name: release.tag_name, html_url: release.html_url } }));
  return release;
}

/**
 * Les extensions installées depuis un zip ne se mettent pas à jour seules : on prévient quand une release plus récente existe.
 * Firefox installe le .xpi signé et se met à jour lui-même via `update_url` : pas de notification.
 * La notification se ferme, et revient à chaque ouverture du site tant que la mise à jour n'est pas installée.
 */
export async function checkForUpdate(): Promise<void> {
  if (import.meta.env.FIREFOX) return;
  try {
    const release = await latestRelease();
    if (!release) return;
    const current = extensionVersion();
    const latest = release.tag_name.replace(/^v/, '');
    if (!newer(latest, current)) return;
    toast(`César+ ${latest} est disponible`, {
      description: `Vous utilisez la version ${current}.`,
      duration: Infinity,
      closeButton: true,
      action: { label: 'Télécharger', onClick: () => window.open(release.html_url, '_blank', 'noopener') },
    });
  } catch {
    // Stockage ou API indisponible : silencieux.
  }
}
