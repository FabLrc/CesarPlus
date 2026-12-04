import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: ({ browser }) => ({
    name: 'César+',
    description: 'Une interface moderne pour César (cesar.emineo-education.fr).',
    // Le content script s'exécute avec la session du site. `storage` (sans avertissement à l'installation) garde
    // thème, apparence et barre latérale : César vide le `localStorage` du site à chaque déconnexion.
    permissions: ['storage'],
    ...(browser === 'firefox' && {
      // Identifiant fixe : requis pour la signature Mozilla et pour une installation permanente.
      browser_specific_settings: {
        gecko: {
          id: 'cesar-plus@fablrc.github.io',
          // Aucune donnée n'est transmise à l'extension ou à un tiers.
          data_collection_permissions: { required: ['none'] },
          // Mises à jour automatiques du .xpi signé : manifeste joint à la dernière release (cf. build.yml).
          update_url: 'https://github.com/FabLrc/CesarPlus/releases/latest/download/updates.json',
        },
      },
    }),
  }),
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  webExt: {
    // L'extension se teste dans le Chrome où l'on est connecté à César.
    disabled: true,
  },
});
