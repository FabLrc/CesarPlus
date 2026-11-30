import { mountApp, mountLogin, mountReenableButton } from '@/app/mount';
import { STATE_ATTR, collectSiteStyles, isDisabled, pageKind, runtime, snapshotDocument } from '@/app/runtime';

export default defineContentScript({
  matches: ['https://cesar.emineo-education.fr/*'],
  runAt: 'document_end',
  cssInjectionMode: 'manual',
  main() {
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
    try {
      if (kind === 'app') mountApp(runtime.snapshot);
      else mountLogin(runtime.snapshot);
    } catch (error) {
      console.error('[César+] Montage impossible, retour à l’interface d’origine.', error);
      document.documentElement.removeAttribute(STATE_ATTR);
    }
  },
});
