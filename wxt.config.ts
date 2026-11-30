import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'César+',
    description: 'Une interface moderne pour César (cesar.emineo-education.fr).',
    // Pas de permission : le content script s'exécute avec la session du site.
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  webExt: {
    // L'extension se teste dans le Chrome où l'on est connecté à César.
    disabled: true,
  },
});
