import { POPSTATE_EVENT, STATE_ATTR, collectSiteStyles, isDisabled, pageKind, runtime, snapshotDocument } from '@/app/runtime';

/** Délai après lequel la page d'origine est réaffichée si l'interface n'a pas pu se monter. */
const FAILSAFE_MS = 6000;

/**
 * Turbo change de page sans recharger le document : les content scripts ne se relancent pas.
 * Depuis une page que César+ ne réécrit pas (ex. déjà déconnecté, réinitialisation du mot de passe),
 * une navigation vers la connexion ou l'application impose donc un rechargement complet.
 */
function reloadWhenRewritable(html: HTMLElement) {
  document.addEventListener('turbo:before-render', (event) => {
    const { newBody } = (event as CustomEvent<{ newBody?: HTMLElement }>).detail;
    if (!newBody?.querySelector('aside.sidebar, input[name="_password"]')) return;
    // Évite d'afficher un instant l'interface d'origine avant le rechargement.
    html.style.visibility = 'hidden';
    setTimeout(() => html.style.removeProperty('visibility'), FAILSAFE_MS);
  });
  document.addEventListener('turbo:load', () => {
    if (pageKind(document)) location.reload();
  });
}

/** Dans l'iframe « interface d'origine » : on ne garde que le contenu de la page. */
const EMBEDDED_CSS = `
#header, body > aside.sidebar, main.main > nav:first-child, main.main > .pagetitle { display: none !important; }
body { display: block !important; background: transparent !important; }
main.main { margin: 0 !important; padding: 4px 4px 24px !important; max-width: none !important; }
`;

export default defineContentScript({
  matches: ['https://cesar.emineo-education.fr/*'],
  runAt: 'document_start',
  allFrames: true,
  main() {
    const html = document.documentElement;

    if (window.top !== window) {
      let parentActive = false;
      try {
        parentActive = window.parent.document.documentElement.getAttribute(STATE_ATTR) === 'active';
      } catch {
        // Iframe d'une autre origine : rien à faire.
      }
      if (!parentActive) return;
      html.setAttribute('data-cesar-embedded', '');
      const style = document.createElement('style');
      style.setAttribute(STATE_ATTR, '');
      style.textContent = EMBEDDED_CSS;
      html.append(style);
      return;
    }

    if (isDisabled()) return;

    // Masque l'ancienne interface jusqu'au montage pour éviter un flash.
    html.setAttribute(STATE_ATTR, 'booting');
    const bootStyle = document.createElement('style');
    bootStyle.setAttribute(STATE_ATTR, '');
    bootStyle.textContent = `html[${STATE_ATTR}="booting"] { visibility: hidden !important; }`;
    html.append(bootStyle);
    const release = () => {
      if (html.getAttribute(STATE_ATTR) === 'booting') html.removeAttribute(STATE_ATTR);
    };
    setTimeout(release, FAILSAFE_MS);

    // Enregistré avant Turbo : sur un retour arrière, Turbo rechargerait la page et effacerait l'interface.
    window.addEventListener(
      'popstate',
      (event) => {
        if (html.getAttribute(STATE_ATTR) !== 'active') return;
        event.stopImmediatePropagation();
        window.dispatchEvent(new Event(POPSTATE_EVENT));
      },
      true,
    );

    // « interactive » : le HTML est parsé, les scripts du site (modules différés) ne se sont pas encore exécutés.
    const onReady = () => {
      if (document.readyState === 'loading') return;
      document.removeEventListener('readystatechange', onReady);
      if (!pageKind(document)) {
        release();
        reloadWhenRewritable(html);
        return;
      }
      collectSiteStyles();
      runtime.snapshot = snapshotDocument();
    };
    document.addEventListener('readystatechange', onReady);
  },
});
