import { mountApp, mountLogin, mountReenableButton } from '@/app/mount';
import { restorePrefs } from '@/lib/prefs';
import { STATE_ATTR, collectSiteStyles, isDisabled, pageKind, runtime, snapshotDocument } from '@/app/runtime';

export default defineContentScript({
  matches: ['https://cesar.emineo-education.fr/*'],
  runAt: 'document_end',
  cssInjectionMode: 'manual',
  async main() {
    const kind = pageKind(document);
    if (isDisabled()) {
      if (kind === 'app') mountReenableButton();
      return;
    }
    if (!kind) return;
    if (!runtime.snapshot) {
      // Le garde n'a pas vu l'état « interactive » (injection tardive) : on prend la copie maintenant.
      collectSiteStyles();
      runtime.snapshot = snapshotDocument();
    }
    // Le site vide son `localStorage` à la déconnexion : les préférences reviennent du stockage de l'extension avant le premier rendu.
    await restorePrefs();
    try {
      if (kind === 'app') mountApp(runtime.snapshot);
      else mountLogin(runtime.snapshot);
    } catch (error) {
      console.error('[César+] Montage impossible, retour à l’interface d’origine.', error);
      document.documentElement.removeAttribute(STATE_ATTR);
    }
  },
});
