<div align="center">

# César+

**Une interface moderne pour [César](https://cesar.emineo-education.fr/), l’intranet étudiant d’Emineo Éducation.**

Extension Chrome/Firefox (Manifest V3) qui remplace l’interface de César par une interface inspirée de [shadcn/ui](https://ui.shadcn.com/), sans accès au code source du site.

**▶ [Démo en ligne](https://fablrc.github.io/CesarPlus/)** — l’interface complète sur des données fictives, sans compte.

[![Démo en ligne](https://img.shields.io/badge/%E2%96%B6_D%C3%A9mo_en_ligne-14b8a6?style=for-the-badge)](https://fablrc.github.io/CesarPlus/)

[![Dernière version](https://img.shields.io/github/v/release/FabLrc/CesarPlus?label=version&color=14b8a6)](../../releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/FabLrc/CesarPlus/build.yml?branch=main&label=build)](../../actions/workflows/build.yml)
[![Téléchargements](https://img.shields.io/github/downloads/FabLrc/CesarPlus/total?color=0ea5e9)](../../releases)

![Chrome](https://img.shields.io/badge/Chrome-supporté-4285F4?logo=googlechrome&logoColor=white)
![Firefox](https://img.shields.io/badge/Firefox-supporté-FF7139?logo=firefoxbrowser&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-555)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-000?logo=shadcnui&logoColor=white)
![WXT](https://img.shields.io/badge/WXT-0.21-67D55E)
![Bun](https://img.shields.io/badge/Bun-000?logo=bun&logoColor=white)

<img src="docs/avant-apres.png" alt="Avant / après : l’interface d’origine de César (claire) à gauche, César+ (sombre) à droite" width="100%">

[Démo en ligne](https://fablrc.github.io/CesarPlus/) · [Installation](#installation) · [Fonctionnalités](#fonctionnalités) · [Développement](#développement) · [Fonctionnement](#fonctionnement) · [Limites connues](#limites-connues)

</div>

## Fonctionnalités

- ✍️ **Émargement** : dès que le formateur ouvre la feuille de présence, un bandeau sur toutes les pages affiche le temps restant ; la signature se fait dans une modale.
- 🏠 **Accueil** : prochain cours, heures de la semaine, absences, devoirs à rendre, tuteur, jalons du livret, actualités.
- 📅 **Emploi du temps** : vues semaine et liste, détail d’une séance, export `.ics`.
- 📚 **Mes cours** : progression horaire, AMA, supports de cours (dossiers, tri, téléchargement groupé), devoirs et dépôt/suppression de rendus.
- 🗂️ **Absences, notes, fiche étudiant, fichiers** : pages réécrites, dont le dépôt de justificatif, le dépôt/remplacement/suppression de fichiers personnels et la génération d’attestations.
- 👤 **Profil et support** : identité et photo (recadrage zoom/rotation), préférences, outils informatiques, mot de passe, demandes de changement, demandes de support avec pièces jointes, actualités.
- 📘 **Livret d’apprentissage** : mission, rencontre avec le tuteur, évaluations intermédiaire, finale et mémoire ; appréciation de cours (AMA).
- ⌨️ **Palette de commandes** (`⌘K` / `Ctrl K`) et raccourcis clavier.
- 🌗 **Thème** Clair / Sombre / Système, accessibilité soignée.
- 🧾 **Apparence** Classique (gris neutre) ou Douce (fond bleuté, panneaux arrondis, accent bleu, pastilles pastel), au choix dans le menu utilisateur ; indépendante du thème clair / sombre.
- ↩️ **Repli** vers l’ancienne interface à tout moment.

## Installation

Téléchargez l’archive depuis la [dernière version](../../releases/latest) :
`cesar-plus-X.Y.Z-chrome.zip` (Chrome, Edge, Brave, Opera…) ou `cesar-plus-X.Y.Z-firefox.xpi` (Firefox).

Non supportés : Safari, iOS et Android (hors Firefox).

### Ordinateur — Chrome / Edge / Brave / Opera

1. Décompressez `cesar-plus-X.Y.Z-chrome.zip` dans un dossier que vous garderez (ne le supprimez pas).
2. Ouvrez la page des extensions (`chrome://extensions`, `edge://extensions`, `opera://extensions`…) et activez le **Mode développeur** (interrupteur en haut à droite sur Opera).
3. **Charger l’extension non empaquetée** (sur Opera : **Charger l’extension décompressée**) → choisissez le dossier décompressé.
4. Ouvrez César connecté : la nouvelle interface s’affiche.

### Ordinateur — Firefox

Firefox n’installe durablement que les extensions signées par Mozilla.

- Ouvrez `cesar-plus-X.Y.Z-firefox.xpi` (version signée) dans Firefox, ou `about:addons` → ⚙ → *Installer un module depuis un fichier* → choisir le `.xpi`.
- **Firefox pour Android** : l’extension n’est pas dans le catalogue Mozilla (distribution non listée), mais s’installe depuis le fichier. Téléchargez le `.xpi` sur le téléphone, puis *Paramètres* → *À propos de Firefox* → touchez cinq fois le logo, revenez dans *Paramètres* → *Installer une extension depuis un fichier*. Testé et fonctionnel sur Android.

### Mise à jour

Sur Firefox, le `.xpi` signé se met à jour automatiquement (vérification quotidienne de Firefox, ou `about:addons` → ⚙ → *Rechercher des mises à jour*) à partir de la version 0.2.2 ; depuis une version antérieure, installez une fois le `.xpi` 0.2.2 à la main.

Sur Chrome, une extension installée depuis un zip ne se met pas à jour toute seule. César+ vérifie à l’ouverture (au plus toutes les 6 heures, la réponse de GitHub étant mise en cache) si une release plus récente existe et affiche une notification avec un lien de téléchargement. Fermée, elle revient à l’ouverture suivante du site tant que la mise à jour n’est pas installée. Décompressez ensuite la nouvelle archive à la place de l’ancienne (bouton ↻ de l’extension).

## Développement

```bash
bun install
bun run dev            # ou: bun run build → .output/chrome-mv3
bun run build:firefox  # → .output/firefox-mv2
bun run demo:dev       # démo GitHub Pages en local → http://localhost:5174
bun run demo:build     # démo statique → dist-demo
```

### Démo GitHub Pages

La démo publique est en ligne : **[fablrc.github.io/CesarPlus](https://fablrc.github.io/CesarPlus/)**. Elle exécute **le même code que l’extension** : `demo/main.ts` appelle `mountApp()` sur des pages HTML qui imitent César, avec des données fictives (`demo/data.ts`, `demo/pages.ts`). Un changement de composant, de page ou de parser se retrouve donc dans la démo au build suivant.

- `demo/generate.ts` assemble `demo/shell.html` et les pages dans `demo/` (fichiers générés, ignorés par Git). Relancer `bun run demo:generate` après une modification des fixtures ; `demo:dev` le fait au démarrage.
- Les POST de César sont simulés (`demo/mock-api.ts`) : dépôt de rendu, signature, support, profil et fichiers répondent sans backend.
- `.github/workflows/pages.yml` construit et publie `dist-demo` sur `main`, et republie toutes les 6 heures pour garder les dates relatives au jour courant. Activer Pages dans *Settings → Pages → Source : GitHub Actions*.
- Ne jamais copier `.fixtures` : ces copies contiennent des données personnelles. Les fixtures publiques sont entièrement fictives.

### Versions et releases

La version de `package.json` est la source de vérité (elle devient la version du manifeste). Pour publier : incrémenter `version` (semver), committer, pousser sur `main`. La CI (`.github/workflows/build.yml`) vérifie les types, construit les archives Chrome et Firefox, puis crée la release `vX.Y.Z` avec le zip Chrome, le `.xpi` Firefox signé et `updates.json`, plus des notes générées. Sans changement de version, un push ne publie rien (les archives restent disponibles comme artefacts du run).

Le `.xpi` Firefox est signé par Mozilla en distribution « non listée » (pas de fiche sur addons.mozilla.org) : il faut les secrets de dépôt `AMO_JWT_ISSUER` et `AMO_JWT_SECRET` ([clés API AMO](https://addons.mozilla.org/developers/addon/api/key/)). Sans eux, la release ne contient pas de version Firefox. L’identifiant `cesar-plus@fablrc.github.io` (`wxt.config.ts`) ne doit plus changer : Firefox le considérerait comme une autre extension.

## Fonctionnement

- **Deux content scripts** :
  - `guard` (`document_start`, toutes les frames) masque la page pendant le chargement, copie le HTML d’origine avant que les scripts du site ne le modifient, et bloque le `popstate` de Turbo quand César+ est actif.
  - `app` (`document_end`) coupe les feuilles de style du site, masque l’ancienne interface (laissée dans le DOM) et monte l’application React.
- **Données** : César n’a pas d’API JSON. Chaque page est lue dans son HTML (`src/lib/parse/*`). L’emploi du temps de l’année entière est déjà présent en JSON dans `data-tui-calendar-*-value`. La page ouverte au chargement sert directement ; les autres sont récupérées par `fetch` avec la session du navigateur, puis mises en cache (TanStack Query).
- **Navigation** sans rechargement : liens interceptés à la racine (`src/app/router.ts`).
- **Pages réécrites** : Accueil, Emploi du temps (semaine/liste, détail d’une séance, export `.ics`, émargement), Mes cours (progression horaire, AMA), détail d’un cours (documents, devoirs, dépôt et suppression de rendus), Mes notes, Mes absences (dépôt de justificatif), Fiche étudiant, Mes fichiers (dépôt, remplacement, suppression, attestations), Profil (identité et photo recadrée, préférences, outils informatiques, mot de passe, demandes de changement), Support (liste, nouvelle demande avec fichiers), actualités, livret (mission, rencontre tuteur, évaluation).
- **Pages non reconnues** : toute URL que César+ ne sait pas rendre s’affiche dans une iframe de même origine où seul le contenu d’origine est conservé.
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
demo/                            faux César statique et données fictives pour GitHub Pages
```

Ajouter un composant shadcn : `bunx --bun shadcn@latest add <composant>` (vérifier que l’import `cn` pointe vers `@/lib/utils`).

## Limites connues

- Les sélecteurs dépendent du HTML de César : une refonte du site peut casser une page (repli automatique proposé).
- L'emploi du temps annuel suit l'année scolaire (septembre → août) ; les couleurs de matières sont attribuées dans l'ordre de leur première séance (10 teintes, réutilisées au-delà).
- Les pages affichées en iframe (URL non reconnues, fiches coach/tuteur, repli après une erreur de lecture) gardent le style d’origine (clair), y compris en thème sombre.