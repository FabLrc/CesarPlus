# César+

Extension Chrome/Firefox (Manifest V3) qui remplace l’interface de [César](https://cesar.emineo-education.fr/) par une interface moderne inspirée de [shadcn/ui](https://ui.shadcn.com/), sans accès au code source du site.

## Installation

Téléchargez l’archive depuis la [dernière version](../../releases/latest) :
`cesar-plus-X.Y.Z-chrome.zip` (Chrome, Edge, Brave…) ou `cesar-plus-X.Y.Z-firefox.zip` (Firefox).

### Ordinateur — Chrome / Edge / Brave

1. Décompressez `cesar-plus-X.Y.Z-chrome.zip` dans un dossier que vous garderez (ne le supprimez pas).
2. Ouvrez `chrome://extensions` (ou `edge://extensions`) et activez le **Mode développeur**.
3. **Charger l’extension non empaquetée** → choisissez le dossier décompressé.
4. Ouvrez César connecté : la nouvelle interface s’affiche.

### Ordinateur — Firefox

Firefox refuse les extensions non signées de façon permanente. Deux options :
- Temporaire (perdue au redémarrage) : `about:debugging#/runtime/this-firefox` → *Charger un module complémentaire temporaire* → choisir `cesar-plus-X.Y.Z-firefox.zip`.
- Permanente : Firefox Developer Edition / Nightly / ESR, avec `xpinstall.signatures.required` à `false` dans `about:config`, puis `about:addons` → ⚙ → *Installer depuis un fichier*.

### Téléphone (Android)

Chrome mobile ne gère pas les extensions. Deux navigateurs conviennent :

- **Microsoft Edge** (Google Play) : l’installation depuis un zip n’y est pas possible, il faut publier l’extension sur Edge Add-ons (non fait pour l’instant).
- **Firefox** : n’accepte que les modules signés et marqués compatibles Android, installables depuis le menu ⋮ → *Modules complémentaires* (catalogue Mozilla). Le zip de ce dépôt n’est pas signé : l’installation permanente suppose une publication sur addons.mozilla.org (non faite pour l’instant).

iOS : impossible.

### Mise à jour

Une extension installée depuis un zip ne se met pas à jour toute seule. César+ vérifie à l’ouverture si une release plus récente existe et affiche une notification avec un lien de téléchargement. Décompressez ensuite la nouvelle archive à la place de l’ancienne (sur Chrome, bouton ↻ de l’extension).

## Développement

```bash
bun install
bun run dev            # ou: bun run build → .output/chrome-mv3
bun run build:firefox  # → .output/firefox-mv2
```

### Versions et releases

La version de `package.json` est la source de vérité (elle devient la version du manifeste). Pour publier : incrémenter `version` (semver), committer, pousser sur `main`. La CI (`.github/workflows/build.yml`) vérifie les types, construit les archives Chrome et Firefox, puis crée la release `vX.Y.Z` avec les zips `cesar-plus-X.Y.Z-*.zip` et des notes générées. Sans changement de version, un push ne publie rien (les archives restent disponibles comme artefacts du run).

## Fonctionnement

- **Deux content scripts** :
  - `guard` (`document_start`, toutes les frames) masque la page pendant le chargement, copie le HTML d’origine avant que les scripts du site ne le modifient, et bloque le `popstate` de Turbo quand César+ est actif.
  - `app` (`document_end`) coupe les feuilles de style du site, masque l’ancienne interface (laissée dans le DOM) et monte l’application React.
- **Données** : César n’a pas d’API JSON. Chaque page est lue dans son HTML (`src/lib/parse/*`). L’emploi du temps de l’année entière est déjà présent en JSON dans `data-tui-calendar-*-value`. La page ouverte au chargement sert directement ; les autres sont récupérées par `fetch` avec la session du navigateur, puis mises en cache (TanStack Query).
- **Navigation** sans rechargement : liens interceptés à la racine (`src/app/router.ts`).
- **Pages réécrites** : Accueil, Emploi du temps (semaine/liste, détail d’une séance, export `.ics`), Mes cours (progression horaire, AMA), Mes notes (état vide), Mes absences, Fiche étudiant, Mes fichiers.
- **Toutes les autres pages** (support, profil, détail d’un cours, dépôt de justificatif, AMA…) s’affichent dans une iframe de même origine où seul le contenu d’origine est conservé : formulaires et dépôts de fichiers fonctionnent tels quels.
- **Repli** : menu utilisateur → *Revenir à l’ancienne interface* (bouton « Revenir à César+ » en bas à gauche pour réactiver). Si une page ne peut pas être lue, César+ propose de l’ouvrir dans l’interface d’origine.

Raccourcis : `⌘K` / `Ctrl K` (palette), `⌘B` (barre latérale), `g` puis `a` / `e` / `c` / `n` / `b` / `f` / `d`, `←` / `→` (période précédente / suivante dans l'emploi du temps).

Accessibilité : lien d'évitement « Aller au contenu », focus placé sur le contenu à chaque changement de page (annoncé par une région `role="status"`), anneau de focus visible, thème Clair / Sombre / Système, `prefers-reduced-motion` respecté.

## Structure

```
src/
  entrypoints/guard.content.ts   garde document_start
  entrypoints/app.content/       montage de l’application
  app/                           runtime, routeur, données, thème, shell (sidebar, header, palette)
  pages/                         pages réécrites + ClassicPage (iframe)
  lib/parse/                     lecture du HTML de César
  components/ui/                 composants shadcn/ui (générés par la CLI)
```

Ajouter un composant shadcn : `bunx --bun shadcn@latest add <composant>` (vérifier que l’import `cn` pointe vers `@/lib/utils`).

## Limites connues

- Les sélecteurs dépendent du HTML de César : une refonte du site peut casser une page (repli automatique proposé).
- L'emploi du temps annuel suit l'année scolaire (septembre → août) ; les couleurs de matières sont attribuées dans l'ordre de leur première séance (10 teintes, réutilisées au-delà).
- César ne fournit pas de texte alternatif pour les images d'actualités ni la signification des pastilles RI / RP / CVEC et du statut AMA : elles ne peuvent pas être mieux décrites.
- WXT 0.21 ne reconnaît pas un chemin de projet contenant `+` (le dossier `Cesar+`) : `bun run build` échoue avec `cssModulesCache`. Construire depuis une copie dont le chemin n'en contient pas, ex. `rsync -a --exclude node_modules --exclude .output ./ /tmp/cesar-plus/ && ln -s "$PWD/node_modules" /tmp/cesar-plus/ && (cd /tmp/cesar-plus && bun run build)`, puis copier `.output/chrome-mv3`.
- *Mes notes* : seul l’état « aucune note publiée » est réécrit ; dès que des notes existent, la page s’affiche dans l’interface d’origine.
- Les pages affichées en iframe gardent le style d’origine (clair), y compris en thème sombre.
