import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { existsSync, globSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, 'demo');
const rawBase = process.env.DEMO_BASE ?? '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

const input = Object.fromEntries(
  globSync('**/index.html', { cwd: root }).map((file) => [file.replace(/\.html$/, ''), path.join(root, file)]),
);
input['404'] = path.join(root, '404.html');

/** Comme GitHub Pages : `/mes-cours` redirige vers `/mes-cours/`, dont l'index est la fixture. */
function directoryIndex(): Plugin {
  return {
    name: 'demo-directory-index',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url || request.method !== 'GET') return next();
        const url = new URL(request.url, 'http://localhost');
        if (url.pathname.endsWith('/') || path.extname(url.pathname)) return next();
        if (!existsSync(path.join(root, decodeURIComponent(url.pathname), 'index.html'))) return next();
        response.statusCode = 301;
        response.setHeader('Location', `${url.pathname}/${url.search}`);
        response.end();
      });
    },
  };
}

export default defineConfig({
  root,
  base,
  publicDir: path.join(root, 'public'),
  plugins: [react(), tailwindcss(), directoryIndex()],
  resolve: { alias: { '@': path.resolve(here, 'src') } },
  build: {
    outDir: path.resolve(here, 'dist-demo'),
    emptyOutDir: true,
    rollupOptions: { input },
  },
  server: { port: 5174 },
});
