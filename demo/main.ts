import { EMBEDDED_CSS } from '@/app/embedded';
import { mountApp, mountReenableButton } from '@/app/mount';
import { collectSiteStyles, isDisabled, pageKind, runtime, snapshotDocument } from '@/app/runtime';
import { installDemoFetch } from './mock-api';

if (window.top !== window) {
  // Iframe « interface d'origine » de ClassicPage : même rendu que le content script guard.
  const style = document.createElement('style');
  style.textContent = EMBEDDED_CSS;
  document.head.append(style);
} else if (isDisabled()) {
  // Le repli de l'extension fonctionne aussi dans la démo : page César brute + bouton de retour.
  mountReenableButton();
} else {
  // La démo ne cherche pas de mise à jour.
  localStorage.setItem('cesar-plus:update-cache', JSON.stringify({ at: Date.now() }));

  // `reportIssueUrl()` lit la version du manifeste, absente d'une page web.
  // La page n'expose pas `chrome.runtime` : on fournit le strict nécessaire à ce rapport.
  const scope = globalThis as unknown as {
    chrome?: { runtime?: { getManifest: () => { version: string } } };
  };
  scope.chrome = { ...scope.chrome, runtime: { getManifest: () => ({ version: '0.0.0-demo' }) } };

  installDemoFetch();

  if (pageKind(document) === 'app') {
    collectSiteStyles();
    runtime.snapshot = snapshotDocument();
    mountApp(runtime.snapshot);
  }
}
