import { globSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOGOUT_PAGE, notFoundPage, PAGES } from './pages';
import { STUDENT } from './data';

const demoDir = dirname(fileURLToPath(import.meta.url));
const shell = readFileSync(join(demoDir, 'shell.html'), 'utf8');
const rawBase = process.env.DEMO_BASE ?? '/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
const seen = new Set<string>();

// Les pages sont générées : on retire celles d'un ancien jeu de fixtures avant de réécrire.
for (const file of globSync('**/index.html', { cwd: demoDir })) unlinkSync(join(demoDir, file));

for (const page of PAGES) {
  if (seen.has(page.path)) throw new Error(`Page en double dans la démo : ${page.path || '/'}`);
  seen.add(page.path);

  const html = shell
    .replaceAll('__TITLE__', page.title)
    .replace('__CONTENT__', () => page.content)
    .replaceAll('__NAME__', STUDENT.name)
    .replaceAll('__USERNAME__', STUDENT.username)
    .replaceAll('__USER_ID__', STUDENT.userId)
    .replaceAll('__AVATAR__', STUDENT.avatar);

  const out = join(demoDir, page.path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}

const logout = join(demoDir, 'logout', 'index.html');
mkdirSync(dirname(logout), { recursive: true });
writeFileSync(logout, LOGOUT_PAGE);
writeFileSync(join(demoDir, '404.html'), notFoundPage(base));

console.log(`Démo : ${PAGES.length} pages générées dans demo/ (base ${base}).`);
