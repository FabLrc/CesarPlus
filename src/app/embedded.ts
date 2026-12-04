/** Dans l'iframe « interface d'origine » : on ne garde que le contenu de la page. */
export const EMBEDDED_CSS = `
#header, body > aside.sidebar, main.main > nav:first-child, main.main > .pagetitle { display: none !important; }
body { display: block !important; background: transparent !important; }
main.main { margin: 0 !important; padding: 4px 4px 24px !important; max-width: none !important; }
`;
