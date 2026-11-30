import { toast } from 'sonner';

const REPO = 'FabLrc/CesarPlus';
const SEEN_KEY = 'cesar-plus:update-notified';

function newer(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

/**
 * Les extensions installées depuis un zip ne se mettent pas à jour seules : on prévient quand une release plus récente existe.
 * Firefox installe le .xpi signé et se met à jour lui-même via `update_url` : pas de notification.
 */
export async function checkForUpdate(): Promise<void> {
  if (import.meta.env.FIREFOX) return;
  try {
    const current = (globalThis.chrome ?? (globalThis as any).browser).runtime.getManifest().version as string;
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return;
    const release = (await res.json()) as { tag_name: string; html_url: string };
    const latest = release.tag_name.replace(/^v/, '');
    if (!newer(latest, current) || localStorage.getItem(SEEN_KEY) === latest) return;
    toast(`César+ ${latest} est disponible`, {
      description: `Vous utilisez la version ${current}.`,
      duration: Infinity,
      action: { label: 'Télécharger', onClick: () => window.open(release.html_url, '_blank', 'noopener') },
      onDismiss: () => localStorage.setItem(SEEN_KEY, latest),
    });
  } catch {
    // Hors ligne ou API limitée : silencieux.
  }
}
